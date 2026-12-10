# App market promotional artwork

Each HTML file is a reusable 1600 × 900 (16:9) canvas: App icon and name, one concise benefit, and an existing real screenshot. The dark brand canvas stays fixed in both client themes. Text uses Noto Sans CJK SC with PingFang SC as the macOS fallback.

Open a template in a headless Chromium browser with a 1600 × 900 viewport. Wait for `document.fonts.ready`, decode every image, and wait two animation frames; capture only `.promo` at device scale 1. Save to the App's `store/screenshots/0-promo.png` (file-name order puts it first: the market's featured artwork); verify 1600 × 900 and at most 1 MiB. Keep the same browser and fonts for a batch. The initial exports used Chromium 155. The Paper Club native-image refresh uses Electron 44.0.0 / Chromium 152.0.7977.54 on macOS 26.5.1, with the existing PingFang SC font fallback. Other exports retain their recorded renderer.

To add an App, copy a template and replace the icon, name, benefit, screenshot path and brand color variables. Keep the product screenshot real. Do not redraw controls, invent features or stretch the screenshot. Keep every original screenshot beside it in `store/screenshots/`. A new package version and normal index PR are required.

## Screenshot sources

All product images below already existed in the corresponding App before this artwork change, except Radar and Context, whose screenshots were retaken in the client for 0.2.1 in an example account to show the 0.2 interface, Paper Club, whose screenshots were retaken for 0.3.9 to show the reworked reader, Calendar, whose screenshots were retaken in the client for 0.5.5 to show the time axis, Forum, whose screenshots were retaken in the client for 0.2.0 in example accounts to show the new layout, and Teamboard, whose screenshots were retaken in the clients for 2.0.0 to show the one-list redesign (see each App's `store/SOURCE.md`). Only their placement inside the promotional frame is new.

| Template | Product screenshot, relative to package root | SHA-256 |
| --- | --- | --- |
| `context.html` | `store/screenshots/1.jpg` | `59ae3c46fd132ec75b1cfd0973282286cf5286b1e7b902388079d824dd9dc287` |
| `browser-use.html` | `store/screenshots/1.jpg` | `b20cc7ea678d121fd35558f0874b7675365f3663792425f0f47dd6e2a67b9f90` |
| `computer-use.html` | `store/screenshots/settings.jpg` | `1c5711fdb83f78a416d689f28cb6a5626150bb74d09968c9646797a72e3a1c2b` |
| `data-lens.html` | `scripts/promo/data-lens-chat.png` (repo path; not in the package) | `343eb71cd434f512205ee39ad90b8198c525bd2190675b527c53e4f3437e5598` |
| `kanban.html` | `store/screenshots/1.png` | `00faa27df1298b3fcdf160dda21f43d56b4125f311f0ea411dd8a40698e5d113` |
| `office.html` | `store/screenshots/1.jpg` | `0df5e78865659d4b16d90a5dba9cd40abca227a51b21bc702b64b2dff4368465` |
| `omnisearch.html` | none since 0.4.2: a diagram, see below | |
| `paper-club.html` | `store/screenshots/1.jpg` | `e26afb7562ff42903bce04b1bd37cb5d45b525b0301cdd6c5693c6698f300f2c` |
| `radar.html` | `store/screenshots/1.jpg` | `d4f58bc74dabf211407cabdd9436cc35503a36bc06d7de33a1ce22dc5bd69d49` |
| `turtle-soup.html` | `store/screenshots/1.jpg` | `ac5df95fc41ff375b0516b61e9bc1b34a248e9bd335152f015c1f4cca503f0cc` |
| `type-and-memory.html` | `store/screenshots/1.png` | `0569e7c42fadffa0fdd048bd9d384de31de7576ccfb6c9519d2b90a46479f459` |
| `prompts.html` | `scripts/promo/prompts-chat.png` (repo path; not in the package) | `255d6baa11904a4170e25b6466e8fdc949e876ecdc326d9b9710bbee1a343b51` |

## Teamboard and Data Lens native-image refresh

The Teamboard 1.4.1 and Data Lens 0.1.3 artwork uses actual desktop captures of the preceding App versions, installed through the normal market UI. The final board and chart use native device-scale-2 pixels; the cover canvas stays at scale 1. Electron 44.0.0 / Chromium 152.0.7977.54 on macOS 26.5.1 rendered the covers with PingFang SC, the existing font fallback. See each App's `store/SOURCE.md` for the crop sizes and the retained earlier gallery images. The layouts, icons, colours and wording remain fixed; the new Data Lens template reuses the shared frame and constrains the product image to its native size or smaller.

## Data Lens in a group chat (0.1.4)

The Data Lens cover now shows the App where it is used: a person asks an agent about a CSV in a group, and the agent answers
with a chart card. `data-lens-chat.png` is an exact crop of a native desktop capture (device scale 2) of that conversation;
it sits beside the template because it is cover material, not a gallery image. It was taken in a narrow (800 px) window so
the question and the card sit close together and stay legible in the frame. The template now caps the image at the frame's
530 px height: an image narrower than 16:10 is centred instead of being stretched to full width and clipped at the bottom. The cover was rendered with Chromium 147 on Linux, with Noto Sans
CJK SC (the template's first font) supplied through a private fontconfig. See `sources/data-lens/app/store/SOURCE.md`.

## Data Lens 0.2.0

`data-lens-chat.png` is retaken for 0.2.0: an exact crop of a native desktop capture (device scale 2) of a person asking an
agent about four stores' monthly revenue, and the agent's line card in the new hues. The template is unchanged. The cover
was rendered with Chromium 147 (Playwright headless shell) on macOS, with the PingFang SC fallback. See
`sources/data-lens/app/store/SOURCE.md`.

## Omnisearch renamed 进阶搜索 (0.4.1)

Only the Chinese name in `omnisearch.html` changed. The cover was re-rendered with Chromium 147 (Playwright headless shell) on
Linux, with Noto Sans CJK SC supplied through a private fontconfig. Rendering the previous template the same way reproduced
the previous cover, so nothing but the name moved. The product screenshot is unchanged.

## Prompts (0.1.1)

The first cover for Prompts (提示词管理). `prompts-chat.png` is an exact crop of a desktop capture taken for 0.1.1: a person
asks an agent to save a prompt and list the Library's prompts, then to delete one. It sits beside the template because it
is cover material; the full capture is `store/screenshots/4.png`. The cover was rendered with Chromium 147 (Playwright
headless shell) on Linux with Noto Sans CJK SC. The icon gets rounded corners in the template, as the client draws it. See
`sources/prompts/app/store/SOURCE.md`.

## Omnisearch connection diagram (0.4.2)

`omnisearch.html` no longer frames a product screenshot. The cover is a diagram of what the App does: an agent reaches
eight search services through it, and the person picks the service for each task. Everything on it comes from the
package: the App icon (`icon.png`) and the eight service logos (`logos/`), drawn at their own proportions on white
chips. No interface is drawn, so nothing on the cover can be mistaken for a screenshot; the three real screenshots stay
in `store/screenshots/` unchanged. The canvas keeps a fixed dark green in both client themes. This template lists
PingFang SC first and was rendered with headless Microsoft Edge on macOS at 1600 × 900, device scale 1.

## Calendar and Forum covers are illustrations (Calendar 0.8.4, Forum 0.6.1)

`day-calendar.html` and `forum.html` are removed. These two covers no longer frame a product screenshot: each is its own illustration with the App name set on it, saved as `store/screenshots/0-promo.jpg` (JPEG, because a painted 1600 × 900 image does not fit 1 MiB as PNG). How each was made is in the App's `store/SOURCE.md`. The real screenshots stay beside them in `store/screenshots/`.
