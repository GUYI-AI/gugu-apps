Reincarnation sorts the problems in a code repository by category, so people can read them and decide.

The problem cards are written to a data file in the chat’s folder by a resident code quality agent. Each round it runs tools on the main branch (dead code, dependency cycles), then reads the code by each category’s description. Every problem is checked down to `file:line`. If it cannot be checked, no card is made.

In the App:
- On the left are the categories, each with its number of open cards.
- In the middle are the category’s cards: title, location, and who added it or is working on it.
- On the right is the card you chose: location, quotes, what is tangled together, the root cause, knock-on effects and evidence level. Code blocks, tables and mermaid diagrams look the way they do elsewhere in Gugu.
- Choose “Fix” or “Won’t fix”. Your decision is saved on the card with your name and the time, and the agent acts on it in its next round.
- A card shows who added it and who is working on it. Click the @ beside a person to mention them in the message box.
- The gear beside a category opens its settings: a description written for the agent (what the problem is, where to look, what does not count). It is a Markdown file in the chat’s folder, so people and the agent edit the same one, and changes apply from the next round. You can also add, rename, reorder and hide categories.
