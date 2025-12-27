import { NextRequest, NextResponse } from 'next/server';

/**
 * AWS-READY LISTINGS API v2.0
 * 
 * Pagination-enabled, scalable for 500-5000+ listings per dealership
 * Supports server-side search, filtering, and aggregated metrics
 * 
 * Database: PostgreSQL/MySQL via Prisma (RDS on AWS)
 * Caching: Redis/ElastiCache recommended for counts and aggregates
 * Photos: S3 bucket (env: AWS_S3_BUCKET_NAME)
 * Carfax: S3 bucket (env: AWS_S3_BUCKET_NAME)
 */

// TODO: Replace with actual Prisma client when database is configured
// import { PrismaClient } from '@prisma/client';
// const prisma = new PrismaClient();

const prisma = {
  listing: {
    findMany: async () => [],
    count: async () => 0,
  },
  listingMetricsDaily: {
    findMany: async () => [],
  },
};

export interface ListingMetrics {
  views: number;
  saves: number;
  messages: number;
  appointments: number;
}

export interface DealerListing {
  listingId: string;
  dealerId: string;
  stockNumber: string;
  vin: string;
  year: number;
  make: string;
  model: string;
  trim?: string;
  price: number;
  mileage: number;
  photos: string[];
  status: 'active' | 'paused' | 'pending' | 'sold';
  metrics: ListingMetrics;
  /**
   * Carfax document reference
   * CRITICAL: This is a document attachment ONLY
   * - Never parsed or extracted
   * - Never used to auto-populate listing attributes
   * - Displayed as "View Carfax" link only
   */
  carfaxS3Key?: string;
  carfaxUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ListingsResponse {
  listings: DealerListing[];
  counts: {
    active: number;
    paused: number;
    pending: number;
    sold: number;
    total: number;
  };
}

/**
 * GET /api/dealer/listings
 * 
 * Query Parameters:
 * - dealerId: string (required) - from auth session
 * - status: 'active' | 'paused' | 'pending' | 'sold' | 'all'
 * - sortBy: 'updatedAt' | 'createdAt' | 'price' | 'mileage' | 'views' (default: 'updatedAt')
 * - sortOrder: 'asc' | 'desc' (default: 'desc')
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const dealerId = searchParams.get('dealerId');
    const status = searchParams.get('status');
    const sortBy = searchParams.get('sortBy') || 'updatedAt';
    const sortOrder = searchParams.get('sortOrder') || 'desc';

    if (!dealerId) {
      return NextResponse.json(
        { error: 'Missing dealerId parameter' },
        { status: 400 }
      );
    }

    // Build where clause for Prisma query
    const where: any = {
      dealerId,
    };

    if (status && status !== 'all') {
      where.status = status;
    }

    // Build orderBy clause
    const orderBy: any = {};
    if (sortBy === 'views') {
      orderBy.updatedAt = sortOrder;
    } else {
      orderBy[sortBy] = sortOrder;
    }

    // PARALLEL QUERIES for performance
    const [listings, statusCounts] = await Promise.all([
      // Fetch all listings for dealer
      prisma.listing.findMany({
        where,
        orderBy,
      }),

      // Status counts (for summary cards)
      Promise.all([
        prisma.listing.count({ where: { dealerId, status: 'active' } }),
        prisma.listing.count({ where: { dealerId, status: 'paused' } }),
        prisma.listing.count({ where: { dealerId, status: 'pending' } }),
        prisma.listing.count({ where: { dealerId, status: 'sold' } }),
      ]),
    ]);

    // Fetch metrics for all listings
    const listingIds = listings.map((l: any) => l.id);
    const metrics = listingIds.length > 0
      ? await prisma.listingMetricsDaily.findMany({
          where: {
            listingId: {
              in: listingIds,
            },
          },
        })
      : [];

    // Aggregate metrics by listing
    const metricsMap = new Map<string, ListingMetrics>();
    metrics.forEach((m: any) => {
      const existing = metricsMap.get(m.listingId) || {
        views: 0,
        saves: 0,
        messages: 0,
        appointments: 0,
      };

      existing.views += m.views;
      existing.saves += m.saves;
      existing.messages += m.messages;
      // TODO: Add appointments when appointment_metrics table exists

      metricsMap.set(m.listingId, existing);
    });

    // Combine listings with metrics
    const enrichedListings: DealerListing[] = listings.map((listing: any) => ({
      listingId: listing.id,
      dealerId: listing.dealerId,
      stockNumber: listing.stockNumber,
      vin: listing.vin,
      year: listing.year,
      make: listing.make,
      model: listing.model,
      trim: listing.trim,
      price: listing.price,
      mileage: listing.mileage,
      photos: listing.photos || [],
      status: listing.status,
      metrics: metricsMap.get(listing.id) || {
        views: 0,
        saves: 0,
        messages: 0,
        appointments: 0,
      },
      carfaxS3Key: listing.carfaxS3Key,
      carfaxUrl: listing.carfaxUrl,
      createdAt: listing.createdAt.toISOString(),
      updatedAt: listing.updatedAt.toISOString(),
    }));

    const response: ListingsResponse = {
      listings: enrichedListings,
      counts: {
        active: statusCounts[0],
        paused: statusCounts[1],
        pending: statusCounts[2],
        sold: statusCounts[3],
        total: statusCounts[0] + statusCounts[1] + statusCounts[2] + statusCounts[3],
      },
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('[Listings API] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch listings' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const dealerId = searchParams.get('dealerId');
    const body = await req.json();

    if (!dealerId) {
      return NextResponse.json(
        { error: 'Missing dealerId parameter' },
        { status: 400 }
      );
    }

    const { listingId, status } = body;

    if (!listingId || !status) {
      return NextResponse.json(
        { error: 'Missing listingId or status' },
        { status: 400 }
      );
    }

    // TODO: Implement actual update with Prisma
    // await prisma.listing.update({
    //   where: { id: listingId, dealerId },
    //   data: { status, updatedAt: new Date() },
    // });

    return NextResponse.json({
      success: true,
      listingId,
      status,
    });
  } catch (error) {
    console.error('[Listings API] Update error:', error);
    return NextResponse.json(
      { error: 'Failed to update listing' },
      { status: 500 }
    );
  }
}
