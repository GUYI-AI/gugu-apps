# 微信 (wechat)

Talk to your agent from WeChat (ClawBot). The App runs on the computer it is installed on: the background page long-polls
WeChat, hands each message to the chosen agent, reads what it says and sends it back. The agent may be on any of the
person's computers; gugu carries the message there and the conversation back. No server of ours in between.

- `lib/bridge.js` — the bridge: receive, deliver, what goes back, login. Takes `gugu` and the WeChat client, so tests run it.
- `lib/ilink.js` — the WeChat wire, ported from Tencent/openclaw-weixin (MIT, `LICENSE.openclaw-weixin`).
- `lib/qr.js` — the `qrcode` package 1.5.4 bundled for the browser (MIT, `LICENSE.qrcode`):
  `esbuild --bundle --format=esm --platform=browser --minify` over `import QRCode from 'qrcode'; export default QRCode`.
- `app.js`, `main.html` — the page. A phone only says where to manage it.

Which answers go back: the last words of each turn that answers a message from WeChat, and of the turns the agent wakes to by
itself right after one (a command it left running), until the person goes on in gugu or two hours pass. Turns started by another
agent, a group or a schedule stay on the computer unless the switch is on.

The login (a bot token) is a file in the App's data folder on this computer, for this account only.

Tests: `npm test` in `sources/wechat/`.
