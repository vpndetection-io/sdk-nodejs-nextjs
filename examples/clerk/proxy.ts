import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { createProxy } from 'vpndetection-next';

// The sign-up pages, where a visitor through a VPN, Tor or a proxy is sent to /no-vpn before Clerk's form loads.
// Clerk's form posts to Clerk's own Frontend API, which this never sees, so the webhook in app/api/webhooks/clerk
// is what catches every sign-up; this only turns most of them away earlier.
const isSignUp = createRouteMatcher(['/sign-up(.*)']);

const vpndetection = createProxy({
    apiKey: process.env.VPNDETECTION_API_KEY,
    blockCondition: [{ isVpn: true }, { isTor: true }, { isResproxy: true }, { isDcproxy: true }],
    onBlocked: (request) => NextResponse.redirect(new URL('/no-vpn', request.url)),
});

export const proxy = clerkMiddleware(async (_auth, request) => {
    if (isSignUp(request)) {
        return vpndetection(request);
    }
});

export const config = {
    matcher: ['/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)', '/(api|trpc)(.*)'],
};
