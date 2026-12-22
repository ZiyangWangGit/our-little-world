import { NextRequest, NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'node:crypto';
export function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if (path === '/login' || path === '/api/login' || path.startsWith('/_next/') || path === '/favicon.ico') return NextResponse.next();
  const secret = process.env.WORLD_SESSION_SECRET;
  const token = req.cookies.get('world_session')?.value || '';
  const [expiry, signature] = token.split('.');
  if (secret && expiry && signature && Number(expiry) > Date.now()) {
    const expected = createHmac('sha256', secret).update(expiry).digest('hex');
    if (signature.length === expected.length && /^[a-f0-9]+$/.test(signature) && timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return NextResponse.next();
  }
  return NextResponse.redirect(new URL('/login', req.url));
}
export const config = { matcher: '/:path*' };
