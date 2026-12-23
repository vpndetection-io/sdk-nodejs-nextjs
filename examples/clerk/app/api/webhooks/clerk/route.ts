import { clerkClient } from '@clerk/nextjs/server';
import { verifyWebhook } from '@clerk/nextjs/webhooks';
import type { NextRequest } from 'next/server';
import { VPNDetection, VPNDetectionError } from 'vpndetection';

// What a new user's sign-up came through: kept on the user, or the user banned. BAN_ON names the signals that ban.
const BAN_ON = new Set((process.env.VPNDETECTION_BAN_ON ?? 'tor').split(',').map((s) => s.trim()).filter(Boolean));

const vpndetection = new VPNDetection({
    apiKey: process.env.VPNDETECTION_API_KEY,
    // Names this example first in the User-Agent of every lookup, before the SDK's own.
    fetch: (input, init) => {
        // The SDK passes a whole Request, whose headers hold the API key: add to them, never replace them.
        const request = new Request(input, init);
        request.headers.set('User-Agent', `vpndetection-clerk/1.0.0 ${request.headers.get('User-Agent') ?? ''}`.trim());
        return fetch(request);
    },
});

export async function POST(request: NextRequest) {
    let event;
    try {
        // Checks the Svix signature against CLERK_WEBHOOK_SIGNING_SECRET.
        event = await verifyWebhook(request);
    } catch {
        return new Response('not signed by Clerk', { status: 400 });
    }
    if (event.type !== 'user.created') {
        return new Response(null, { status: 204 });
    }
    // Every Clerk webhook event carries the request that caused it; for user.created, the sign-up.
    const ip = event.event_attributes?.http_request?.client_ip;
    if (!ip) {
        return new Response(null, { status: 204 });
    }

    let result;
    try {
        result = await vpndetection.lookup(ip);
    } catch (err) {
        // A failed lookup never blocks anyone: the user stays, unflagged, and the log says why.
        console.error('VPNDetection lookup failed', err instanceof VPNDetectionError ? err.kind : err);
        return new Response(null, { status: 204 });
    }

    const signals = [
        result.isVpn && 'vpn',
        result.isTor && 'tor',
        (result.isResproxy || result.isDcproxy || result.isMobproxy || result.isIspproxy || result.isPubproxy) && 'proxy',
        result.isRelay && 'relay',
        result.isHosting && 'hosting',
    ].filter((signal): signal is string => Boolean(signal));

    const clerk = await clerkClient();
    await clerk.users.updateUserMetadata(event.data.id, {
        privateMetadata: {
            vpndetection: {
                ip,
                signals,
                vpnProvider: result.vpn?.provider_name ?? null,
                checkedAt: new Date().toISOString(),
            },
        },
    });
    if (signals.some((signal) => BAN_ON.has(signal))) {
        await clerk.users.banUser(event.data.id);
    }
    return new Response(null, { status: 204 });
}
