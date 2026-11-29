---
name: github-pr
description: Send a GitHub pull request to a chat as a PR card (checks, reviews, changes and a merge button for the people in it). Use when someone asks to post, share or send a PR, or the PRs waiting on someone, to a chat.
---

# GitHub PR cards

One card per PR:

```
widget_send { chat_id, app: "github-pr", view: "pr", text, data: { repo: "owner/repo", number: 123, title } }
```

- `repo` is `owner/repo` and `number` the PR's number: from a link `https://github.com/owner/repo/pull/123`, or
  `owner/repo#123`. The card reads nothing else from a link, so never send `data: { url }`.
- `title` is the PR's title, shown where GitHub cannot be read (a phone). `text` is one plain line for previews, such
  as `owner/repo #123 — title`.
- Each person's card reads GitHub with their own saved GitHub credential; you need none. You cannot merge or review
  from the card: only a person's click does.
- For several PRs, send one card each. Add a short message only if it says something the card does not.
