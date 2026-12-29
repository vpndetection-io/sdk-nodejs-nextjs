// The adapter, driven with real NextRequest/NextResponse objects.
//
// Next has no socket peer to offer - `NextRequest.ip` was removed in Next 15 -
// so every address here arrives on a header. That is not a shortcut in the
// test: it is the only thing the runtime exposes, which is why this adapter's
// default selector is a header rather than a connection.

import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';

import { NextRequest, NextResponse } from 'next/server.js';
import { VPNDetection } from 'vpndetection';

import {
    LOOKUP_HEADER, createGuard, createProxy, defaultIpSelector, headerIpSelector, readLookup,
    xffIpSelector,
} from '../dist/index.js';

const PUBLIC_IP = '45.83.91.1';
// The client names itself and its version on every request, from 5.19.0.
const BASE_VERSION = createRequire(import.meta.url)('vpndetection/package.json').version;

function stubClient(body = { is_vpn: true, vpn: { provider: 'nordvpn' } }) {
    const asked = [];
    const client = new VPNDetection({
        cache: false,
        retries: 0,
        fetch: async (input) => {
            const url = new URL(typeof input === 'string' ? input : input.url);
            const ip = decodeURIComponent(url.pathname.slice(1));
            asked.push(ip);
            return new Response(JSON.stringify({ ip: ip, ...body }), {
                status: 200, headers: { 'content-type': 'application/json' },
            });
        },
    });
    return { client: client, asked: asked };
}

function request(headers = {}, url = 'https://example.test/') {
    return new NextRequest(new Request(url, { headers: headers }));
}

const fixedIp = () => PUBLIC_IP;

test('continues and forwards the answer to the app', async () => {
    const { client: client, asked: asked } = stubClient();
    const proxy = createProxy({ client: client, ipSelector: fixedIp });

    const response = await proxy(request());
    assert.equal(response.status, 200);

    const forwarded = readLookup(overriddenHeaders(response));
    assert.equal(forwarded.ip, PUBLIC_IP);
    assert.equal(forwarded.isVpn, true);
    assert.equal(forwarded.blocked, false);
    assert.deepEqual(asked, [PUBLIC_IP]);
});

// A header carries bytes, so an answer with a flag emoji or a currency sign must still go through,
// and read back as it was served.
test('forwards an answer carrying text a header cannot hold as it is', async () => {
    const location = {
        continent: 'EU', continent_name: 'Europe', country: 'AT', country_name: 'Austria',
        timezone: 'Europe/Vienna', currency_code: 'EUR', currency_name: 'Euro', currency_symbol: '€',
        flag_emoji: '🇦🇹', flag_unicode: 'U+1F1E6 U+1F1F9',
    };
    const { client: client } = stubClient({ is_vpn: true, location: location });
    const proxy = createProxy({ client: client, ipSelector: fixedIp });

    const response = await proxy(request());
    assert.equal(response.status, 200);

    const forwarded = readLookup(overriddenHeaders(response));
    assert.deepEqual(forwarded.result.location, location);
});

// A bogon is answered by the client with no request made. Through 2.1.29 its
// forwarded `result` was an empty object, so a Server Component read nothing.
test('forwards a bogon peer\'s local answer in the wire shape', async () => {
    const { client: client, asked: asked } = stubClient();
    const proxy = createProxy({ client: client, ipSelector: () => '10.0.0.1' });

    const response = await proxy(request());
    assert.equal(response.status, 200);

    const forwarded = readLookup(overriddenHeaders(response));
    assert.equal(forwarded.ip, '10.0.0.1');
    assert.equal(forwarded.isVpn, false);
    assert.equal(forwarded.result.is_bogon, true);
    assert.equal(forwarded.result.is_vpn, false);
    assert.equal(forwarded.result.asn.asn, 0);
    assert.deepEqual(forwarded.result.dns_resolver, {});
    assert.deepEqual(asked, []);
});

// NextResponse.next({ request: { headers } }) does not put the headers on the
// response; it records them for the server to replay onto the onward request.
// Reading them back is the only way to assert what the app will actually see.
function overriddenHeaders(response) {
    const overridden = {};
    for (const [name, value] of response.headers) {
        const match = name.match(/^x-middleware-request-(.+)$/);
        if (match) {
            overridden[match[1]] = value;
        }
    }
    return { get: (name) => overridden[name.toLowerCase()] ?? null };
}

