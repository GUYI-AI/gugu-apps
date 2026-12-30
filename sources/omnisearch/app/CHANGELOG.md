# Changelog

## 0.4.4

After saving settings, Omnisearch now tells you if it could not confirm they took effect.

设置保存后，如果没能确认已生效，页面会明确提示，方便你稍后再检查。

## 0.4.3

- New icon.

## 0.4.2

Store page only; the App is unchanged. A new cover shows what the App does: an agent reaches the eight services through
it, each task's service chosen by the person. The description now opens by saying the services and keys are the
person's own; the second paragraph, which repeated that, is gone.

## 0.4.1

The Chinese name is now 进阶搜索 (was 全能搜索), so people can tell it is an optional App rather than gugu's built-in search; the English name stays Omnisearch. English messages that named the App in Chinese now say Omnisearch.

Agents read it as optional: the instructions say to use their own search first and that these tools exist only once the person sets a key, and the no-key message says the agent's own search is unaffected.

## 0.4.0

App interface 25: nothing else changes.

## 0.3.0

App model v2 (App interface 24): `description` gives way to `subtitle` and `contributes.instructions`; the market page reads `store/` (about, screenshots, whats-new); README.md and this file are for the repository only.

## 0.2.12

- Declare desktop support for the human interface (App API 12).

## 0.2.11

- Add promotional artwork as the first market image; preserve the existing screenshots.

## 0.2.10

Report the localized settings title to the host tab when the page opens or its language changes.

## 0.2.9

市场上名字下面加一句副标题，产品页加三张真实使用截图；App 协议版本改为 8（只发给支持副标题的咕咕）。

## 0.2.8

agent 读网页时不用再选读取方式，直接读到正文；只有读整个网站（crawl）或列出网站的网址（map）时才指定方式。传了别的方式会直接提示正确用法，不再落到容易超时的 AI 抽取。

## 0.2.7

未配置任何搜索服务的 API key 时，向咕咕说明原因：agent 在工具目录里会看到「未配置搜索服务的 API key，请在全能搜索的设置页填写」，不再只是看不到工具。

## 0.2.6

这是它在市场上的第一版：从市场装上的，可以卸载，有新版时在 App 页更新。

- 给 agent 的搜索工具：网页搜索、读网页、查编程库文档、带出处的回答、搜 GitHub。
- 在 App 里给每一项选一家服务、填上那家的 API 密钥就能用；密钥只存在这台电脑上，没填密钥的那几项 agent 看不到。
- 代码现在在公开的 gugu-apps 仓库里(sources/omnisearch);图标换成了更小的文件，样子不变。
