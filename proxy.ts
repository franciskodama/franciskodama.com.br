import { NextResponse } from 'next/server';
import { auth } from '@/auth';

// Optimistic check for private pages: no session cookie, straight to /login
// with a real redirect, before any of the page is rendered or sent.
// It only reads the cookie (no database). The pages and Server Actions still
// do the full admin check themselves; this is a first filter, not the lock.
export const proxy = auth((req) => {
  if (!req.auth?.user) {
    return NextResponse.redirect(new URL('/login', req.nextUrl));
  }
});

export const config = {
  matcher: ['/dashboard/:path*', '/pm-skills/:path*'],
};