test('blocks with 403 when the condition matches, and passes when it does not', async () => {
    const vpn = stubClient({ is_vpn: true, vpn: { provider: 'nordvpn' } });
    const blocking = createProxy({
        client: vpn.client, ipSelector: fixedIp, blockCondition: { isVpn: true },
    });
    const denied = await blocking(request());
    assert.equal(denied.status, 403);
    assert.deepEqual(await denied.json(), { error: 'access denied' });

    const clean = stubClient({ is_vpn: false, vpn: {} });
    const allowing = createProxy({
        client: clean.client, ipSelector: fixedIp, blockCondition: { isVpn: true },
    });
    assert.equal((await allowing(request())).status, 200);
});

// Every answer carries is_bot, and a paid one's bot says whether its operator
// vouches for the address, so either condition blocks a bot's public address and
// lets the rest through.
test('a condition on a bot blocks a bot and passes the rest', async () => {
    for (const condition of [{ isBot: true }, { bot: { verified: true } }]) {
        for (const [isBot, bot] of [[true, { provider: 'google', verified: true }], [false, {}]]) {
            const served = stubClient({ is_vpn: false, is_bot: isBot, bot: bot });
            const proxy = createProxy({ client: served.client, ipSelector: fixedIp, blockCondition: condition });
            const response = await proxy(request());
            assert.equal(response.status, isBot ? 403 : 200, `${JSON.stringify(condition)} against isBot ${isBot}`);
            assert.deepEqual(served.asked, [PUBLIC_IP]);
        }
    }
});

test('onBlocked replaces the refusal entirely', async () => {
    const { client: client } = stubClient();
    const proxy = createProxy({
        client: client,
        ipSelector: fixedIp,
        blockCondition: { isVpn: true },
        onBlocked: (req, lookup) => NextResponse.redirect(
            new URL(`/no-vpn?p=${lookup.result.vpn.provider}`, req.url),
        ),
    });
    const response = await proxy(request());
    assert.equal(response.status, 307);
    assert.match(response.headers.get('location'), /\/no-vpn\?p=nordvpn$/);
});

// Next reads nothing returned from a proxy as "carry on", which let a visitor the condition matched in.
test('an onBlocked that returns nothing is refused with the default 403', async () => {
    for (const nothing of [undefined, null, false]) {
        for (const onBlocked of [() => nothing, async () => nothing]) {
            const { client: client } = stubClient();
            const proxy = createProxy({
                client: client, ipSelector: fixedIp, blockCondition: { isVpn: true }, onBlocked: onBlocked,
            });
            const response = await proxy(request());
            assert.equal(response?.status, 403, `${onBlocked.constructor.name} ${nothing}`);
            assert.deepEqual(await response.json(), { error: 'access denied' });
        }
    }
});

// The whole basis of trusting the header downstream. Without the delete, a
// visitor sets it themselves and tells the app whatever they like.
test('a forged lookup header from the caller is deleted before ours is set', async () => {
    const { client: client } = stubClient();
    const proxy = createProxy({ client: client, ipSelector: fixedIp });

    const forged = JSON.stringify({ ip: '8.8.8.8', isVpn: false, blocked: false });
    const response = await proxy(request({ [LOOKUP_HEADER]: forged }));

    const forwarded = readLookup(overriddenHeaders(response));
    assert.equal(forwarded.ip, PUBLIC_IP, 'the forgery survived into the app');
    assert.equal(forwarded.isVpn, true);
});

test('a forged header is deleted even when nothing was looked up', async () => {
    const { client: client } = stubClient();
    const proxy = createProxy({
        client: client, ipSelector: fixedIp, skip: () => true,
    });
    const forged = JSON.stringify({ ip: '8.8.8.8', isVpn: false, blocked: false });
    const response = await proxy(request({ [LOOKUP_HEADER]: forged }));
    assert.equal(readLookup(overriddenHeaders(response)), undefined,
        'a skipped request must not carry a caller-supplied answer');
    // No override at all would hand the app the request's own headers, the forged one included.
    const kept = response.headers.get('x-middleware-override-headers')?.split(',') ?? [];
    assert.ok(kept.length > 0, 'the onward request must be rewritten without the forged header');
    assert.ok(!kept.includes(LOOKUP_HEADER));
});

