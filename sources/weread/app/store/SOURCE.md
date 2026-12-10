# Screenshot source

`1-home.png`, `2-search.png` and `3-recommend.png` show WeRead 0.2.2 installed from the market and running in the Gugu
desktop client on Linux (interface language Chinese, device scale 2), captured on December 10, 2026. Each image is a
capture of the client's screen cropped to the tab that holds the App; the interface was not redrawn.

The reader shown is an example, not a real WeRead account: the App's program was pointed (`gateway_url` in its
`settings.json`) at a copy of `test/fake-gateway.mjs`. The books, progress, highlights, thoughts, ratings and reader
counts are that fixture's. The cover pictures are plain title cards drawn for these screenshots and served by the same
stand-in gateway; they are not the books' real covers. `3-recommend.png` uses the fixture's new-reader key (an empty
shelf), the other two its regular key.

`0-promo.jpg` (since 0.2.4) is the market cover: an illustration, not a capture. The picture (a coloured-pencil drawing of an open book with a vine of speech bubbles growing from it) was made with an image-generation tool from a written brief, scaled from 1672 × 941 to 1600 × 900, and the name 微信读书 was set on it in Noto Serif SC Black. It is a JPEG because a painted 1600 × 900 image does not fit 1 MiB as PNG.

`icon.png` (since 0.2.4, 256 × 256) is a drawing of an open book with one line highlighted in yellow, made the same way as the cover, then scaled to 256 px and reduced in colours to fit 32 KiB. It is square and full-bleed; the client rounds the corners.
