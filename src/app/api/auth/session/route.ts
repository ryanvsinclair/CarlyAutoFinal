import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth/session';

/**
 * GET /api/auth/session
 * 
 * Returns current session data
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession();
    
    if (!session) {
      return NextResponse.json(
        { user: null },
        { status: 200 }
      );
    }
    
    return NextResponse.json({
      user: {
        id: session.userId,
        email: session.email,
        role: session.role,
        verified: session.verified,
        dealerStatus: session.dealerStatus,
      },
    });
  } catch (error) {
    console.error('Session check error:', error);
    return NextResponse.json(
      { user: null },
      { status: 200 }
    );
  }
}
