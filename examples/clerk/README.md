# Clerk

A Next.js app on Clerk that looks up the address each new user signs up from, and decides in your own code what to do about it. It's the code of [our Clerk guide](https://docs.vpndetection.io/integrations/clerk?utm_source=readme&utm_medium=referral&utm_campaign=sdk-nodejs-nextjs) in a whole app, with the sign-up and sign-in pages in place.

- `app/api/webhooks/clerk/route.ts` takes Clerk's `user.created` webhook. Clerk's form posts to Clerk rather than to your app, so this is the one that sees every sign-up, a native app's included. It bans someone on Tor, lets in everyone else, and keeps what it found in the user's `privateMetadata.signup`. A relay is tested first, because some of the addresses iPhone users share through iCloud Private Relay are in proxy pools too. The rules are in `decide`, for you to change.
- `proxy.ts` is optional. It puts `vpndetection-next` in front of `/sign-up`, so a visitor on Tor or a VPN is sent to `/no-vpn` before Clerk's form loads.
- `vpn-signups.mjs` prints the day each of the week's VPN sign-ups was opened and the day it was last used. Run it with `node --env-file=.env.local vpn-signups.mjs`.

As they stand, the proxy turns a VPN away from the form, and the webhook lets one in that signs up with Google on `/sign-in` or in a native app. Once you take no VPN sign-ups at all, change `record` to `refuse` on the VPN line of `decide`. If you do take them, remove `{ isVpn: true }` from `proxy.ts`.

## Run it

```sh
cp .env.example .env.local
npm install
npm run dev
```

Put your VPNDetection key and your Clerk instance's keys in `.env.local`. In the Clerk Dashboard, add a webhook endpoint at `https://<your host>/api/webhooks/clerk` for `user.created`, and put its signing secret in `CLERK_WEBHOOK_SIGNING_SECRET`. While the app runs on your own machine, Clerk reaches it only through a tunnel such as ngrok.

The proxy takes the visitor's address from the left of `X-Forwarded-For`, which is right on Vercel and behind anything else that overwrites that header. Behind a proxy that appends to it, pass `ipSelector` as the package's README says.

A free key answers relay, Tor and VPN. The proxy flags and the VPN's name need a paid plan that includes them, and until you have one, `decide` never sees a proxy.

When a lookup fails, the proxy lets the visitor through to the form, and the webhook answers `503`, so that Clerk sends the event again later. A user who still has no `signup` after that was never checked, which isn't the same as clean.