// The headers the app is handed after a response that goes on to it, as Next's router builds them: the ones
// the response lists in x-middleware-override-headers, or every one the request came with where it lists
// none, then the response's own headers over them.
function appHeaders(sent, response) {
    const listed = response.headers.get('x-middleware-override-headers');
    const headers = new Headers(listed ? [] : sent);
    for (const name of listed ? listed.split(',') : []) {
        headers.set(name, response.headers.get(`x-middleware-request-${name}`));
    }
    for (const [name, value] of response.headers) {
        if (!name.startsWith('x-middleware-')) {
            headers.set(name, value);
        }
    }
    return headers;
}

const FORGED = JSON.stringify({ ip: '8.8.8.8', blocked: false, result: { is_vpn: false } });

function blockedProxy(onBlocked) {
    return createProxy({
        client: stubClient().client, ipSelector: fixedIp, blockCondition: { isVpn: true }, onBlocked: onBlocked,
    });
}

// Returns `headers` with one more, as an app setting its own would.
function withHeader(headers, name, value) {
    const copy = new Headers(headers);
    copy.set(name, value);
    return copy;
}

test('an onBlocked that goes on to the app never carries the visitor\'s lookup header', async () => {
    const other = (req) => new URL('/other', req.url);
    const ways = {
        'a bare next': () => NextResponse.next(),
        'next with the request\'s headers': (req) => NextResponse.next({ request: { headers: req.headers } }),
        'next with a header of its own': (req) => NextResponse.next({
            request: { headers: withHeader(req.headers, 'x-added', '2') },
        }),
        'a bare rewrite': (req) => NextResponse.rewrite(other(req)),
        'a rewrite with the request\'s headers': (req) => NextResponse.rewrite(other(req), {
            request: { headers: req.headers },
        }),
        'the request\'s headers as the response\'s': (req) => NextResponse.next({ headers: req.headers }),
    };
    for (const [way, onBlocked] of Object.entries(ways)) {
        const visit = request({ [LOOKUP_HEADER]: FORGED, 'x-kept': '1', cookie: 'a=1' });
        const sent = new Headers(visit.headers);
        const response = await blockedProxy(onBlocked)(visit);
        const app = appHeaders(sent, response);
        assert.equal(app.get(LOOKUP_HEADER), null, way);
        assert.deepEqual([app.get('x-kept'), app.get('cookie')], ['1', 'a=1'], way);
        assert.equal(app.get('x-added'), way === 'next with a header of its own' ? '2' : null, way);
        assert.equal(response.headers.has('x-middleware-rewrite'), way.includes('rewrite'), way);
    }
});

test('an onBlocked keeps the lookup header it set itself, and what else it wrote', async () => {
    const guard = createGuard({ client: stubClient().client, ipSelector: fixedIp, blockCondition: { isVpn: true } });
    const visit = () => request({ [LOOKUP_HEADER]: FORGED });
    const appSees = async (onBlocked) => {
        const visitor = visit();
        const sent = new Headers(visitor.headers);
        return appHeaders(sent, await blockedProxy(onBlocked)(visitor));
    };

    const own = await appSees((req) => NextResponse.next({
        request: { headers: withHeader(req.headers, LOOKUP_HEADER, 'the app\'s own') },
    }));
    assert.equal(own.get(LOOKUP_HEADER), 'the app\'s own');
    const forward = (req, lookup) => guard.forward(req, lookup);
    const forwarded = readLookup(await appSees(forward));
    assert.deepEqual([forwarded.ip, forwarded.blocked], [PUBLIC_IP, true]);
    // A visitor can work out what the app would be sent, and sending it must not have it taken off.
    const guessed = (await appSees(forward)).get(LOOKUP_HEADER);
    const again = request({ [LOOKUP_HEADER]: guessed, 'x-kept': '1' });
    const sent = new Headers(again.headers);
    assert.equal(appHeaders(sent, await blockedProxy(forward)(again)).get(LOOKUP_HEADER), guessed);

    const response = await blockedProxy(() => {
        const next = NextResponse.next({ status: 200, headers: { 'x-seen': 'yes' } });
        next.cookies.set('seen', '1');
        return next;
    })(visit());
    assert.equal(response.headers.get('x-seen'), 'yes');
    assert.equal(response.cookies.get('seen')?.value, '1');
});

// Next reads an empty list of headers as none, and passes on every header the visitor sent.
test('an onBlocked that lists the lookup header alone does not have the visitor\'s passed on', async () => {
    const visit = request({ [LOOKUP_HEADER]: FORGED, 'x-kept': '1' });
    const sent = new Headers(visit.headers);
    const response = await blockedProxy((req) => NextResponse.next({
        request: { headers: new Headers({ [LOOKUP_HEADER]: req.headers.get(LOOKUP_HEADER) ?? '' }) },
    }))(visit);
    assert.equal(readLookup(appHeaders(sent, response)), undefined);
});

