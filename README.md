# [<img src="https://s3.vpndetection.io/vpndetection-public/brand/mark.svg" alt="VPNDetection" height="28"/>](https://vpndetection.io/?utm_source=readme&utm_medium=referral&utm_campaign=sdk-nodejs-nextjs) VPNDetection Next.js Middleware

[![npm](https://img.shields.io/npm/v/vpndetection-next.svg)](https://www.npmjs.com/package/vpndetection-next)
[![license](https://img.shields.io/npm/l/vpndetection-next.svg)](LICENSE)

The official [Next.js](https://nextjs.org) proxy middleware for the [VPNDetection](https://vpndetection.io/?utm_source=readme&utm_medium=referral&utm_campaign=sdk-nodejs-nextjs) API: it checks each visitor's IP for VPN, Tor and proxy use, and can block them with a 403.

It classifies the visitor behind each request: VPN, residential proxy, Tor, hosting, CDN, relay. It forwards the answer to your app, where Server Components and Route Handlers can read it. Blocking is opt-in.

## Getting Started

```bash
npm install vpndetection-next
```

Requires Node.js 22 or newer and Next.js 15 or newer. The proxy runs on the Node.js runtime and, on Next 15, on the Edge runtime too.

**Start with a free API key**, no card needed: create one in the [console](https://app.vpndetection.io/?utm_source=readme&utm_medium=referral&utm_campaign=sdk-nodejs-nextjs) and pass it in. A free key returns the core fields on its organization's quota: `ip`, `is_vpn`, Tor and relay detection, `is_anycast`, `hostname`, country-level `location` and `asn` with the AS's country and RPKI status. Past the quota, each lookup raises `quota_exceeded` until the quota resets, which this proxy treats as [a failed lookup](#when-a-lookup-fails). A paid plan answers more fields, each plan its own set ([pricing](https://vpndetection.io/pricing?utm_source=readme&utm_medium=referral&utm_campaign=sdk-nodejs-nextjs)): the hosting, CDN and proxy flags and the provider behind each flag among them.

Next 16 renamed the file convention from `middleware.ts` to `proxy.ts`, and the export from `middleware` to `proxy`. Both work on 16, though `middleware.ts` logs a deprecation, so use whichever your version supports.

```ts
// proxy.ts
import { createProxy } from 'vpndetection-next';

export const proxy = createProxy({ apiKey: process.env.VPNDETECTION_API_KEY });

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
```

On Next 15 the file is `middleware.ts`, and it runs on the Edge runtime unless its `config` asks for `runtime: 'nodejs'`, which is stable from 15.5. Either works:

```ts
// middleware.ts, on Next 15
import { createProxy } from 'vpndetection-next';

export const middleware = createProxy({ apiKey: process.env.VPNDETECTION_API_KEY });

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
```

Then read the answer anywhere downstream:

```tsx
// app/page.tsx
import { Suspense } from 'react';
import { headers } from 'next/headers';
import { readLookup } from 'vpndetection-next';

async function Greeting() {
    const lookup = readLookup(await headers());
    return lookup?.isVpn ? 'Hello, VPN user' : 'Hello';
}

export default function Page() {
    return (
        <main>
            <Suspense fallback="Hello">
                <Greeting />
            </Suspense>
        </main>
    );
}
```

The read of `headers()` sits inside `<Suspense>` because a new Next 16 app turns Cache Components on, and `next build` then refuses a page that reads request data outside one.

By default nothing is blocked. Your own code decides what to do with the answer, since whether a VPN visitor is a problem depends on what they're doing.

**Set a `matcher`.** Without one the proxy runs on every request including static assets, which costs a lookup each.

## Blocking

Pass a `blockCondition` and a matching request is answered with `403` and never reaches your app.

```ts
export const proxy = createProxy({
    apiKey: process.env.VPNDETECTION_API_KEY,
    blockCondition: { isVpn: true },
});
```

A condition is written in the shape of a result, and only the members you name are considered. That lets it reach the evidence, not just the flags:

```ts
blockCondition: { isVpn: true, vpn: { provider: 'nordvpn' } }         // one provider
blockCondition: { isResproxy: true, resproxy: { hits: { gte: 5 } } }  // a numeric threshold
blockCondition: { vpn: { confidence: ['high', 'medium'] } }           // any of these
blockCondition: [{ isTor: true }, { isResproxy: true }]               // a list is OR
blockCondition: { isBot: true }                                       // a bot, such as a crawler, on a plan that answers it
```

Values are matched by equality, strings without regard to case. An array means any-of. `{ gte, gt, lte, lt }` compares numbers, and every bound you give must hold, so two of them are a range. A member the answer holds as a list (`web`, `pubproxy.protocols`, `bittorrent.clients`, `bot.agents`, `bot.categories`) matches when any element does: `{ pubproxy: { protocols: 'socks5' } }` matches a proxy that speaks SOCKS5 among others, and an object term such as `{ web: { port: 443 } }` must match one element in full. Members you set to `false` or `null` are ignored, so a condition states the signals you act on; one that constrains nothing would match every request, and is refused when the proxy is created rather than silently blocking all your traffic.

Replace the refusal with `onBlocked`. A redirect is usually friendlier than a 403:

```ts
onBlocked: (request) => NextResponse.redirect(new URL('/no-vpn', request.url)),
```

## Let a verified crawler through

`allowBots` sends a request's own `User-Agent` with its lookup when it names a crawler, and a request whose answer's `userAgent.verdict` is `verified`, a crawler its operator vouches for such as Googlebot from Google's addresses, is never blocked, whatever `blockCondition` matches. The answer is still forwarded, its `user_agent` included:

```ts
export const proxy = createProxy({
    apiKey: process.env.VPNDETECTION_API_KEY,
    blockCondition: { isBot: true },
    allowBots: true,
});
```

A client claiming to be a crawler from an address its operator does not vouch for reads `spoofed`, so `blockCondition: { userAgent: { verdict: 'spoofed' } }` refuses a forged crawler. Any other agent, or none, is not sent, since its verdict could only be `not_bot`. One address is looked up with at most four crawler agents an hour: past those its lookup sends none, and a request passes as a crawler only where the answer's `bot.verified` is true. It is off by default, and then no agent is sent and the cache keeps one answer per address rather than one per address and agent. Not every plan answers the verdict ([pricing](https://vpndetection.io/pricing?utm_source=readme&utm_medium=referral&utm_campaign=sdk-nodejs-nextjs)): on a key whose plan does not, no crawler is let through, and a served answer without one is reported once under `onMissingField`.

## Doing other work in the same proxy

Most apps already have a proxy. Use `createGuard` and call it from yours:

```ts
import { NextResponse } from 'next/server';
import { createGuard } from 'vpndetection-next';

const guard = createGuard({ apiKey: process.env.VPNDETECTION_API_KEY });

export async function proxy(request: NextRequest) {
    const lookup = await guard(request);
    if (lookup?.result?.isTor) {
        return NextResponse.redirect(new URL('/verify', request.url));
    }
    return guard.forward(request, lookup);
}
```

`guard.forward` continues to your app carrying the answer. Return it rather than a bare `NextResponse.next()`, or nothing downstream can read the lookup.

## Where the client address comes from

Get this setting right, or none of the above works. Next makes it more your problem than most frameworks do.

**Next has no socket peer to offer.** `NextRequest.ip` was removed in Next 15, and a proxy runs ahead of the server, so a forwarded header is the only address available. This is the one place where the default is a header rather than a connection.

The default reads the left-most `X-Forwarded-For` entry. That is correct when the platform in front of you **overwrites** the header, which Vercel does and any ingress you control can be configured to. Behind something that **appends**, the left-most entry is whatever the visitor sent, and detection silently does nothing.

For a platform that writes its own header, name it:

```ts
import { headerIpSelector } from 'vpndetection-next';

createProxy({
    apiKey: process.env.VPNDETECTION_API_KEY,
    ipSelector: headerIpSelector('CF-Connecting-IP'),  // or True-Client-IP, or your own
});
```

That header is read from every connection, whatever your proxy settings, so name it only when your edge is the one way in: let only its published address ranges reach the app, or have your own proxy drop the header from every other connection. Otherwise a visitor who reaches the app directly picks the address that gets looked up.

If you know how many proxies sit in front, count from the right: `xffIpSelector({ depth: 1 })` is the address your nearest proxy saw. Anything else, pass your own function: it receives the `NextRequest` and returns an address.

If the address resolves to a private one, or to nothing at all, the proxy says so once on `console.warn`. That is expected running locally and is the signal to fix your configuration anywhere else.

## The forwarded header

The answer travels to your app on `x-vpndetection`, because a proxy runs in its own context and a request header is the only thing that crosses into it.

**Any copy the caller sent is deleted before ours is written.** That overwrite is the entire basis of trusting it downstream: without it a visitor could set the header themselves and tell your app whatever they liked about their own address. It is the same rule an ingress follows for a real-IP header, and it holds even when the request was skipped.

Turn it off with `forward: false` if you only ever block and never read the answer.

## When a lookup fails

The request is let through, and the reason is on `lookup.error`. Our outage should not become yours, so a network failure, an exhausted quota or a rejected key all fail open. Pass `failClosed: true` to block instead.

A key past its organization's quota is a failed lookup too. The client raises `quota_exceeded`, so the request is let through with no `result` forwarded and no condition evaluated, `lookup.error` is `quota_exceeded`, and `failClosed` refuses it. A spent quota is logged at error level, naming `quota_exceeded`, at most once a minute (`onError` takes the message, `console.error` by default). An answer whose `capReached` is true (none is today) fails the same way and shares that log.

## Cost and latency

Answers are cached for an hour per proxy instance, so a returning visitor costs nothing, and private addresses never leave the process. A cache miss is one request to our API, bounded at 2500 ms by default and not retried: on a request path, failing open fast beats holding a visitor while we retry.

```ts
createProxy({ apiKey: KEY, timeoutMs: 1000, retries: 1, cache: { max: 50000, ttlMs: 600000 } })
```

A serverless deployment gets less from the cache than a long-running one, because the instance holding it is short-lived. Narrow the `matcher`, or `skip` what you do not care about:

```ts
skip: (request) => request.nextUrl.pathname.startsWith('/api/health'),
```

An option the proxy does not read, such as `blockConditon` or `block_condition`, does nothing, so it is reported through `onWarn` (`console.warn` by default) when the proxy is created, naming the option it may have meant.

Beyond a few million distinct visitors a day, stop calling the API per request: [download the dataset](https://vpndetection.io/?utm_source=readme&utm_medium=referral&utm_campaign=sdk-nodejs-nextjs#databases) and look addresses up locally instead.

## Absent is not false

A free key's answers leave out `isHosting`, `isCdn`, the five proxy flags (`isIspproxy` among them), the carrier, satellite and service flags, `is_bot`, `bot`, `user_agent`, `company` and `abuse`, the paid members of `location` such as `location.city`, and the AS's `type`, and of the detail behind each flag, `ispproxy` included, they carry only Tor's and relay's. A field your plan does not include is absent, which means "not in your plan" rather than "checked, and no".

`is_vpn` and the AS's `type` are absent when an answer leaves them out: the AS's `type` on a free key's answers, and `is_vpn` on any answer that ever lacked it. `readLookup` then carries no `isVpn` and its `result` has no `is_vpn`, so a missing flag never reads as "not a VPN"; `lookup.result` on a `createGuard` answer reads `isVpn` and `asn.type` as `undefined`, never `false` or `''`. A `blockCondition` on `isVpn` against that answer is reported under `onMissingField` and never matches.

```ts
lookup.result?.is_hosting ?? false   // when you only want the flag
```

A `blockCondition` naming a member your plan does not serve can never match, so the proxy warns once instead of failing silently. Set `onMissingField: 'throw'` to make it an error. A condition on `isBot` or `asn.type` with a free key is one: both are a paid plan's, so it never matches and is reported as missing, `asn.type` by its path.

## Other Libraries

There are official VPNDetection client libraries available for many languages including PHP, Python, Go, Java, Ruby, and many popular frameworks such as Django, Rails, and Laravel. See our GitHub at https://github.com/vpndetection-io for more.

## About VPNDetection

VPN Detection API: Accurate anonymity detection identifying VPNs, residential proxies, hosting servers, Tor nodes, CDNs, relays and more.

[<picture><source media="(prefers-color-scheme: dark)" srcset="https://s3.vpndetection.io/vpndetection-public/brand/logo-dark.svg"><img src="https://s3.vpndetection.io/vpndetection-public/brand/logo.svg" alt="VPNDetection" height="40"/></picture>](https://vpndetection.io/?utm_source=readme&utm_medium=referral&utm_campaign=sdk-nodejs-nextjs)

## License

This project is licensed under the [MIT License](LICENSE).
