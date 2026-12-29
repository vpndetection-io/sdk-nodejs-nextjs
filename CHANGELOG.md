# Changelog

What each release changed for you, newest first. Each line is a commit's summary, linked to its full description and diff. Releases before 2.0.3 are described by their release commits.

## 3.0.12 - 2026-12-29

### Fixes

- Require vpndetection 6.5.1: an address written with its port is checked, an async skip is obeyed, a base URL with an @ past its host is refused, and allowBots knows three more crawlers ([`d17f93a`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/d17f93ac283a856e3ed4b1a89e6a410e30c589bb))

## 3.0.11 - 2026-12-28

### Features

- Require vpndetection 6.5.0: a proxy says how it matched, a rejecting onWarn or onError no longer ends the process, and allowBots knows five more crawlers ([`dd306f3`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/dd306f37a5931aa5dc94a0cf7c86ecb029cb9e80))

## 3.0.10 - 2026-12-27

### Fixes

- Require vpndetection 6.4.2: recognize 4 more crawlers, expire cached answers on Workers, log a wrong base URL, and refuse a base URL with a login ([`5d3b374`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/5d3b3746bd84950361be805765a3813fe42cbfdb))

## 3.0.9 - 2026-12-26

### Fixes

- Require vpndetection 6.4.1: recognize 8 more crawlers, and refuse an unreadable userAgents key or null database metadata ([`b72e2cb`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/b72e2cb5357f0bd169e2c79c5b857a18a12291af))

## 3.0.8 - 2026-12-26

### Fixes

- Keep a visitor's x-vpndetection off what onBlocked passes to your app ([`a3ce5d1`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/a3ce5d165303bae70d9141510a34ab5ec165620b))
- Refuse with the default 403 when onBlocked returns nothing ([`fe4fb81`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/fe4fb810ad767b3385e52638f431307272630ed7))

## 3.0.7 - 2026-12-25

### Features

- Require vpndetection 6.4.0: an empty condition entry is refused, text that is no address is never looked up, and a withheld crawler agent is said ([`a8c36a7`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/a8c36a7bbf6bef7a6c198c86dc63b36f2787ec6a))

## 3.0.6 - 2026-12-24

### Features

- Require vpndetection 6.3.0: failed lookups are logged, long User-Agents are cut, and Node resolution finds the types ([`ff1426a`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/ff1426a258ebb0321cc71df2e5792b4c535d77cb))

## 3.0.5 - 2026-12-23

### Fixes

- Require vpndetection 6.2.3: its requests work under Deno ([`78d91af`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/78d91af57702c4005fb500073a1c02ca0c13c005))

## 3.0.4 - 2026-12-22

### Fixes

- Require vpndetection 6.2.2: non-public client addresses warn once ([`f8c70de`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/f8c70de614dbcae3b2ff5a27c3e9a747410188c6))

## 3.0.3 - 2026-12-19

### Fixes

- Require vpndetection 6.2.1: a bound with no number is refused at build ([`36238ae`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/36238ae2e09099dde39e4dab26cfedcf554b8a5a))

## 3.0.2 - 2026-12-10

### Features

- Warn at build of an option it does not read, on vpndetection 6.2.0 ([`57271b6`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/57271b66ffdd641497f9e625d8afbe86214835de))

## 3.0.1 - 2026-12-05

### Features

- Require vpndetection 6.1.0: ISP proxies, and a spent quota logged once a minute ([`af523d3`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/af523d32f5c1bbf0bedc4a546f07c0a3191c6efc))
- ISP Proxy IP: name is_ispproxy and ispproxy in the README ([`2cc55e1`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/2cc55e1205eb71293ccac837582a343ad833b759))
- Log a spent quota (429 quota_exceeded) once a minute ([`09620c2`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/09620c2ab68d2635b562ecd25434035152494862))

## 3.0.0 - 2026-11-29

### Breaking changes

