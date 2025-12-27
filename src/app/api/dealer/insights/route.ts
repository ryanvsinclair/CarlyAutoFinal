import { NextRequest, NextResponse } from 'next/server';

// TODO: Replace with actual Prisma client when database is configured
const prisma = {
  listingMetricsDaily: {
    findMany: async () => [],
  },
};

interface InsightsQuery {
  dealerId: string;
  startDate?: string;
  endDate?: string;
  preset?: '7d' | '30d' | '60d' | '90d' | 'ytd' | 'lifetime';
}

interface ListingInsight {
  listingId: string;
  title?: string;
  price?: number;
  views: number;
  saves: number;
  messages: number;
  engagementScore: number;
  priceSignal?: 'at' | 'below' | 'above';
  trend?: {
    views: number;
    saves: number;
    messages: number;
  };
}

/**
 * Calculate simple engagement score
 * Formula: (saves * 10) + (messages * 20) + (views * 1)
 */
function calculateEngagementScore(
  views: number,
  saves: number,
  messages: number
): number {
  return saves * 10 + messages * 20 + views;
}

/**
 * Calculate date range based on preset or custom dates
 */
function calculateDateRange(
  preset?: string,
  startDateStr?: string,
  endDateStr?: string
): { startDate: Date | null; endDate: Date; daysInRange: number } {
  const now = new Date();
  const endDate = new Date();
  endDate.setHours(23, 59, 59, 999);

  // Custom range
  if (startDateStr && endDateStr) {
    const start = new Date(startDateStr);
    const end = new Date(endDateStr);
    if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      const days = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      return { startDate: start, endDate: end, daysInRange: days };
    }
  }

  // Preset ranges
  const startDate = new Date();
  startDate.setHours(0, 0, 0, 0);

  switch (preset) {
    case '7d':
      startDate.setDate(startDate.getDate() - 7);
      return { startDate, endDate, daysInRange: 7 };
    case '30d':
      startDate.setDate(startDate.getDate() - 30);
      return { startDate, endDate, daysInRange: 30 };
    case '60d':
      startDate.setDate(startDate.getDate() - 60);
      return { startDate, endDate, daysInRange: 60 };
    case '90d':
      startDate.setDate(startDate.getDate() - 90);
      return { startDate, endDate, daysInRange: 90 };
    case 'ytd':
      startDate.setMonth(0, 1);
      const ytdDays = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
      return { startDate, endDate, daysInRange: ytdDays };
    case 'lifetime':
    default:
      // Lifetime: no start date filter
      return { startDate: null, endDate, daysInRange: -1 };
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const dealerId = searchParams.get('dealerId');
    const preset = searchParams.get('preset') as '7d' | '30d' | '60d' | '90d' | 'ytd' | 'lifetime' | undefined;
    const startDateStr = searchParams.get('startDate');
    const endDateStr = searchParams.get('endDate');

    if (!dealerId) {
      return NextResponse.json(
        { error: 'Missing dealerId parameter' },
        { status: 400 }
      );
    }

    const { startDate, endDate, daysInRange } = calculateDateRange(preset, startDateStr, endDateStr);

    // For trend comparison (previous period, only if not lifetime)
    let trendStartDate: Date | null = null;
    if (startDate && daysInRange > 0) {
      trendStartDate = new Date(startDate);
      trendStartDate.setDate(trendStartDate.getDate() - daysInRange);
    }

    // Fetch current period metrics
    const currentMetrics = await prisma.listingMetricsDaily.findMany({
      where: {
        dealerId,
        date: startDate
          ? {
              gte: startDate,
              lte: endDate,
            }
          : {
              lte: endDate,
            },
      },
    });

    // Fetch previous period metrics for trend (if applicable)
    const previousMetrics = trendStartDate && startDate
      ? await prisma.listingMetricsDaily.findMany({
          where: {
            dealerId,
            date: {
              gte: trendStartDate,
              lt: startDate,
            },
          },
        })
      : [];

    // Aggregate by listing
    const listingMap = new Map<string, ListingInsight>();

    // Process current period
    currentMetrics.forEach((metric) => {
      const existing = listingMap.get(metric.listingId) || {
        listingId: metric.listingId,
        views: 0,
        saves: 0,
        messages: 0,
        engagementScore: 0,
      };

      existing.views += metric.views;
      existing.saves += metric.saves;
      existing.messages += metric.messages;

      listingMap.set(metric.listingId, existing);
    });

    // Process previous period for trends
    const previousMap = new Map<string, { views: number; saves: number; messages: number }>();
    previousMetrics.forEach((metric) => {
      const existing = previousMap.get(metric.listingId) || {
        views: 0,
        saves: 0,
        messages: 0,
      };

      existing.views += metric.views;
      existing.saves += metric.saves;
      existing.messages += metric.messages;

      previousMap.set(metric.listingId, existing);
    });

    // Calculate engagement scores and trends
    const insights: ListingInsight[] = [];
    listingMap.forEach((data, listingId) => {
      data.engagementScore = calculateEngagementScore(
        data.views,
        data.saves,
        data.messages
      );

      const previous = previousMap.get(listingId);
      if (previous) {
        data.trend = {
          views: data.views - previous.views,
          saves: data.saves - previous.saves,
          messages: data.messages - previous.messages,
        };
      }

      insights.push(data);
    });

    // Sort by engagement score descending
    insights.sort((a, b) => b.engagementScore - a.engagementScore);

    // Calculate totals
    const totals = insights.reduce(
      (acc, insight) => ({
        views: acc.views + insight.views,
        saves: acc.saves + insight.saves,
        messages: acc.messages + insight.messages,
      }),
      { views: 0, saves: 0, messages: 0 }
    );

    return NextResponse.json({
      listings: insights,
      totals: {
        ...totals,
        listingCount: insights.length,
      },
      range: {
        preset: preset || 'lifetime',
        startDate: startDate ? startDate.toISOString() : null,
        endDate: endDate.toISOString(),
        days: daysInRange,
      },
    });
  } catch (error) {
    console.error('[Dealer Insights API] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch insights' },
      { status: 500 }
    );
  }
}
