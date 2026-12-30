# 微信 (wechat)

Talk to your agents from WeChat (ClawBot). No server of ours in between. Picking an agent on another computer puts the App there
(`gugu.installOn`), and opening the page again brings that computer up to this version. Agents on further computers
can write to you once the App is installed there too, in the same version.

The computer where WeChat was scanned is the front: it keeps the login, its background page long-polls WeChat and hands
each message to the chosen agent (on any of the person's computers), saying to answer with the `send` tool. What an agent
only prints does not reach WeChat.

`send` (`wechat__send`) works on every computer with the App. On the front it sends. Elsewhere the program asks the
person's online computers which one WeChat is connected on (`listAgents` with `report`, then `callProgram`), reads the
files there as the agent may, uploads them straight to WeChat's CDN with an upload address from the front, and has the
front send. The same content from the same agent is not sent twice within ten minutes.

- `lib/bridge.js` — the background page: receive, deliver, notices about waiting, login.
- `tools.js`, `lib/send.js` — the tool agents call, and finding the front.
- `lib/front.js` — what the front does for its own `send` and for the other computers.
- `lib/ilink.js`, `lib/media.js` — the WeChat wire, ported from Tencent/openclaw-weixin (MIT, `LICENSE.openclaw-weixin`).
- `lib/qr.js` — the `qrcode` package 1.5.4 bundled for the browser (MIT, `LICENSE.qrcode`):
  `esbuild --bundle --format=esm --platform=browser --minify` over `import QRCode from 'qrcode'; export default QRCode`.
- `app.js`, `main.html` — the page. A phone only says where to manage it.

The login (a bot token) is a file in the App's data folder on the front, for this account only; it never leaves it.

Tests: `npm test` in `sources/wechat/`.
