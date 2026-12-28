# 輪廻転生 (code-reincarnation)

A chat App for a code-quality loop: problem cards by category, a decision per card, and per-category instructions
(the loop agent's "skill") kept as Markdown files in the chat's folder.

- Data: the chat file `輪廻転生.code-reincarnation.json`, written by the loop agent. Maps keyed by id:
  `categories` (`name`, `order`, `skill: { folder, name }`, `hidden`), `cards`, `people`.
- Closed cards may be kept in a second chat file, named by `archive: { folder, name }` in the data file (same
  `cards` shape). The page reads it when 已超度 is first opened, so the data file holds only the open cards.
- A card's text is Markdown in `sections: [{ label, md }]`, drawn with `gugu.markdown()`.
- Decisions (做 / 不做) are recorded on the card under the person's id with the time; the page never changes a status.
- A category's description is the Markdown file named by its `skill` (`代码问题/skills/<name>.md` to start with), edited in place
  (`gugu.bind.codemirror`).