// One response object may answer every request, so what one visitor sent must not be written into it.
test('a response onBlocked reuses never carries another visitor\'s headers', async () => {
    const shared = NextResponse.next();
    const written = [...shared.headers];
    const proxy = blockedProxy(() => shared);
    for (const cookie of ['a=1', 'b=2']) {
        const visit = request({ [LOOKUP_HEADER]: FORGED, cookie: cookie });
        const sent = new Headers(visit.headers);
        const app = appHeaders(sent, await proxy(visit));
        assert.deepEqual([app.get('cookie'), app.get(LOOKUP_HEADER)], [cookie, null]);
    }
    assert.deepEqual([...shared.headers], written);
});

test('a redirect or a plain response from onBlocked, or a visitor with no header, changes nothing', async () => {
    const forging = { [LOOKUP_HEADER]: FORGED };
    for (const [headers, answer] of [
        [forging, NextResponse.redirect('https://example.test/unavailable')],
        [forging, NextResponse.json({ error: 'no' }, { status: 451 })],
        [forging, new Response('no', { status: 403 })],
        [{}, NextResponse.next()],
        [{}, NextResponse.rewrite('https://example.test/other')],
    ]) {
        const written = [...answer.headers];
        const response = await blockedProxy(() => answer)(request(headers));
        assert.equal(response, answer);
        assert.deepEqual([...response.headers], written);
    }
});

test('forward: false leaves the header off entirely', async () => {
    const { client: client, asked: asked } = stubClient();
    const proxy = createProxy({ client: client, ipSelector: fixedIp, forward: false });
    const response = await proxy(request());
    assert.equal(readLookup(overriddenHeaders(response)), undefined);
    assert.deepEqual(asked, [PUBLIC_IP], 'the lookup still runs; only the header is left off');
});

test('createGuard composes with a proxy that does other work', async () => {
    const { client: client } = stubClient();
    const guard = createGuard({ client: client, ipSelector: fixedIp });

    const req = request();
    const lookup = await guard(req);
    assert.equal(lookup.result.isVpn, true);
    assert.equal(lookup.blocked, false);

    const response = guard.forward(req, lookup);
    assert.equal(readLookup(overriddenHeaders(response)).isVpn, true);
});

test('skip claims the request and costs no lookup', async () => {
    const { client: client, asked: asked } = stubClient();
    const proxy = createProxy({
        client: client, ipSelector: fixedIp, blockCondition: { isVpn: true },
        skip: (req) => req.nextUrl.pathname === '/',
    });
    assert.equal((await proxy(request())).status, 200);
    assert.deepEqual(asked, []);
    // The request skip does not claim is looked up and refused, or the above passes with no proxy.
    assert.equal((await proxy(request({}, 'https://example.test/other'))).status, 403);
    assert.deepEqual(asked, [PUBLIC_IP]);
});

test('a failing lookup lets the visitor through', async () => {
    const failing = new VPNDetection({
        retries: 0,
        fetch: async () => new Response('{"error":"boom"}', { status: 500 }),
    });
    const proxy = createProxy({
        client: failing, ipSelector: fixedIp, blockCondition: { isVpn: true },
    });
    const response = await proxy(request());
    assert.equal(response.status, 200);
    assert.equal(readLookup(overriddenHeaders(response)).error, 'server_error');
});

test('selectors read what they say they read', () => {
    const chained = request({ 'x-forwarded-for': `${PUBLIC_IP}, 70.41.3.18, 150.172.238.178` });
    assert.equal(defaultIpSelector(chained), PUBLIC_IP);
    assert.equal(xffIpSelector()(chained), PUBLIC_IP);
    assert.equal(xffIpSelector({ depth: 1 })(chained), '150.172.238.178');

    const cf = request({ 'cf-connecting-ip': '45.83.91.9' });
    assert.equal(headerIpSelector('CF-Connecting-IP')(cf), '45.83.91.9');
    assert.equal(defaultIpSelector(request({})), undefined,
        'Next has no socket peer, so with no forwarded header there is no address');
});

