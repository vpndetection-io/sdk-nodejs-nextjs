# [<img src="https://s3.vpndetection.io/vpndetection-public/brand/mark.svg" alt="VPNDetection" height="28"/>](https://vpndetection.io/?utm_source=readme&utm_medium=referral&utm_campaign=sdk-nodejs-nextjs) VPNDetection Next.js Middleware

[![npm](https://img.shields.io/npm/v/vpndetection-next.svg)](https://www.npmjs.com/package/vpndetection-next)
[![license](https://img.shields.io/npm/l/vpndetection-next.svg)](LICENSE)

Look visitors up in Next.js's proxy, then read whether they came through a VPN, Tor or a proxy in a page, a route or an action. This is the official middleware for [Next.js](https://nextjs.org) from [VPNDetection](https://vpndetection.io/?utm_source=readme&utm_medium=referral&utm_campaign=sdk-nodejs-nextjs), and it refuses nobody until you say whom.

## Getting Started

```bash
npm install vpndetection-next
```

You need Next.js 15 and Node.js 22, or newer, and an API key. A free one from the [console](https://app.vpndetection.io/auth/signup?utm_source=readme&utm_medium=referral&utm_campaign=sdk-nodejs-nextjs), no card needed, tells you about VPNs, Tor and privacy relays.

Suppose people advertise rooms to rent on your site, and the scams among them tend to be posted from behind a VPN. Put the lookup in front of the page where an advert is written:

```ts
// proxy.ts
import { createProxy } from 'vpndetection-next';

export const proxy = createProxy({ apiKey: process.env.VPNDETECTION_API_KEY });

export const config = { matcher: ['/rooms/new'] };
```

Then decide in the Server Action that publishes it:

```ts
// app/rooms/new/actions.ts
'use server';

import { headers } from 'next/headers';
import { readLookup } from 'vpndetection-next';

async function decide() {
    const visitor = readLookup(await headers())?.result;
    if (!visitor) {
        return 'record'; // no answer came, so nobody was checked
    }
    if (visitor.is_relay) {
        return 'allow'; // an iPhone on Private Relay, or an office
    }
    if (visitor.is_tor) {
        return 'refuse';
    }
    return visitor.is_vpn ? 'ask' : 'allow';
}

// For useActionState, which shows the visitor whatever this returns.
export async function publish(_state: string, form: FormData) {
    const outcome = await decide();
    if (outcome === 'refuse') {
        return 'This advert was not published. Write to us and a person will look at it.';
    }
    if (outcome === 'ask') {
        return 'Thank you. Somebody reads your advert before it goes live.';
    }
    if (outcome === 'record') {
        console.warn('advert published unchecked:', form.get('title'));
    }
    return `"${form.get('title')}" is online.`;
}
```

`result` is the answer as the API wrote it, hence `is_vpn`. Inside the proxy file the same field is spelled `isVpn`.

A Route Handler reads it with `readLookup(request.headers)`. In a page, put the component that reads it inside `<Suspense>`: new apps have Cache Components on, and `next build` stops at a page that reads headers outside one.

On Next.js 15 the file is `middleware.ts` and it exports `middleware`. It works on the Edge runtime, which is that version's default, and with `runtime: 'nodejs'` in its `config` from 15.5. Next.js 16 still runs a `middleware.ts`, with a deprecation warning.

## Where the client address comes from

Next.js hands a proxy no connection to read an address from, only headers. So the left-most entry of `X-Forwarded-For` is taken, and that is right on Vercel, which overwrites whatever the visitor sent. A proxy that adds to the header instead leaves the visitor's own text on the left, and then anybody can claim to be anybody:

| In front of your app | Pass to `createProxy` |
| --- | --- |
| Vercel, or a proxy of yours that overwrites the header | nothing |
| one load balancer or nginx that adds to it | `ipSelector: xffIpSelector({ depth: 1 })`, the address it saw. With two in a row, `depth: 2` |
| Cloudflare, when it's the only way in | `ipSelector: headerIpSelector('CF-Connecting-IP')` |
| nothing: `next start`, open to the internet | put a proxy there first, since Next.js writes this header only when the visitor didn't |

Both selectors come from `vpndetection-next`. `headerIpSelector` takes its header from every connection, so somebody who reaches your server around Cloudflare picks their own address. Any function from a `NextRequest` to an address will do as well.

The console warns once when the address isn't a public one. On your own machine that is `::1` and normal, and `curl -H 'X-Forwarded-For: 138.199.33.96'` makes you a VPN user in Sydney. In production it means that you picked the wrong row.

## Read the answer only where the proxy ran

The answer travels to your code in a request header, `x-vpndetection`. Where the proxy runs, the visitor's own copy of that header is deleted first. **On a route your `matcher` leaves out nobody deletes it, and `readLookup` returns whatever the visitor typed.**

A Server Action posts to the page it's used on, so every page with that form belongs in the matcher too. Leave one out and the action finds no answer, which lets everybody in without a word.

If the whole site needs the answer, leave out only the files Next.js serves itself, since without a `matcher` the proxy runs for every script and picture as well:

```ts
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
```

Set `forward: false` if the proxy does all the deciding.

## Refuse before the page renders

```ts
// proxy.ts
import { NextResponse } from 'next/server';
import { createProxy } from 'vpndetection-next';

export const proxy = createProxy({
    apiKey: process.env.VPNDETECTION_API_KEY,
    blockCondition: { isTor: true },
    onBlocked: (request) => NextResponse.redirect(new URL('/no-tor', request.url)),
});

export const config = { matcher: ['/rooms/new'] };
```

If you leave `onBlocked` out, the answer is a `403` with `{"error":"access denied"}`. A page you send them to must be outside the matcher, or it is refused in turn and the browser goes round until it gives up.

An array refuses on any of its conditions, so `[{ isTor: true }, { isPubproxy: true }]` is Tor or, on a paid plan that answers it, an open proxy. What [a condition can't say](https://docs.vpndetection.io/get-started/web-apps?utm_source=readme&utm_medium=referral&utm_campaign=sdk-nodejs-nextjs) is "unless", and a rule with an exception goes in code.

## When your proxy already does something

`createGuard` makes the lookup and leaves the rest to you. Here servers are turned away, bar the relays that phones and offices use, and everyone else gets a cookie:

```ts
// proxy.ts
import { NextResponse, type NextRequest } from 'next/server';
import { createGuard } from 'vpndetection-next';

const guard = createGuard({ apiKey: process.env.VPNDETECTION_API_KEY });

export async function proxy(request: NextRequest) {
    const lookup = await guard(request);
    const visitor = lookup?.result;
    if (visitor?.isHosting && !visitor.isRelay) {
        return NextResponse.redirect(new URL('/are-you-a-person', request.url));
    }
    const response = guard.forward(request, lookup);
    response.cookies.set('market', visitor?.location?.country ?? 'GB');
    return response;
}

export const config = { matcher: ['/rooms/:path*'] };
```

Build on the response from `guard.forward`. A bare `NextResponse.next()` loses the answer, and lets a forged header through. A `blockCondition` or `failClosed` given to `createGuard` turns nobody away by itself: it sets `lookup.blocked`, and your function has to act on that. `isHosting` is a field of [some paid plans](https://vpndetection.io/pricing?utm_source=readme&utm_medium=referral&utm_campaign=sdk-nodejs-nextjs).

## Keep Googlebot

A condition on servers or bots also catches the crawlers you want. With `allowBots: true` the proxy sends a crawler's `User-Agent` along with its address, and lets it through when the company it names vouches for that address. A condition of `{ userAgent: { verdict: 'spoofed' } }` then refuses the impostors. One address gets four crawler names checked an hour; past those, the lookup a guard returns and `onBlocked` is given has `agentWithheld: true` in place of a verdict. The verdict comes with some paid plans, and there's a guide to [telling the two apart](https://docs.vpndetection.io/guides/verify-crawlers?utm_source=readme&utm_medium=referral&utm_campaign=sdk-nodejs-nextjs).

## When no answer comes

The visitor gets in, `result` is missing and `error` names the reason, such as `network` or `unauthorized`. The log gets a line too, at most once a minute on each instance: on `console.error` for a [used-up quota](https://docs.vpndetection.io/api/rate-limits?utm_source=readme&utm_medium=referral&utm_campaign=sdk-nodejs-nextjs#past-your-quota) or a refused key, on `console.warn` for a timeout, a server error or a rate limit. A `bad_request` isn't logged, since a visitor can cause one, except a 404: your `baseUrl` is wrong then, and it's logged as an error. With no `apiKey` and no `client`, a warning says so when the proxy starts. `failClosed: true` refuses instead, which suits an admin page better than a front page.

A lookup holds the visitor for 2.5 seconds at most and isn't retried. Each instance remembers an address for an hour, so short-lived serverless instances ask more often than one long-running server. A narrow matcher keeps the count down, and past a few million visitors a day [a file on your own disk](https://docs.vpndetection.io/get-started/api-or-database?utm_source=readme&utm_medium=referral&utm_campaign=sdk-nodejs-nextjs) serves you better.

## Options of `createProxy` and `createGuard`

| Option | Type | Default |
| --- | --- | --- |
| `apiKey` | your key, as text | |
| `blockCondition` | a condition, or an array where any one is enough | none, so nobody is refused |
| `onBlocked` | `(request, lookup) => NextResponse`, async or not; `createProxy` alone calls it | a `403` in JSON |
| `ipSelector` | `(request) => string \| undefined` | the left-most `X-Forwarded-For` |
| `skip` | `(request) => boolean`, where `true` means no lookup | |
| `forward` | boolean | `true` |
| `failClosed` | boolean | `false` |
| `allowBots` | boolean | `false` |
| `timeoutMs` | milliseconds for one attempt | `2500` |
| `retries` | how many attempts more | `0` |
| `cache` | `{ max, ttlMs }`, or `false` | 10,000 addresses for an hour |
| `client` | your own `VPNDetection` from `vpndetection` | a new one |
| `onMissingField` | what a condition on a field your key lacks does: `'warn'`, `'throw'` or `'ignore'` | `'warn'` |
| `onWarn`, `onError` | `(message) => void` | the console |

A misspelled option is ignored, and the console names it when the proxy starts.

## What your key leaves out

`visitor.is_hosting` on a free key is `undefined`, because that answer doesn't cover it, and `!visitor.is_hosting` is then true for a server as well. See [which plan has which field](https://docs.vpndetection.io/get-started/plans-and-fields?utm_source=readme&utm_medium=referral&utm_campaign=sdk-nodejs-nextjs#a-missing-field-is-not-false) before you write a rule on it.

## Other Libraries

There are official VPNDetection client libraries available for many languages including PHP, Python, Go, Java, Ruby, and many popular frameworks such as Django, Rails, and Laravel. See our GitHub at https://github.com/vpndetection-io for more.

## About VPNDetection

VPN Detection API: Accurate anonymity detection identifying VPNs, residential proxies, hosting servers, Tor nodes, CDNs, relays and more.

[<picture><source media="(prefers-color-scheme: dark)" srcset="https://s3.vpndetection.io/vpndetection-public/brand/logo-dark.svg"><img src="https://s3.vpndetection.io/vpndetection-public/brand/logo.svg" alt="VPNDetection" height="40"/></picture>](https://vpndetection.io/?utm_source=readme&utm_medium=referral&utm_campaign=sdk-nodejs-nextjs)

## License

This project is licensed under the [MIT License](LICENSE).