- Require vpndetection 6.0.0: a capped answer raises quota_exceeded, and the middleware fails open and logs it ([`0c5c590`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/0c5c590e8bc84efc74b86433e7bb15da280ef3f0))

### Fixes

- README and tests: a capped lookup fails open with no answer, and absent is not false ([`914c90b`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/914c90baab5a8ee639486f127f136edfae62702f))

## 2.2.7 - 2026-11-29

### Features

- Require vpndetection 5.24.0: a free key's answer without is_vpn is read ([`bea4784`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/bea47849f5f5521a7f6f422870149a73d9f9129a))

### Fixes

- Forward isVpn only where the API sent is_vpn, for a free key past its full answers ([`b5f6bd0`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/b5f6bd0b3c2474f41314dc68cbc04780d288677b))
- README: the free plan, and what a free key's answers hold ([`f053e2e`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/f053e2ea9db506fca3e03c65563307738de114e1))

## 2.2.6 - 2026-11-28

### Fixes

- Require vpndetection 5.23.1: a bogon's answer reports no missing member ([`75d3344`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/75d3344c052c52dbb4b997c78e9fa506b23a6b02))

## 2.2.5 - 2026-11-27

### Features

- Require vpndetection 5.23.0: a keyless answer without the AS's type reads ([`456ff3a`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/456ff3a28ea2b8f80a8191946698a069bab3d32e))

## 2.2.4 - 2026-11-26

### Fixes

- Require vpndetection 5.22.1: a condition on the verdict is no plan gap for a request that sent no agent ([`960eee9`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/960eee943906373bf98dd310fc682f1efbd0ac16))

## 2.2.3 - 2026-11-26

### Features

- Require vpndetection 5.22.0: allowBots sends only a crawler's User-Agent, at most four an address ([`67b473f`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/67b473f8d238c16f5e2af6f62f1ec99fd42adc6c))

## 2.2.2 - 2026-11-25

### Fixes

- Require vpndetection 5.21.1: its README and doc comments name the Data plan, not the retired plans ([`cadfa56`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/cadfa5674c8bb60fc95c2d71d2fec8a1227e52e4))

## 2.2.1 - 2026-11-24

### Fixes

- Require vpndetection 5.21.0: a condition on a list member, such as pubproxy.protocols or a web row's port, matches any element ([`552e30e`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/552e30e2e15fbc51c9afb3504fa66be85d509833))

## 2.2.0 - 2026-11-24

### Features

- Let a verified crawler through with allowBots ([`6791c73`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/6791c73c360d995b4afd0e30d1932400fbf7e79a))
- Require vpndetection 5.20.0: a user agent sent with a lookup, and twelve first_seen and last_seen members read as dates ([`a5928ee`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/a5928ee40554bf94e3e7ceac81e82c5b70155f87))

## 2.1.30 - 2026-11-23

### Fixes

- Require vpndetection 5.19.2: a bogon visitor's forwarded result carries the answer, is_bogon included ([`6d367ba`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/6d367ba716700873155261f8d7669ceaae6b627e))

## 2.1.29 - 2026-11-23

### Fixes

- Require vpndetection 5.19.1: a timeout or retry count no lookup can run is refused when the middleware is built ([`922fac2`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/922fac249164a28cb8639bc1584dc72f4e87b1fa))

## 2.1.28 - 2026-11-23

### Features

- Require vpndetection 5.19.0: every request names the SDK in its User-Agent ([`dc627ef`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/dc627efbccad73b80fa45231b3d0e3c6acb50065))

## 2.1.27 - 2026-11-22

### Features

- Require vpndetection 5.18.0: isBot and bot, and an AS without its country or RPKI status is refused ([`5302359`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/53023598fe5e746b1d642214906e9913966dd6f6))

## 2.1.26 - 2026-11-22

### Fixes

- Require vpndetection 5.17.1: a cache TTL or size that is not a whole number from 1 is refused ([`57915d8`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/57915d83e5ebab2f504b531ff05638ba2810b39e))