// RFC 9110 5.3: a repeated field line is one list. A visitor's forged line comes first and the proxy's second,
// so the depth-1 selector must pick the proxy's entry from the second line, the last of the joined list. Next
// reads `request.headers`, a Fetch `Headers`, whose `get` joins the lines of a name with ", ", so nothing here is
// the adapter's own join. The two lines are two entries of the header list, never one string typed with a comma:
// as pairs and as two `append` calls, through `NextRequest` and the proxy.
test('a repeated X-Forwarded-For is one list, and depth 1 picks the proxy\'s entry', async () => {
    const FORGED = '8.8.8.8';
    const PROXY_ENTRY = '150.172.238.178';
    const twice = (second) => [
        new Headers([['x-forwarded-for', FORGED], ['x-forwarded-for', second]]),
        (() => {
            const headers = new Headers();
            headers.append('x-forwarded-for', FORGED);
            headers.append('x-forwarded-for', second);
            return headers;
        })(),
    ];
    for (const second of [PROXY_ENTRY, `70.41.3.18, ${PROXY_ENTRY}`]) {
        for (const headers of twice(second)) {
            const carried = request(headers);
            assert.equal(carried.headers.get('x-forwarded-for'), `${FORGED}, ${second}`, 'the lines are one list');
            assert.equal(xffIpSelector({ depth: 1 })(carried), PROXY_ENTRY);
            assert.equal(xffIpSelector()(carried), FORGED, 'the left-most entry is still the forgery');

            const { client: client, asked: asked } = stubClient();
            const proxy = createProxy({ client: client, ipSelector: xffIpSelector({ depth: 1 }) });
            const response = await proxy(request(headers));
            assert.equal(response.status, 200);
            const forwarded = readLookup(overriddenHeaders(response));
            assert.deepEqual(asked, [PROXY_ENTRY], `${second}: the proxy's entry, never the forged first line's`);
            assert.equal(forwarded.ip, PROXY_ENTRY);
            assert.equal(forwarded.result.is_bogon, undefined, 'a public address, looked up rather than answered locally');
        }
    }
});

// An answer without is_vpn forwards no isVpn either, so a missing flag is never "not a VPN", and a condition on
// it never matches: it is a plan gap, reported under onMissingField. The API leaves is_vpn out of the basics a
// capped key gets, which raise before they reach the proxy (the next test).
test('an answer without is_vpn forwards no isVpn and is a plan gap for a condition on it', async () => {
    const basics = { is_relay: false, is_tor: false };
    const warnings = [];
    const proxy = createProxy({
        client: stubClient(basics).client, ipSelector: fixedIp, blockCondition: { isVpn: true },
        onWarn: (m) => warnings.push(m),
    });
    const response = await proxy(request());
    assert.equal(response.status, 200);

    const forwarded = readLookup(overriddenHeaders(response));
    assert.equal(forwarded.ip, PUBLIC_IP);
    assert.equal(forwarded.error, undefined);
    assert.equal(forwarded.blocked, false);
    assert.equal('isVpn' in forwarded, false);
    assert.equal('is_vpn' in forwarded.result, false);
    assert.equal(warnings.filter((m) => /blockCondition names isVpn,/.test(m)).length, 1, warnings.join('; '));

    const guard = createGuard({ client: stubClient(basics).client, ipSelector: fixedIp, onWarn: () => {} });
    const lookup = await guard(request());
    assert.equal(lookup.result.isVpn, undefined, 'the result reads it absent, never false');

    const strict = createProxy({
        client: stubClient(basics).client, ipSelector: fixedIp, blockCondition: { isVpn: true },
        onMissingField: 'throw',
    });
    await assert.rejects(() => strict(request()), /blockCondition names isVpn,/);
});

