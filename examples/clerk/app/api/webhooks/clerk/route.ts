import { clerkClient } from '@clerk/nextjs/server';
import { verifyWebhook } from '@clerk/nextjs/webhooks';
import type { NextRequest } from 'next/server';
import { VPNDetection, VPNDetectionError, type Result } from 'vpndetection';

const vpndetection = new VPNDetection({
    apiKey: process.env.VPNDETECTION_API_KEY,
    timeoutMs: 5000,
    // Names this example first in the User-Agent of every lookup, before the SDK's own.
    fetch: (input, init) => {
        // The SDK passes a whole Request, whose headers hold the API key: add to them, never replace them.
        const request = new Request(input, init);
        request.headers.set('User-Agent', `vpndetection-clerk/1.0.0 ${request.headers.get('User-Agent') ?? ''}`.trim());
        return fetch(request);
    },
});

function decide(answer: Result) {
    if (answer.isRelay) return { outcome: 'allow', through: 'relay' };
    if (answer.isTor) return { outcome: 'refuse', through: 'tor' };
    if (answer.isVpn) return { outcome: 'record', through: 'vpn' };
    if (answer.isPubproxy || answer.isDcproxy || answer.isIspproxy || answer.isResproxy || answer.isMobproxy) {
        return { outcome: 'record', through: 'proxy' };
    }
    return { outcome: 'allow', through: 'nothing' };
}

export async function POST(request: NextRequest) {
    const event = await verifyWebhook(request).catch(() => null);
    if (!event) return new Response('not signed by Clerk', { status: 400 });
    if (event.type !== 'user.created') return new Response(null, { status: 204 });
    const ip = event.event_attributes?.http_request?.client_ip;
    if (!ip) return new Response(null, { status: 204 });

    let answer: Result;
    try {
        answer = await vpndetection.lookup(ip);
    } catch (err) {
        console.error('sign-up not checked', event.data.id, err instanceof VPNDetectionError ? err.kind : err);
        return new Response(null, { status: 503 }); // Clerk sends the event again
    }

    const { outcome, through } = decide(answer);
    const clerk = await clerkClient();
    await clerk.users.updateUserMetadata(event.data.id, {
        privateMetadata: {
            signup: {
                ip,
                outcome,
                through,
                provider: answer.vpn?.provider_name,
                country: answer.location?.country,
                checkedAt: new Date().toISOString(),
            },
        },
    });
    if (outcome === 'refuse') await clerk.users.banUser(event.data.id);
    return new Response(null, { status: 204 });
}
