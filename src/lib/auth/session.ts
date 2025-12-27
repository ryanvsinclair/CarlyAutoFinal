import { cookies } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';

const JWT_SECRET = new TextEncoder().encode(
  process.env.AUTH_SECRET || 'fallback-secret-change-in-production'
);

export interface SessionData {
  userId: string;
  email: string;
  role: 'buyer' | 'dealer';
  dealerStatus?: 'pending' | 'approved' | 'rejected';
  verified: boolean;
  iat: number;
  exp: number;
}

/**
 * Create a JWT session token
 */
export async function createSession(user: {
  id: string;
  email: string;
  role: 'buyer' | 'dealer';
  dealerStatus?: string;
  verified: boolean;
}): Promise<string> {
  const token = await new SignJWT({
    userId: user.id,
    email: user.email,
    role: user.role,
    dealerStatus: user.dealerStatus,
    verified: user.verified,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(JWT_SECRET);

  return token;
}

/**
 * Verify and decode a JWT token
 */
export async function verifySession(token: string): Promise<SessionData | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    return payload as SessionData;
  } catch (error) {
    return null;
  }
}

/**
 * Get session from HTTP-only cookie (server-side only)
 */
export async function getServerSession(): Promise<SessionData | null> {
  const cookieStore = cookies();
  const token = cookieStore.get('session')?.value;

  if (!token) {
    return null;
  }

  return verifySession(token);
}

/**
 * Set session cookie
 */
export async function setSessionCookie(token: string) {
  const cookieStore = cookies();
  cookieStore.set('session', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 7, // 7 days
    path: '/',
  });
}

/**
 * Clear session cookie
 */
export async function clearSessionCookie() {
  const cookieStore = cookies();
  cookieStore.delete('session');
}

/**
 * Validate request has dealer authentication
 */
export async function requireDealerAuth(request: Request): Promise<SessionData> {
  const cookieHeader = request.headers.get('cookie');
  if (!cookieHeader) {
    throw new Error('Unauthorized');
  }

  const token = cookieHeader
    .split(';')
    .find(c => c.trim().startsWith('session='))
    ?.split('=')[1];

  if (!token) {
    throw new Error('Unauthorized');
  }

  const session = await verifySession(token);

  if (!session) {
    throw new Error('Invalid session');
  }

  if (session.role !== 'dealer') {
    throw new Error('Forbidden: Dealer access required');
  }

  if (session.dealerStatus !== 'approved') {
    throw new Error('Forbidden: Dealer not approved');
  }

  return session;
}