// A capped lookup is a failed one: the base client raises quota_exceeded, so the request passes with no answer
// forwarded and no condition evaluated, failClosed refuses it, and the error log names quota_exceeded, once.
test('a capped lookup fails open with no answer, fails closed on request, and logs once', async () => {
    const capped = { is_relay: false, is_tor: false, cap_reached: true };
    const logs = [];
    const warnings = [];
    const proxy = createProxy({
        client: stubClient(capped).client, ipSelector: fixedIp, blockCondition: { isVpn: true },
        onError: (m) => logs.push(m), onWarn: (m) => warnings.push(m),
    });
    for (let i = 0; i < 3; i++) {
        const response = await proxy(request());
        assert.equal(response.status, 200, 'fails open');
        const forwarded = readLookup(overriddenHeaders(response));
        assert.equal(forwarded.error, 'quota_exceeded');
        assert.equal(forwarded.result, undefined, 'no answer is forwarded');
        assert.equal(forwarded.blocked, false);
    }
    assert.equal(logs.length, 1, logs.join('; '));
    assert.match(logs[0], /quota_exceeded/);
    assert.deepEqual(warnings, [], 'no condition was evaluated');

    const closedLogs = [];
    const closed = createProxy({
        client: stubClient(capped).client, ipSelector: fixedIp, blockCondition: { isVpn: true }, failClosed: true,
        onError: (m) => closedLogs.push(m),
    });
    assert.equal((await closed(request())).status, 403, 'failClosed refuses it');
    assert.equal(closedLogs.length, 1);

    const quiet = [];
    const fine = createProxy({
        client: stubClient({ is_vpn: false, cap_reached: false }).client, ipSelector: fixedIp,
        blockCondition: { isVpn: true }, onError: (m) => quiet.push(m),
    });
    const ok = await fine(request());
    assert.equal(ok.status, 200);
    assert.equal(readLookup(overriddenHeaders(ok)).error, undefined);
    assert.deepEqual(quiet, [], 'an uncapped request logs nothing');
});

test('no resolvable address fails open rather than blocking everyone', async () => {
    const { client: client } = stubClient();
    const warnings = [];
    const proxy = createProxy({
        client: client, blockCondition: { isVpn: true }, onWarn: (m) => warnings.push(m),
    });
    const response = await proxy(request({}));
    assert.equal(response.status, 200);
    assert.match(warnings[0], /could not resolve a client address/);
});

test('the deadline bounds the request rather than the visitor waiting on us', async () => {
    const hung = new VPNDetection({ retries: 0, fetch: () => new Promise(() => {}) });
    const proxy = createProxy({
        client: hung, ipSelector: fixedIp, timeoutMs: 150, blockCondition: { isVpn: true },
    });
    const started = Date.now();
    const response = await proxy(request());
    assert.equal(response.status, 200);
    assert.equal(readLookup(overriddenHeaders(response)).error, 'network');
    assert.ok(Date.now() - started < 3000, 'the visitor was held past the budget');
});

test('a condition that constrains nothing is refused at construction', () => {
    assert.throws(() => createProxy({ blockCondition: { isVpn: false } }), /constrains nothing/);
    assert.throws(() => createGuard({ blockCondition: {} }), /constrains nothing/);
});

// Such an entry passed any answer, so a rule put together from optional settings refused every visitor.
test('a condition list with an entry that names nothing is refused at construction', () => {
    for (const blockCondition of [[{ isVpn: true }, { isTor: false }], [{ isVpn: true }, {}]]) {
        for (const build of [createProxy, createGuard]) {
            assert.throws(() => build({ apiKey: 'k', blockCondition: blockCondition }),
                /blockCondition\[1\] constrains nothing/, build.name);
        }
    }
});

test('an onWarn that throws does not stop the app on a misspelled option', (t) => {
    t.mock.method(console, 'error', () => {});
    const onWarn = () => {
        throw new TypeError('this is undefined');
    };
    for (const build of [createProxy, createGuard]) {
        build({ apiKey: 'k', blockConditon: { isVpn: true }, onWarn: onWarn });
    }
});

// Through vpndetection 5.19.0 each was taken, and every request then passed as a failed lookup.
test('a timeout or retry count no lookup can run is refused at construction', () => {
    for (const options of [{ timeoutMs: 0 }, { timeoutMs: NaN }, { retries: -1 }, { retries: 1.5 }]) {
        assert.throws(() => createProxy({ blockCondition: { isVpn: true }, ...options }),
            (err) => err.kind === 'bad_request', JSON.stringify(options));
        assert.throws(() => createGuard(options), (err) => err.kind === 'bad_request', JSON.stringify(options));
    }
});

// A key it does not read did nothing: a misspelled `blockCondition` blocked nobody without a word.
// createProxy builds its guard, so it warns once and not twice.
test('a key the proxy does not read warns once at construction, naming the options', () => {
    for (const build of [createProxy, createGuard]) {
        const warned = [];
        build({ apiKey: 'key', blockConditon: { isVpn: true }, onWarn: (message) => warned.push(message) });
        assert.deepEqual(warned, [
            'vpndetection: unknown option "blockConditon", which does nothing. The options are allowBots, '
            + 'apiKey, baseUrl, blockCondition, cache, client, failClosed, forward, ipSelector, onBlocked, '
            + 'onError, onMissingField, onWarn, retries, skip, timeoutMs.',
        ], build.name);
    }
});

