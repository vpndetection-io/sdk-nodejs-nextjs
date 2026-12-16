# Clerk

A Next.js app on Clerk that keeps VPN, Tor and proxy sign-ups out with VPNDetection, for what Clerk Protect leaves out. It does it two ways, and you can keep either or both.

- `proxy.ts` puts `vpndetection-next` in front of `/sign-up`, so a visitor through a VPN, Tor or a proxy lands on `/no-vpn` before Clerk's form loads.
- `app/api/webhooks/clerk/route.ts` takes Clerk's `user.created` webhook, looks up the address the sign-up came from, keeps what it found in the user's `privateMetadata.vpndetection` and bans the user on a signal you name. Clerk's form posts to Clerk rather than to your app, so this is the one that sees every sign-up, a native app's included.

## Run it

```sh
cp .env.example .env.local
npm install
npm run dev
```

Put your VPNDetection key and your Clerk instance's keys in `.env.local`. In the Clerk Dashboard, add a webhook endpoint at `https://<your host>/api/webhooks/clerk` for `user.created`, and put its signing secret in `CLERK_WEBHOOK_SIGNING_SECRET`. `VPNDETECTION_BAN_ON` names the signals that ban, any of `vpn`, `tor`, `proxy`, `relay` and `hosting`, separated by commas; it's `tor` by default.

The proxy takes the visitor's address from the left of `X-Forwarded-For`, which is right on Vercel and behind anything else that overwrites that header. Behind a proxy that appends to it, pass `ipSelector` as the package's README says. A term your key's plan doesn't include never matches, and the proxy logs which ones once.

A lookup that fails lets the sign-up through, and the webhook leaves the user unflagged.
