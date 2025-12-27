import { NextRequest, NextResponse } from 'next/server';
import { createSession, setSessionCookie } from '@/lib/auth/session';
import { db } from '@/lib/db/client';
import bcrypt from 'bcrypt';

/**
 * POST /api/auth/login
 * 
 * Authenticates user and creates session
 */
export async function POST(req: NextRequest) {
  try {
    const { email, password, role } = await req.json();

    if (!email || !role) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // ============================================================
    // TEMPORARY DEV ACCESS - DELETE THIS ENTIRE BLOCK
    // ============================================================
    if (process.env.TEMP_ACCESS_PASSWORD) {
      if (password === process.env.TEMP_ACCESS_PASSWORD) {
        const userId = role === 'dealer' ? 'temp-dealer-001' : 'temp-buyer-001';
        const userName = role === 'dealer' ? 'Temp Dealer' : 'Temp Buyer';
        
        const token = await createSession({
          id: userId,
          email: email,
          role: role,
          dealerStatus: role === 'dealer' ? 'approved' : undefined,
          verified: true,
        });

        await setSessionCookie(token);

        return NextResponse.json({
          user: {
            id: userId,
            email: email,
            name: userName,
            role: role,
            verified: true,
            dealerStatus: role === 'dealer' ? 'approved' : undefined,
          },
        });
      }
    }
    // ============================================================
    // END TEMPORARY DEV ACCESS
    // ============================================================

    if (!password) {
      return NextResponse.json(
        { error: 'Password required' },
        { status: 400 }
      );
    }

    // Query user from database
    const result = await db.query(
      'SELECT * FROM users WHERE email = $1 AND role = $2',
      [email, role]
    );

    const user = result.rows[0];

    if (!user) {
      return NextResponse.json(
        { error: 'Invalid credentials' },
        { status: 401 }
      );
    }

    // Verify password
    const passwordMatch = await bcrypt.compare(password, user.password_hash);

    if (!passwordMatch) {
      return NextResponse.json(
        { error: 'Invalid credentials' },
        { status: 401 }
      );
    }

    // Create session token
    const token = await createSession({
      id: user.id,
      email: user.email,
      role: user.role,
      dealerStatus: user.dealer_status,
      verified: user.verified,
    });

    // Set HTTP-only cookie
    await setSessionCookie(token);

    // Return user data (no password)
    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        verified: user.verified,
        dealerStatus: user.dealer_status,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'Login failed' },
      { status: 500 }
    );
  }
}