test('every option it reads, onBlocked and forward included, warns nothing at construction', () => {
    for (const build of [createProxy, createGuard]) {
        const warned = [];
        build({
            client: stubClient().client,
            apiKey: 'key',
            baseUrl: 'https://example.test',
            cache: false,
            timeoutMs: 1000,
            retries: 0,
            ipSelector: fixedIp,
            blockCondition: { isVpn: true },
            failClosed: false,
            allowBots: false,
            onMissingField: 'warn',
            skip: () => false,
            onWarn: (message) => warned.push(message),
            onError: () => {},
            onBlocked: () => NextResponse.json({}, { status: 403 }),
            forward: false,
        });
        assert.deepEqual(warned, [], build.name);
    }
});

// Built exactly as the README builds it: an API key from the environment and nothing
// else. Every other test passes a client, so none could see the proxy fail to start,
// or send no key, the README's way.
test('builds as the README does, with the key set and unset', async () => {
    const realFetch = globalThis.fetch;
    const savedKey = process.env.VPNDETECTION_API_KEY;
    const sent = [];
    globalThis.fetch = async (input, init) => {
        const outgoing = new Request(input, init);
        if (new URL(outgoing.url).hostname !== 'api.vpndetection.io') {
            return realFetch(input, init);
        }
        sent.push({
            path: new URL(outgoing.url).pathname, auth: outgoing.headers.get('authorization'),
            agent: outgoing.headers.get('user-agent'),
        });
        return new Response(JSON.stringify({ ip: PUBLIC_IP, is_vpn: true }), {
            status: 200, headers: { 'content-type': 'application/json' },
        });
    };
    try {
        for (const key of ['readme-key', undefined]) {
            if (key === undefined) {
                delete process.env.VPNDETECTION_API_KEY;
            } else {
                process.env.VPNDETECTION_API_KEY = key;
            }
            sent.length = 0;

            const proxy = createProxy({ apiKey: process.env.VPNDETECTION_API_KEY });

            const response = await proxy(request({ 'x-forwarded-for': PUBLIC_IP }));
            assert.equal(response.status, 200, `key ${key}`);
            assert.equal(readLookup(overriddenHeaders(response))?.isVpn, true, `key ${key}`);
            assert.deepEqual(sent, [{
                path: `/${PUBLIC_IP}`, auth: key === undefined ? null : `Bearer ${key}`,
                agent: `vpndetection-nodejs/${BASE_VERSION}`,
            }]);
        }
    } finally {
        globalThis.fetch = realFetch;
        if (savedKey === undefined) {
            delete process.env.VPNDETECTION_API_KEY;
        } else {
            process.env.VPNDETECTION_API_KEY = savedKey;
        }
    }
});

