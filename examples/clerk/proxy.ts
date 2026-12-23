import { clerkMiddleware } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { createProxy } from 'vpndetection-next';

const screen = createProxy({
    apiKey: process.env.VPNDETECTION_API_KEY,
    blockCondition: [{ isTor: true }, { isVpn: true }],
    onBlocked: (request) => NextResponse.redirect(new URL('/no-vpn', request.url)),
});

export const proxy = clerkMiddleware(async (_auth, request) => {
    if (request.nextUrl.pathname.startsWith('/sign-up')) return screen(request);
});

export const config = {
    matcher: [
        '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
        '/(api|trpc)(.*)',
        '/__clerk/(.*)',
    ],
};
