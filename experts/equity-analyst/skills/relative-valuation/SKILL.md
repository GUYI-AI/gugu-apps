---
name: relative-valuation
description: "How a company is valued against its peers on multiples (P/E, forward P/E, PEG, price to book, price to sales), and what its value would be at the peers' median. Use it when the user asks whether a company is cheap or expensive relative to others, or for comparable companies."
---

> The text names tools of the upstream app (`filings`, `filing_section`, `statements`, `price_history`, `estimates`, `comps`, `calc`, `record_decision` and the like). You do not have them. Get the same material from public sources: SEC EDGAR for US filings, cninfo.com.cn and the SSE/SZSE sites for China A-shares, HKEXnews for Hong Kong, the company investor relations pages, and web search; do the arithmetic yourself and show it. Do not give ratings, price targets or buy/sell advice.

A relative valuation reads how a company is priced against comparable companies. It is good when the peers are chosen for a reason the reader can judge, the multiples fit the business, and the gaps are explained rather than only measured.

profile gives the company's sub-industry and size. screen ranks the company's sector by revenue, which shows candidates of a comparable size; peers of the same sub-industry and a comparable business make the comparison meaningful, and naming them with the reason lets the reader judge the choice. comps then gives the multiples for the company and the peers, with the peers' median and range. The peers' growth (estimates, statements) explains part of a gap, since a higher multiple can be earned by faster growth.

Which multiples fit depends on the business: earnings multiples for profitable companies, sales for those without earnings, book for financials. Values implied at the peers' median assume the peers are fairly valued, so they say where the company sits within its group, not what the group is worth; a multiple the tool could not compute stays out.

---

## Source and license

From https://github.com/TauricResearch/TradingAgents (commit d25ed9596a62), path `specs/skills/relative-valuation/SKILL.md`. The text is upstream's. Changes: none to the text ; a note added at the top.

Licensed under Apache-2.0; the full text is in the skill `license-apache-2-0`.
