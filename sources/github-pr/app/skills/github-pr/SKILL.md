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

# PR stamp

When you open a pull request on GitHub (`gh pr create`, the API, anything that writes its body), call
`github-pr__pr_stamp` and put the line it returns first in the body, then a blank line, then the body:

```
<img src="…" width="20"> **Your name**

What the PR does…
```

- Use the line exactly as returned: it is your face and name as gugu shows them. Never write it yourself or reuse one
  from another PR.
- When it answers that the stamp is off (the person turned it off in this App's settings), write the body without it.
- A repository's own rules come first: where they forbid signatures or AI attribution in PR bodies, leave it out.
