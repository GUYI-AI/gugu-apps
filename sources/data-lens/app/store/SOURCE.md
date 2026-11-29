# Screenshot source

Every image is from the Gugu desktop client (light theme, Chinese UI) on November 29, 2026: Data Lens 0.2.0 installed
from this source, the host built from Gugu `dev` at `37c095ab8`, captured natively at device scale 2 on macOS. Nothing
was redrawn.

The scene is a real conversation in a three-member group, 「门店经营周会」: two people and an agent. One person posts a CSV of
monthly revenue for four stores and asks the agent, "看看今年四家店的营收走势，哪家涨得最快？画张图给大家看看". The agent
(Codex, model Gugu GPT-6 Luna) read the Data Lens skill, queried the file and answered with a line card and a summary;
the other person then explains the dip in one store's line.

- `1-chat.png` — the question, the card, the agent's summary and the other person's reply (window crop, scaled to 75 %).
- `2-open.png` — the card opened with 展开: Data Lens beside the chat with the same file, set to the same lines (scaled
  to 60 %). The series keep their hues between the card and the explore view.
- `0-promo.png` — the market cover, `scripts/promo/data-lens.html` around an exact crop of the question and the card.

The CSV is synthetic, generated for this capture; no real stores, customers or sales appear in it. The people's names in
the chat are test accounts' display names.
