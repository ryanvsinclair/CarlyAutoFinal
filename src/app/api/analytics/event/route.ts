import { NextRequest, NextResponse } from 'next/server';

// TODO: Replace with actual Prisma client when database is configured
const prisma = {
  analyticsEvent: {
    findUnique: async () => null,
    create: async () => ({}),
  },
  listingMetricsDaily: {
    upsert: async () => ({}),
  },
  $transaction: async (fn: any) => fn({
    analyticsEvent: { create: async () => ({}) },
    listingMetricsDaily: { upsert: async () => ({}) },
  }),
};

type EventType = 'listing_view' | 'listing_save' | 'message_sent';

interface EventPayload {
  eventType: EventType;
  listingId: string;
  dealerId: string;
  actorUserId?: string;
  conversationId?: string;
  sessionId?: string;
  meta?: Record<string, any>;
}

/**
 * Generate dedupe key for view events
 * Format: eventType:listingId:userId/sessionId:timeBucket(6h)
 */
function generateDedupeKey(
  eventType: EventType,
  listingId: string,
  actorUserId?: string,
  sessionId?: string
): string | null {
  // Only dedupe view events
  if (eventType !== 'listing_view') return null;

  const identifier = actorUserId || sessionId;
  if (!identifier) return null;

  // 6-hour buckets
  const now = new Date();
  const timeBucket = Math.floor(now.getTime() / (6 * 60 * 60 * 1000));

  return `${eventType}:${listingId}:${identifier}:${timeBucket}`;
}

/**
 * Get today's date at midnight (for daily metrics key)
 */
function getTodayDate(): Date {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

export async function POST(req: NextRequest) {
  try {
    const payload: EventPayload = await req.json();

    // Validate required fields
    if (!payload.eventType || !payload.listingId || !payload.dealerId) {
      return NextResponse.json(
        { error: 'Missing required fields: eventType, listingId, dealerId' },
        { status: 400 }
      );
    }

    // Validate event type
    const validEvents: EventType[] = ['listing_view', 'listing_save', 'message_sent'];
    if (!validEvents.includes(payload.eventType)) {
      return NextResponse.json(
        { error: 'Invalid eventType' },
        { status: 400 }
      );
    }

    // Generate dedupe key for views
    const dedupeKey = generateDedupeKey(
      payload.eventType,
      payload.listingId,
      payload.actorUserId,
      payload.sessionId
    );

    // Check if duplicate exists
    if (dedupeKey) {
      const existing = await prisma.analyticsEvent.findUnique({
        where: { dedupeKey },
      });

      if (existing) {
        return NextResponse.json(
          { success: true, deduped: true },
          { status: 200 }
        );
      }
    }

    const today = getTodayDate();

    // Use transaction to ensure atomicity
    await prisma.$transaction(async (tx) => {
      // 1. Write event
      await tx.analyticsEvent.create({
        data: {
          eventType: payload.eventType,
          listingId: payload.listingId,
          dealerId: payload.dealerId,
          actorUserId: payload.actorUserId,
          conversationId: payload.conversationId,
          dedupeKey,
          meta: payload.meta || {},
        },
      });

      // 2. Upsert daily metrics
      const incrementField =
        payload.eventType === 'listing_view'
          ? 'views'
          : payload.eventType === 'listing_save'
          ? 'saves'
          : 'messages';

      await tx.listingMetricsDaily.upsert({
        where: {
          listingId_date: {
            listingId: payload.listingId,
            date: today,
          },
        },
        create: {
          listingId: payload.listingId,
          dealerId: payload.dealerId,
          date: today,
          [incrementField]: 1,
        },
        update: {
          [incrementField]: {
            increment: 1,
          },
        },
      });
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: any) {
    console.error('[Analytics Event API] Error:', error);

    // Handle unique constraint violation (race condition on dedupe)
    if (error.code === 'P2002' && error.meta?.target?.includes('dedupeKey')) {
      return NextResponse.json(
        { success: true, deduped: true },
        { status: 200 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to record event' },
      { status: 500 }
    );
  }
}
