import { NextResponse } from 'next/server';

export function middleware(request) {
    const { pathname } = request.nextUrl;
    const session = request.cookies.get('admin_session');

    if (pathname === '/') {
        return NextResponse.redirect(new URL('/workflow/dashboard', request.url));
    }

    if (pathname.startsWith('/workflow') && !session) {
        return NextResponse.redirect(new URL('/auth/login', request.url));
    }

    return NextResponse.next();
}

export const config = {
    matcher: ['/', '/workflow/:path*'],
};


