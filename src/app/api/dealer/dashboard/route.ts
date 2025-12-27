import { NextRequest, NextResponse } from 'next/server';
import { requireDealerAuth } from '@/lib/auth/session';
import { getDealerDashboardData } from '@/lib/db/dealer-dashboard';

/**
 * GET /api/dealer/dashboard
 * 
 * Returns dashboard data for authenticated dealer.
 * Requires valid dealer session with approved status.
 * 
 * Security:
 * - Server-side auth validation
 * - Dealer ID from session token (not client)
 * - All queries scoped to authenticated dealer
 */
export async function GET(req: NextRequest) {
  const requestId = crypto.randomUUID();
  
  try {
    // Validate authentication and authorization
    const session = await requireDealerAuth(req);
    
    // Fetch dashboard data scoped to dealer
    const data = await getDealerDashboardData(session.userId);
    
    // Log success
    console.log('Dashboard loaded', {
      requestId,
      dealerId: session.userId,
      email: session.email,
      timestamp: new Date().toISOString(),
    });
    
    return NextResponse.json(data, {
      headers: {
        'X-Request-ID': requestId,
      },
    });
  } catch (error) {
    // Handle auth errors
    if (error instanceof Error) {
      if (error.message === 'Unauthorized' || error.message === 'Invalid session') {
        console.warn('Unauthorized dashboard access attempt', {
          requestId,
          error: error.message,
        });
        return NextResponse.json(
          { error: 'Unauthorized' },
          { status: 401 }
        );
      }
      
      if (error.message.startsWith('Forbidden')) {
        console.warn('Forbidden dashboard access attempt', {
          requestId,
          error: error.message,
        });
        return NextResponse.json(
          { error: 'Forbidden' },
          { status: 403 }
        );
      }
    }
    
    // Log unexpected errors
    console.error('Dashboard API error', {
      requestId,
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
    });
    
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