## 2.1.25 - 2026-11-20

### Features

- Require vpndetection 5.17.0: a lookup reads the network, service, company and abuse members ([`06c508e`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/06c508eff45816435a037be3f059b0a3d5bfbbbc))

## 2.1.24 - 2026-11-19

### Fixes

- Require vpndetection 5.16.2: a reduced answer is cached a minute at most ([`4a56123`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/4a561237ff18213d6d738e3c99e7d44a66c8eaf6))

## 2.1.23 - 2026-11-19

### Fixes

- Require vpndetection 5.16.1: re-pinned to spec 2026.11.18 ([`15e3fe5`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/15e3fe546ac57ab29925674147404003e244ad0c))

## 2.1.22 - 2026-11-18

### Fixes

- Require vpndetection 5.16.0: cap_reached past a paid plan's overage cap ([`756735f`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/756735f384421d564fa1cbb42ecfd14345bf87a3))

## 2.1.21 - 2026-11-16

### Fixes

- Require vpndetection 5.15.0: the plan's name ([`d864bd2`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/d864bd2a1062a9144bc67b570ecc283b7b84da5f))

## 2.1.20 - 2026-11-14

### Fixes

- Require vpndetection 5.14.0: is_bogon on every answer, and provider_name beside each provider ([`79fa2f8`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/79fa2f8bb29eafc774a0e8b2c52433056e727f54))

## 2.1.19 - 2026-11-11

### Fixes

- Require vpndetection 5.13.2: Unlimited, the free plan, never the Unlimited tier ([`eb6b6c9`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/eb6b6c9b0030e94b8610ccef32062db3256e95e4))

## 2.1.18 - 2026-11-11

### Fixes

- Require vpndetection 5.13.1: the free plan's daily trial, never a trial key ([`9039b95`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/9039b9586b863f84f79d607030966f07b07fe930))

## 2.1.17 - 2026-11-11

### Features

- Require vpndetection 5.13.0: trial_expired on a trial key's answers ([`44d65f9`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/44d65f99a7d082e4f2844a32c273d9b934c15085))

## 2.1.16 - 2026-11-11

### Fixes

- Require vpndetection 5.12.2: the Unlimited tier and its terms ([`cd5105f`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/cd5105ff55f0daf9be5dec6e91ca07ebedc6ef62))

## 2.1.15 - 2026-11-11

### Fixes

- Require vpndetection 5.12.1: plainer words on lookups without a key ([`7258e45`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/7258e45c28ab4930250004287c5ca391de477b8a))

## 2.1.14 - 2026-11-11

### Features

- Require vpndetection 5.12.0: a lookup without a key answers more ([`c948841`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/c9488414f73c819d9f392eeceb7e0973041bfad4))

## 2.1.13 - 2026-11-07

### Features

- Require vpndetection 5.11.0: downloads take the build a webhook names ([`c11b4e6`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/c11b4e6b87cb90ba4b9df4e25d0a321c66e1578f))

## 2.1.12 - 2026-11-07

### Fixes

- Require vpndetection 5.10.4, which refuses a bad client concurrency as bad_request ([`77c9f42`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/77c9f42704300dd16bd3c8f0e6190e320a3a3ded))

## 2.1.11 - 2026-11-04

### Fixes

- Require vpndetection 5.10.3, which sends no poll at the deadline ([`d38abea`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/d38abea32799c9d5385b233abea7da154ee773c3))

## 2.1.10 - 2026-10-26

### Fixes

- Require vpndetection 5.10.2, which reads dates as RFC 3339 alone ([`d549f45`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/d549f455bbc20adb2a211c6c1f3510ec68e7116d))

## 2.1.9 - 2026-10-23

### Fixes

- Require vpndetection 5.10.1, which types every answer member ([`26c6392`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/26c6392b441a97bce01bc9248700101b6c480a12))

## 2.1.8 - 2026-10-20

### Features

