gugu is open source. With this App installed, when your agent runs into a problem in gugu itself, it helps you turn it into a proper contribution:

- **Report a bug**: when gugu errs, contradicts its own docs, or what you complain about really is gugu's fault, the agent searches GitHub for an existing report, strips keys, paths and other people's words from the logs, and drafts a post in Discussions (Q&A) for you to read.
- **Fix it**: when the cause is located in the source and the fix is small, the agent writes a pull request.
- **Make it an App**: when you want something gugu lacks and it does not need gugu itself changed, the agent offers to build it as an App you can publish.

**Nothing is sent without your yes.** The agent only drafts; it submits after you have read it and agreed. Without a GitHub account, you get a prefilled link to open and submit yourself.

## The panel

- **Get started**: not sure where to begin? Ask your agent. Or report a problem or build an App, handed to your agent in one click.
- **My work**: merged pull requests whose body carries your Gugu ID (`GuguAccount: <id>` on its own line; public and optional), waiting for a score or scored.
- **Leaderboard**: every contributor, by points.

Only merged pull requests count. How scores are given: see Scoring below. The panel reads only public GitHub data, and gugu tells it your Gugu ID, so there is nothing to type in.

## Scoring

Maintainers score by hand; this is a guide, not a formula. Only merged pull requests count.

- **0**: reviewed, no points. Formatting or spelling only, a duplicate of an existing fix, or a change fully reverted after merging.
- **1**: a small, real improvement. A fix to docs or wording that said the wrong thing, a one- or two-line bug fix, a missing test added.
- **2**: a bug users hit, fixed with a test that fails before the fix and passes after; or a small feature, or the first version of an App.
- **3**: a wide-reaching or hard-to-reproduce problem fixed (a crash, data loss, one platform only), with reproduction steps and a test; or a complete App people already use.
- **4**: a substantial feature or structural improvement across several modules, with thorough tests and a clear write-up; or a fix for a long-standing problem nobody had solved.
- **5**: reserved for rare changes: a clear gain in security, stability or performance, or a whole new kind of capability.

Several pull requests for one piece of work are scored as one: the score goes on one of them, the rest get 0. Higher scores go to clear reproduction and verification, small changes, and fixing the cause rather than adding a fallback; lower scores to changes that need heavy rework by maintainers before they can merge. A report in Discussions earns no points itself; the fix it leads to does.

## Limits

- Needs gugu 0.3.2 or later.
- Anonymous GitHub search allows 10 requests a minute. The panel reads at most every 10 minutes, and its refresh button waits a minute after use.
- Counts public repositories under GUYI-AI only; GitHub returns at most 1000 results.
