# gugu-apps —— 咕咕 App 市场的索引仓

## Market artwork

Use `artwork/covers/<app-id>.jpg` for an optional promotional cover (up to 1 MiB). The ID must
exist in the index. Review it as public, app-specific display material. Sync publishes the
content-addressed image before the index and advertises the cover on the app. The original install
ZIP, version metadata, release signature and product screenshots stay untouched. Removing the file
omits the cover on the next sync.

An App's icon has one source, its package: the catalog and the installed App both draw it. To change
an icon, release a new version.

### Screenshot galleries

`artwork/gallery.json` maps app IDs to ordered lists of one to eight entries. Sync publishes
each list as `app.gallery` in the catalog, independently of the home page cover. Copy each
`src` exactly from `screenshots` in the published `meta/<id>/<version>.json`. Review the image
before writing a title. Each screenshot takes one of three forms.

- `{ "src": "…", "zh": "查看一周日程", "en": "See your week at a glance" }` adds both titles.
- `{ "src": "…" }` shows an image that already has a title.
- `{ "src": "…", "hide": true }` hides a poster or unsuitable image from the detail page.

Use a full `media/<id>/<sha256>.<ext>` key with a lowercase PNG or JPEG extension. Titles must
be nonempty, single-line strings of at most 80 characters each, without surrounding whitespace.
Keys must be unique within a gallery. Keep at least one screenshot visible for every
non-yanked version that has screenshots. The whole file is
limited to 64 KiB. Sync checks that each key belongs to that app's published screenshots and
checks the served gallery, including its order and titles, after publishing.

Clients match the selected release's screenshots by exact key, show the matching entries
in gallery order and append unmentioned screenshots in their original order. The first
screenshot has no special meaning. Removing an app's entry restores the original gallery
on the next sync.

## Publish a local App

Start with the editable directory returned by `app_create` or the directory you gave to `app_install`. Open the installed App, exercise its main action with real input, and check the result with `app_check`. For an App made in a Gugu session, reopen its Files tab or use the source path from the creation or install receipt. Publish only your App's directory.