- Require vpndetection 5.10.0: lookup results carry location and asn ([`324ebc7`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/324ebc76519f6945ac649262d9746a4332912e63))

### Fixes

- Forward an answer carrying a flag emoji or a currency sign ([`e757fb3`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/e757fb3a6c9d2d152a8ab792401f6e01f7085301))

## 2.1.7 - 2026-10-20

### Fixes

- Require vpndetection 5.9.0: oauth.register, and OAuth answers that are not JSON ([`0f389c8`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/0f389c854b8e64b5f64382da96080c11b9d8a024))

## 2.1.6 - 2026-10-20

### Fixes

- Require vpndetection 5.8.1: a batch entry is read by the answer's own keys ([`de3b773`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/de3b77381cd34fec0cb245089c1c1dafd756f51e))

## 2.1.5 - 2026-10-19

### Fixes

- Require vpndetection 5.8.0: num_ports and num_proxies in the pubproxy detail ([`8faa252`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/8faa2526ad75da83f2276c484922e8bdc2c1d3f8))

## 2.1.4 - 2026-10-18

### Fixes

- Require vpndetection 5.7.0: isPubproxy and the pubproxy detail ([`dca6ccd`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/dca6ccd2d9326972485b0c163136d0dac042e826))

## 2.1.3 - 2026-10-17

### Features

- Require vpndetection 5.6.0: OauthMetadata carries registration_endpoint ([`3bbbb47`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/3bbbb472a75ddfd64b64427bb1eb5bfea2ecc14c))

## 2.1.2 - 2026-10-16

### Fixes

- Require vpndetection 5.5.3: the spec re-pinned to 2026.10.15 ([`0695fae`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/0695fae2775da2dd1f590da4c12e9ac98d96b1d6))

## 2.1.1 - 2026-10-12

### Fixes

- Require vpndetection 5.5.2: an unreadable answer is retried, a blank key sends none ([`7f9b8e0`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/7f9b8e0fc29cf21faf68a7bd74f4633c01fb23f1))

## 2.1.0 - 2026-10-10

### Features

- Require vpndetection 5.5.1: the proxy builds on Next 15's Edge runtime ([`ea522cc`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/ea522cc4c5801afcf631e386e1d49ceffcb86a16))

## 2.0.9 - 2026-10-05

### Features

- Require vpndetection 5.4.0: the authorization code sign-in ([`60dccd9`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/60dccd904df1f4839ac67e31e90ad0c1bf3d6000))

## 2.0.8 - 2026-10-04

### Fixes

- Require vpndetection 5.3.4, re-pinned to spec 2026.10.03 ([`b88491e`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/b88491e6ab513378122da929dfc5096f7f5d512e))

## 2.0.7 - 2026-09-29

### Fixes

- Require vpndetection 5.3.3: 26 more reserved ranges are answered locally ([`d648986`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/d648986cc9f7e16ea4f6bffd0881679dfd00c5a2))

## 2.0.6 - 2026-09-28

### Fixes

- Require vpndetection 5.3.2: IPv4-mapped visitors are looked up, not waved through ([`5186994`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/51869945e61f621fb78b7903d4eb35067440b3f6))

## 2.0.5 - 2026-09-27

### Fixes

- Require vpndetection 5.3.1: no doubled slash, impossible timeouts refused, poll cut ([`1df0db2`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/1df0db27030a955cab7a15ee76946d4fa523d9a6))

## 2.0.4 - 2026-09-27

### Features

- Require vpndetection 5.3.0: OauthMetadata carries client_id_metadata_document_supported ([`2140f89`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/2140f891c1247681d888cbcba9fb4e93314e00e9))

## 2.0.3 - 2026-09-25

### Fixes

- Raise the base floor to vpndetection 5.2.2 ([`2778ab4`](https://github.com/vpndetection-io/sdk-nodejs-nextjs/commit/2778ab4e6deb70dd292d80328638f05bc12dedf5))