// allowBots as the README builds it, with a public visitor on X-Forwarded-For:
// the agent that reaches the API is the visitor's own, a verified crawler passes
// the condition it meets, a spoofed or not_bot one is refused, and off sends none.
// A NextRequest built here carries no User-Agent of its own.
test('allowBots sends the visitor\'s User-Agent and lets only a verified crawler through', async () => {
    const realFetch = globalThis.fetch;
    const googlebot = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
    const sent = [];
    let verdict = 'verified';
    globalThis.fetch = async (input, init) => {
        const outgoing = new Request(input, init);
        const url = new URL(outgoing.url);
        if (url.hostname !== 'api.vpndetection.io') {
            return realFetch(input, init);
        }
        const agent = url.searchParams.get('user_agent');
        sent.push({ path: url.pathname, agent: agent });
        return new Response(JSON.stringify({
            ip: PUBLIC_IP, is_vpn: false, is_bot: true,
            ...(agent === null ? {} : { user_agent: { agent: 'Googlebot', kind: 'bot', verdict: verdict } }),
        }), { status: 200, headers: { 'content-type': 'application/json' } });
    };
    const visitor = (headers) => request({ 'x-forwarded-for': PUBLIC_IP, ...headers });
    try {
        assert.equal(visitor({}).headers.get('user-agent'), null);
        const on = createProxy({ apiKey: 'readme-key', cache: false, onWarn: () => {}, blockCondition: { isBot: true }, allowBots: true });
        for (const [v, status] of [['verified', 200], ['spoofed', 403], ['not_bot', 403], ['unverifiable', 403]]) {
            verdict = v;
            sent.length = 0;
            const response = await on(visitor({ 'user-agent': googlebot }));
            assert.equal(response.status, status, v);
            assert.deepEqual(sent, [{ path: `/${PUBLIC_IP}`, agent: googlebot }], `${v}: the visitor's own agent arrived`);
            if (status === 200) {
                assert.ok(response.headers.get('x-middleware-override-headers').split(',').includes(LOOKUP_HEADER));
                assert.equal(readLookup(overriddenHeaders(response)).result.user_agent.verdict, 'verified');
            }
        }
        verdict = 'verified';
        for (const headers of [{}, { 'user-agent': '' }]) {
            sent.length = 0;
            assert.equal((await on(visitor(headers))).status, 403, JSON.stringify(headers));
            assert.deepEqual(sent, [{ path: `/${PUBLIC_IP}`, agent: null }], `${JSON.stringify(headers)} sends none`);
        }
        const off = createProxy({ apiKey: 'readme-key', cache: false, onWarn: () => {}, blockCondition: { isBot: true } });
        sent.length = 0;
        assert.equal((await off(visitor({ 'user-agent': googlebot }))).status, 403);
        assert.deepEqual(sent, [{ path: `/${PUBLIC_IP}`, agent: null }], 'off sends none');
        const forged = createProxy({
            apiKey: 'readme-key', cache: false, onWarn: () => {}, blockCondition: { userAgent: { verdict: 'spoofed' } },
            allowBots: true,
        });
        verdict = 'spoofed';
        assert.equal((await forged(visitor({ 'user-agent': googlebot }))).status, 403);
        verdict = 'verified';
        assert.equal((await forged(visitor({ 'user-agent': googlebot }))).status, 200);
    } finally {
        globalThis.fetch = realFetch;
    }
});

// A bogon peer is no plan gap. Local development reaches the app from the loopback or a private address
// with a crawler's User-Agent, and the answer made locally carries no verdict: under onMissingField
// 'throw' the proxy rejected that request, which Next answers with a 500, and under 'warn' it logged that
// the plan lacks the member. Built as the README builds it, with the address on X-Forwarded-For.
test('a bogon peer sending a crawler agent is no plan gap, whether onMissingField throws or warns', async () => {
    const realFetch = globalThis.fetch;
    const googlebot = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
    const sent = [];
    globalThis.fetch = async (input, init) => {
        const outgoing = new Request(input, init);
        if (new URL(outgoing.url).hostname !== 'api.vpndetection.io') {
            return realFetch(input, init);
        }
        sent.push(new URL(outgoing.url).pathname);
        return new Response('{}', { status: 500 });
    };
    const problems = [];
    try {
        for (const peer of ['127.0.0.1', '10.0.0.1', '::1']) {
            for (const action of ['throw', 'warn']) {
                const label = `${peer}, ${action}`;
                const warnings = [];
                const proxy = createProxy({
                    apiKey: 'readme-key', cache: false, allowBots: true, blockCondition: { userAgent: { verdict: 'spoofed' } },
                    onMissingField: action, onWarn: (m) => warnings.push(m),
                });
                let response;
                try {
                    response = await proxy(request({ 'x-forwarded-for': peer, 'user-agent': googlebot }));
                } catch (err) {
                    problems.push(`${label}: the proxy threw, a 500 in Next: ${err.message}`);
                    continue;
                }
                const forwarded = readLookup(overriddenHeaders(response));
                if (response.status !== 200 || forwarded?.blocked !== false || forwarded.result?.is_bogon !== true) {
                    problems.push(`${label}: want an unblocked bogon answer, got ${response.status} ${JSON.stringify(forwarded)}`);
                }
                for (const message of warnings.filter((m) => !/not a public address/.test(m))) {
                    problems.push(`${label}: warned of a plan gap: ${message}`);
                }
            }
        }
    } finally {
        globalThis.fetch = realFetch;
    }
    assert.deepEqual(sent, [], 'a bogon never reaches the API');
    assert.deepEqual(problems, []);
});

// Some proxies write a visitor's address with its port, which the default selector reads off `X-Forwarded-For`.
test('an address written with its port is checked, and refused', async () => {
    const { client, asked } = stubClient();
    const proxy = createProxy({ client: client, blockCondition: { isVpn: true } });
    const response = await proxy(request({ 'x-forwarded-for': `${PUBLIC_IP}:51234` }));
    assert.equal(response.status, 403);
    assert.deepEqual(asked, [PUBLIC_IP]);
});