1. **Prepare the public directory.** Keep `manifest.json` and its runtime files together. Declare `platforms`, an `apiVersion` your implementation supports, and the oldest tested Gugu version in `engines.gugu`. The market validates with the [pinned client](.github/gugu-app-contract.json). A development client can generate a newer API than the market accepts. If registration reports a mismatch, check which APIs the App uses and reinstall and test the compatible version. An App that depends on newer features needs a compatible market pin.
2. **Prepare the product page.** Set `subtitle` and `defaultLocale` in the manifest. Put the description in `store/about.md`, with `store/about.<tag>.md` for each additional language in `localized`. Put one to eight real PNG or JPEG screenshots in `store/screenshots/`, in display order by filename, at most 1 MiB each. Crop out account details and desktop notifications. Write this version's changes in `store/whats-new.md`. If the manifest names an icon, use a PNG up to 512 × 512 and 32 KiB. Keep `store/` beside the manifest. The sync job publishes these materials separately from the install ZIP.
3. **Publish the source.** Create a public GitHub repository under your own account. Review the files being committed, including the screenshots. Push the App and its store materials to the default branch. Record the full commit SHA and the path to the directory containing the manifest. For an update, increment `version`, update the release notes, test the new source and push a new commit.
4. **Register from a fork.** Fork [GUYI-AI/gugu-apps](https://github.com/GUYI-AI/gugu-apps/fork) on GitHub. Clone your fork, fetch the current upstream main branch, and create a submission branch there. Use Node.js 24.x, the version used by registry CI, to run the following commands in the fork checkout. Replace the example source coordinates and version before running them.

```sh
git remote add upstream https://github.com/GUYI-AI/gugu-apps.git  # once per checkout
git fetch upstream main
git switch -c list/my-app-1.0.0 upstream/main
npm ci
node scripts/add-version.mjs YOUR-ACCOUNT/YOUR-APP FULL_SOURCE_COMMIT app
node scripts/verify.mjs --base upstream/main
git add apps/my-app.json
git commit -m "List My App 1.0.0"
git push -u origin HEAD
```

Use `.` as the last argument to `add-version.mjs` if the manifest is at the source repository root. The command fetches the **source repository** at the named commit and calculates the package hash and byte count. In the clone, check that `origin` points to your fork and `upstream` points to GUYI-AI/gugu-apps. Review the generated diff and open a PR from your fork branch to **GUYI-AI/gugu-apps → main**. Include the source link, requested permissions and what you tested.

A fork workflow may wait for a maintainer to approve its first run. A maintainer reviews and merges the PR after verification. The merge starts the mirror sync. After it succeeds, find the ID and version in the [download catalog](https://download.gugu.nextmind.space/market/index.json), then search for the App in Gugu's market, install it and repeat the action you tested locally.

An App marked `"firstRun": true` is installed for every new user on first start, without asking. Neither the client nor verify checks its source, so review a PR that adds the flag with that in mind.

For an external App, keep its own repository in every version row. For a source App maintained under this index's `sources/`, merge the source PR first, then register its merged commit in a second PR. Existing official source entries use `shuxueshuxue/gugu-apps` for compatibility with older clients. Use a different fork name if your GitHub namespace already has a transferred repository redirect at that name.

## Reviewed compiled releases (pending host integration)

A private product may publish a compiled release directory in this public repository at
`releases/<app-id>/<version>/`. This is a distribution copy, not access to the private source repository.
It contains compiled `app/`, the original deterministic `app.zip`, and `release.json` / `release.sig` sidecars.
Listing materials stay in `app/store/` and remain outside the install ZIP. Optional compiled product artifacts
are outside `app.zip`, declared in the same signed inventory. Hosted service source/secrets never belong here.

Register the directory with `node scripts/add-release.mjs <app-id> <version> <public-distribution-commit> <key-id>`.
As with source-based Apps, the distribution commit must already be in the public repository's default-branch
history. The registration command validates before writing; no release entry is added by the tooling change.
The version keeps the existing `repo`, `path`, `commit`, `sha256`, `bytes`, `yanked` fields and adds
`release: { keyId }`. `repo` is `GUYI-AI/gugu-apps`; `path` is the compiled directory above; the ZIP hash still
means the exact bytes installed by the client. Old source entries and package bytes are unchanged.

The public contract is `scripts/release-contract.mjs`. Verification rejects unknown schemas, untrusted/revoked or
wrong-scope keys, self-review declarations, missing notices, changed/unsigned files, TS/TSX/JSX, source maps
(including inline maps), key files, symlinks, incompatible manifest metadata and ZIP bytes different from the
compiled directory. Existing pinned client listing/platform checks still apply. No private checkout or App code
execution occurs. The signature authenticates the release maintainer's build/review declaration; it does not let
community CI independently rebuild private source or establish legal ownership.

Trust is configured only in `.github/release-keys.json`, initially empty. A non-author-reviewed maintainer change
must scope an Ed25519 public key by `id`, `appId`, `sourceRepo`, `publicKey` and optional `revoked`. A key from a
package is never trusted. Do not add a real listing until host trust/compatibility consumption and distribution
terms are approved. No production private key is placed in this repository or workflow.
An omitted `revoked` field or literal boolean `false` is active; boolean `true` and every non-boolean value are
invalid for authorization. String or numeric lookalikes never restore trust.

Sync writes the original ZIP plus all declared runtime artifacts, raw signed manifest and signature before meta
and index. Proof URLs use immutable `market/releases/<id>/<version>-<app-zip-sha>/` paths, and artifact paths in
the signed manifest resolve relative to that proof directory. Existing bundle URLs remain compatible. This does
not introduce a second download service. Installations use ordinary market
source, never `preinstalled`, preserving normal permissions and user choices.

Withdraw by adding `yanked`; never mutate or reuse an existing version. Withdrawal is not remote disable or an
automatic downgrade. Rollback explicitly selects a previously verified compatible product version, preserving
current data and the existing per-App auto-update rules. Every change to release tooling and trust requires
non-author review. Companion specifications and producer live in GUYI-AI/gugu-dev and GUYI-AI/gugu-assistant.

市场的**唯一真相**。每个 App 一个 `apps/<id>.json`;合并到 `main` 后,CI 把它同步到下载站
`https://download.gugu.nextmind.space/market/`,咕咕客户端只读那里(`market/index.json`)。

## 一个 App 的记录

```json
{
  "id": "choukatai",
  "unlisted": false,
  "deprecated": null,
  "versions": [
    {
      "version": "0.1.0",
      "repo": "shuxueshuxue/promo-skills",
      "path": "apps/choukatai",
      "commit": "<完整 40 位>",
      "sha256": "<包的 sha256>",
      "bytes": 48213,
      "yanked": null
    }
  ]
}
```

- **上架一版**:`npm ci && node scripts/add-version.mjs <owner/repo> <commit> <目录,仓根写 .>`,
  它照那个提交取源码、打包、算 sha256 与字节数,把这一行追加进 json。提 PR。
  新版本清单必填 `platforms: ["desktop"]`、`["phone"]` 或两者，且 `apiVersion` 在钉住的客户端接受的范围内。
  平台声明指人用界面；手机的 agent 功能不运行，但不因此拦 App。手机给不了的人用能力与 phone 声明冲突则拒绝。
  规则和逐能力分类来自 `.github/gugu-app-contract.json` 钉住的客户端原文；取不到就报错，不维护第二份能力表。
  add-version 和 verify 的新增版本共用该规则；已发布的历史包和 meta 不改写。
  提交前用 `node scripts/verify.mjs --base origin/main` 核对新增版本（CI 同样指定 base）；不带 base 只重打历史归档。
- **撤回一版**:那一行写 `"yanked": { "reason": "…" }`。只能加,不能收回;版本号不复用。
- **停维**:`"deprecated": { "note": "…", "replacedBy": "<id>" | null }`。
- **下架**:`"unlisted": true`,目录里就没有它了(文件留在下载站,已装的人收不到更新)。
- **官方精选**:`"featured": true`(可不写),市场页顶上那一排大卡:客户端先按近期安装量取,不够三张时用标了它的、按目录次序补齐;几张就横着翻几张。
- **首启默认**:`"firstRun": true`(可不写),新用户第一次启动咕咕时,在后台静默装上的那一组 —— 不问人,和预装时一样。
  标了它的 App 会不经询问装到每个新用户的电脑上:审 PR 时,给一个 App 加 `firstRun` 要按这个分量审(客户端和 verify 都不再另外检查来源)。
  名单就写在这里,客户端代码里不点名;已经有 App 的老用户不受影响,装过、卸了的也不会再装回来。
- 已经上线的版本行,除了加 `yanked`,一个字段都不许改、不许删。
- json 里不写能从源码推出来的东西(manifest、`store/` 的产品页内容、图标),CI 从源码取。

**测试用的 App 测完一律 `unlisted`**:`main` 上 listed 的只能是准备给用户看的 App。

## Submit an expert (`experts/`)

An expert is a reusable system prompt people pick for their agent. One folder is one expert; its name is the expert's id
(lower-case letters, digits and hyphens). What is in this folder is what people install.

```
experts/<id>/
  expert.json            what a person picks it by
  EXPERT.md              the system prompt, up to 20,000 characters
  avatar.webp            one picture, square, up to 64 KiB (.png and .jpg work too)
  whats-new.md           what this version changes; required from the second version on
  skills/<name>/         optional: Agent Skills (https://agentskills.io/specification)
    SKILL.md             know-how it needs now and then, with name and description in the front matter, up to 64 KiB
    source.json          optional: {"repo": "owner/name", "commit": "<40 hex>", "path": "folder/in/it"}
    LICENSE              the license of text copied into SKILL.md
```

Scripts, references and assets are not copied here: they stay in a public repository, and `source.json` pins the
folder that holds them, at a commit of the repository's default branch. The market records where they are and a
fingerprint of their contents; the desktop app fetches that folder (and the repository's `LICENSE`) with git and checks
it, up to 20,000 files and 64 MiB. A computer without git, or that cannot reach GitHub, gets `SKILL.md` with a note that
the files are missing. Scripts run on the computer of whoever uses the expert, with that agent's permissions: a
maintainer reads every upstream commit a pull request pins.

```

```json
{
  "version": "1.0.0",
  "author": "The name people see",
  "category": "content",
  "defaultLocale": "en-US",
  "name": "Copy Editor",
  "profession": "Writing",
  "description": "One line: what it is good at",
  "tags": ["three", "short", "tags"],
  "quickPrompts": ["Three things", "a person would", "ask it first"],
  "summary": "One or two sentences on what a person gets from it.",
  "localized": { "zh-CN": { "name": "…", "profession": "…", "description": "…", "tags": [], "quickPrompts": [], "summary": "…" } }
}
```

- `category`: `product_design`, `engineering`, `data_ai`, `marketing_growth`, `content`, `sales`, `operations_hr`,
  `finance`, `legal_compliance`, `education`, `game_dev` or `consulting`. `localized` is optional; a language in it has all six texts.
- Check it with `npm ci && node scripts/verify.mjs --base origin/main`, then open a pull request. A maintainer reads the
  whole text: it becomes the instructions of other people's agents.
- Texts are plain and all visible: no invisible characters, no `@` straight before `/`, `\`, `~`, `.` or a drive letter, no
  `@` at all in `quickPrompts`, and in a skill a space between `!` and code. Save the picture without metadata (EXIF, comments).
- Leave out other `@name` mentions of files too: write the name without the `@`.
- Everything in the folder is public and a published version stays readable. Leave out private names, addresses and keys,
  and use only text and pictures you may publish.
- **Update**: change the folder, raise `version`, say what is new in `whats-new.md`. People who installed it see an update
  and take it when they choose to.
- **Take it off the market**: delete the folder. People who installed it keep their copy.
- `"featured": true` puts it in the row at the top of the market; maintainers set it, and changing it alone needs no new version.

## 本仓自己的 App(`sources/`)

- 工具类 App 可以没有业务 HTML（App API 5）。`computer-use` 是本仓的工具类 App（`browser-use` 0.6.0 起并入它，已停维、下架）：agent 通过咕咕的 `js` 工具用它操作这台电脑上的软件，它也带着咕咕独立浏览器内核的安装程序（`program/lib/install-browser.mjs`）。它有一个每个任务一份的「电脑」页签（`perSession`），显示 agent 正在操作的窗口与每一步；设置页办系统授权。

- `sources/` 下每个目录都必须是能上架的 App(manifest、`store/` 等齐全,照钉住的客户端规矩判):`npm test` 的 market.test 逐个检查,只放一个 README 的目录也会让它红。
- 一个目录就是整个 App 的(如 `day-calendar`):`path` 写 `sources/<id>`。
- 带打包脚本、带测试的(`office`、`omnisearch`):`sources/<id>/` 是这个 App 的工程，市场打的包只是其中的 `app/`
  (`path` 写 `sources/<id>/app`)。测试、打包脚本、它们的 `package.json` 都在 `app/` 外面，不进用户装的包。
  - `sources/<id>/package.json` 写了 `scripts.test`,CI 就在那个目录里 `npm ci && npm test`(`node scripts/app-tests.mjs [<id>…]`,本地同样能跑)。
  - devDependencies 里有 `playwright` 的(有真浏览器用例),先装 Chromium。
  - 咕咕办公打包进去的库(`app/skills/office/vendor/`)由 `vendor/build.mjs` 照钉住的 lockfile 打出来,它的 `npm test` 先跑
    `node vendor/build.mjs --check`:重打一遍，逐字节和仓里的比。
  - 进阶搜索的 `app/server/server.mjs` 由 `server-build/build.mjs` 从上游打出来(要 git、pnpm、网络，手动跑)。

## CI

- `verify`(PR):先跑 `npm test` 和每个自带测试的 App 的测试(见上一节);再照每个新版本的 `repo@commit` 把 `path` 重新打包,sha256 与字节数逐字节对上;
  `manifest.json` 的 id / 版本对上、写了 `engines.gugu`;上架要的东西照**钉住的咕咕客户端提交**里的规矩判(`.github/gugu-app-contract.json`
  钉的那一版 `app-listing.ts`、`app-platforms.ts`,本仓不抄一份):`subtitle`、`defaultLocale`、源码顶层 `store/`(`about.md` 与每种
  `localized` 语言的 `about.<语言>.md`、`screenshots/` 1–8 张、`whats-new.md`)、图标。`store/` 不进包;README.md、CHANGELOG.md 只给仓库看。
  钉的是**最新已发布的 Beta 客户端**的源码提交(不是正式版):新接口的 App 可以先上架给 Beta 用户。正式版用户不受影响 ——
  市场只追加、旧版本一直在,客户端按自己的 `apiVersion` 和咕咕版本挑能装的最新一版(客户端 `market.ts` 的 `pickForHost`),
  撤回版本、下架 App 都照常可以;只是要知道:撤掉的若是正式版能装的最后一版,而更新的版本要新咕咕,正式版用户就装不上了
  (界面说「需要更新咕咕」)。
  源码仓要是公开仓,或者本仓自己;提交必须在源码仓默认分支的历史里(GitHub 按 sha 也给 fork 里的提交,不核就会把 fork 的代码记成「代码在 owner/repo」)。
- `sync`(合并到 `main`,environment `mirror`):写 `market/bundles|meta|media/…`,每个文件只写一次
  (同名同字节跳过,不同字节报红),meta 带上这一版的 `about`(各语言)、截图地址和 `releaseNotes`(= `store/whats-new.md`);已发布的版本从不重判、meta 不改写。最后覆盖 `market/index.json`。只写 `market/` 下面,由 `scripts/sync.mjs` 的 `putObject` 硬守。

打包器(`scripts/lib.mjs` 的 `packDir`)是市场字节的唯一来源:文件按路径排序、时间戳固定、不要目录条目、拒绝符号链接,
`jszip` 锁在 `package-lock.json`。改它等于改所有已发布版本的 sha256 —— 别改。

`npm test` 跑本地格:打包可重复、sha 错一位就红、改旧版本就红、只写 `market/`、不覆盖、重跑零写入。

## 公开与权限

本仓 2026-10-08 起公开。owner 定的：先不开 `main` 的分支保护，眼下能推 `main` 的只有 owner 一个人。

「只写 `market/`、不覆盖」目前只靠 `scripts/sync.mjs` 守（下载站那把钥匙能写整个发布桶）。加协作者、让别人也能推 `main` 之前，先做两件事：
1. 打开 `main` 的分支保护，合并只能由 owner 批；
2. 把钥匙换成只能对 `market/*` Put、不能 Delete 的 RAM 子账号钥匙。

fork 来的 PR 只跑 `verify`，拿不到 secrets；只有 `main` 能用 `mirror` 环境。

Pull requests here can also be reviewed and merged from a chat with the GitHub PR App.
