/**
 * Dealer Dashboard Database Queries
 * 
 * All queries are scoped to authenticated dealer only.
 * No dealer can access another dealer's data.
 */

import { db } from './client';

export interface DashboardStats {
  newLeadsToday: number;
  activeConversations: number;
  upcomingAppointments: number;
  activeListings: number;
}

export interface TodayPerformance {
  totalViews: number;
  totalSaves: number;
  totalMessages: number;
}

export interface HotListing {
  listingId: string;
  views: number;
  saves: number;
  messages: number;
  engagementScore: number;
}

export interface ConversationNeedingAttention {
  id: string;
  buyerName: string;
  lastMessage: string;
  lastMessageTime: Date;
  unreadCount: number;
  verified?: boolean;
  linkedListing?: {
    year: number;
    make: string;
    model: string;
  };
}

/**
 * Get KPI stats for dealer dashboard
 */
export async function getDashboardStats(dealerId: string): Promise<DashboardStats> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // New leads today - conversations started today
  const newLeadsResult = await db.query(`
    SELECT COUNT(*) as count
    FROM conversations
    WHERE dealer_id = $1
    AND created_at >= $2
  `, [dealerId, today]);

  // Active conversations - not closed, activity in last 7 days
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const activeConversationsResult = await db.query(`
    SELECT COUNT(*) as count
    FROM conversations
    WHERE dealer_id = $1
    AND status != 'closed'
    AND last_message_at >= $2
  `, [dealerId, sevenDaysAgo]);

  // Upcoming appointments - next 7 days
  const sevenDaysFromNow = new Date();
  sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);

  const upcomingAppointmentsResult = await db.query(`
    SELECT COUNT(*) as count
    FROM appointments
    WHERE dealer_id = $1
    AND scheduled_at >= NOW()
    AND scheduled_at <= $2
    AND status NOT IN ('cancelled', 'completed')
  `, [dealerId, sevenDaysFromNow]);

  // Active listings
  const activeListingsResult = await db.query(`
    SELECT COUNT(*) as count
    FROM listings
    WHERE dealer_id = $1
    AND status = 'active'
  `, [dealerId]);

  return {
    newLeadsToday: parseInt(newLeadsResult.rows[0]?.count || '0'),
    activeConversations: parseInt(activeConversationsResult.rows[0]?.count || '0'),
    upcomingAppointments: parseInt(upcomingAppointmentsResult.rows[0]?.count || '0'),
    activeListings: parseInt(activeListingsResult.rows[0]?.count || '0'),
  };
}

/**
 * Get today's performance metrics across all listings
 */
export async function getTodayPerformance(dealerId: string): Promise<TodayPerformance> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const result = await db.query(`
    SELECT 
      COALESCE(SUM(views), 0) as total_views,
      COALESCE(SUM(saves), 0) as total_saves,
      COALESCE(SUM(messages), 0) as total_messages
    FROM listing_metrics_daily
    WHERE dealer_id = $1
    AND date = $2
  `, [dealerId, today]);

  const row = result.rows[0];

  return {
    totalViews: parseInt(row?.total_views || '0'),
    totalSaves: parseInt(row?.total_saves || '0'),
    totalMessages: parseInt(row?.total_messages || '0'),
  };
}

/**
 * Get hot listings based on engagement over last 7 days
 */
export async function getHotListings(dealerId: string): Promise<HotListing[]> {
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const result = await db.query(`
    SELECT 
      listing_id,
      SUM(views) as views,
      SUM(saves) as saves,
      SUM(messages) as messages,
      (SUM(saves) * 10 + SUM(messages) * 20 + SUM(views)) as engagement_score
    FROM listing_metrics_daily
    WHERE dealer_id = $1
    AND date >= $2
    GROUP BY listing_id
    ORDER BY engagement_score DESC
    LIMIT 5
  `, [dealerId, sevenDaysAgo]);

  return result.rows.map(row => ({
    listingId: row.listing_id,
    views: parseInt(row.views),
    saves: parseInt(row.saves),
    messages: parseInt(row.messages),
    engagementScore: parseInt(row.engagement_score),
  }));
}

/**
 * Get conversations needing dealer attention
 */
export async function getNeedsAttention(dealerId: string): Promise<ConversationNeedingAttention[]> {
  const result = await db.query(`
    SELECT 
      c.id,
      u.name as buyer_name,
      u.verified as buyer_verified,
      m.content as last_message,
      c.last_message_at,
      c.unread_count,
      l.year as listing_year,
      l.make as listing_make,
      l.model as listing_model
    FROM conversations c
    JOIN users u ON c.buyer_id = u.id
    LEFT JOIN messages m ON m.conversation_id = c.id AND m.created_at = c.last_message_at
    LEFT JOIN listings l ON c.listing_id = l.id
    WHERE c.dealer_id = $1
    AND c.unread_count > 0
    ORDER BY c.last_message_at DESC
    LIMIT 20
  `, [dealerId]);

  return result.rows.map(row => ({
    id: row.id,
    buyerName: row.buyer_name,
    lastMessage: sanitizeMessagePreview(row.last_message),
    lastMessageTime: row.last_message_at,
    unreadCount: row.unread_count,
    verified: row.buyer_verified,
    linkedListing: row.listing_year ? {
      year: row.listing_year,
      make: row.listing_make,
      model: row.listing_model,
    } : undefined,
  }));
}

/**
 * Sanitize message preview for display
 */
function sanitizeMessagePreview(content: string | null): string {
  if (!content) return 'No message';

  // Strip HTML tags
  let sanitized = content.replace(/<[^>]*>/g, '');

  // Truncate to 80 characters
  if (sanitized.length > 80) {
    sanitized = sanitized.substring(0, 77) + '...';
  }

  return sanitized;
}

/**
 * Get all dashboard data in a single call
 */
export async function getDealerDashboardData(dealerId: string) {
  const [stats, performance, hotListings, needsAttention] = await Promise.allSettled([
    getDashboardStats(dealerId),
    getTodayPerformance(dealerId),
    getHotListings(dealerId),
    getNeedsAttention(dealerId),
  ]);

  return {
    stats: stats.status === 'fulfilled' ? stats.value : {
      newLeadsToday: 0,
      activeConversations: 0,
      upcomingAppointments: 0,
      activeListings: 0,
    },
    todayPerformance: performance.status === 'fulfilled' ? performance.value : {
      totalViews: 0,
      totalSaves: 0,
      totalMessages: 0,
    },
    hotListings: hotListings.status === 'fulfilled' ? hotListings.value : [],
    needsAttention: needsAttention.status === 'fulfilled' ? needsAttention.value : [],
  };
}
