import { NextRequest, NextResponse } from 'next/server';
import { createHmac, timingSafeEqual, createHash } from 'node:crypto';
export async function POST(req: NextRequest) {
  const password = process.env.WORLD_PASSWORD;
  const secret = process.env.WORLD_SESSION_SECRET;
  if (!password || !secret) return NextResponse.json({ error: '服务器尚未配置密码' }, { status: 503 });
  const data = await req.formData();
  const hash = (s: string) => createHash('sha256').update(s).digest();
  if (!timingSafeEqual(hash(String(data.get('password') || '')), hash(password))) return NextResponse.redirect(new URL('/login?error=1', req.url), 303);
  const expiry = String(Date.now() + 7 * 86400000);
  const signature = createHmac('sha256', secret).update(expiry).digest('hex');
  const response = NextResponse.redirect(new URL('/', req.url), 303);
  response.cookies.set('world_session', `${expiry}.${signature}`, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 604800 });
  return response;
}
