# Screenshot source

The three gameplay screenshots in the 0.1.5 listing show Arcade 0.1.4, captured on December 16, 2026 (UTC). Each pair shows the same live match in the same group. A script operated the controls for two example players, 阿青 and 小林, using clicks and keystrokes.

In all three images, the left side shows the App’s webview in the Gugu desktop client on macOS, captured through the DevTools protocol. The right side shows the entire screen of the Gugu Android app running on an Android 14 emulator with a Pixel 6 profile, captured with `adb screencap`. No physical phone was used.

The two captures for each image were requested together. Each pair was scaled proportionally and laid out at 1600×900 with a caption, a plain window frame and a phone outline. The content of both screens was left intact.

- `1-gomoku.png` shows the same 38 stones and last move on both screens.
- `2-snake.png` shows the same three apples and scores on both screens. Each player sees their own snake one square ahead of where the other player sees it.
- `3-bomber.png` shows the same players, walls, bombs and flames on both screens.

`0-promo.jpg` (since 0.1.3) is the market cover: an illustration, not a capture. The picture (cut-paper hands of many colours around one wooden board, holding stones, a tank, a bomb and a snake) was made with an image-generation tool from a written brief, scaled from 1672 × 941 to 1600 × 900, and the name 联机小游戏 was set on it in Noto Sans SC Bold. It is a JPEG because a painted 1600 × 900 image does not fit 1 MiB as PNG.

`icon.png` (since 0.1.3, 256 × 256) is a clay joystick, made the same way as the cover, then scaled to 256 px and reduced in colours to fit 32 KiB. It is square and full-bleed; the client rounds the corners.
