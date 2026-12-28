# 微信 (wechat)

Talk to your agent from WeChat (ClawBot). Everything runs on the computer the agent is on: the background page long-polls
WeChat, hands each message to the chosen agent, reads what it says and sends it back. No server of ours in between.

- `lib/bridge.js` — the bridge: receive, deliver, what goes back, login. Takes `gugu` and the WeChat client, so tests run it.
- `lib/ilink.js` — the WeChat wire, ported from Tencent/openclaw-weixin (MIT, `LICENSE.openclaw-weixin`).
- `lib/qr.js` — the `qrcode` package 1.5.4 bundled for the browser (MIT, `LICENSE.qrcode`):
  `esbuild --bundle --format=esm --platform=browser --minify` over `import QRCode from 'qrcode'; export default QRCode`.
- `app.js`, `main.html` — the page. A phone only says where to manage it.

Which answers go back: the last words of each of the agent's turns after a message from WeChat, until the person goes on in gugu or two
hours pass. With the switch on, turns after two quiet hours go too.

The login (a bot token) is a file in the App's data folder on this computer, for this account only.

Tests: `npm test` in `sources/wechat/`.
