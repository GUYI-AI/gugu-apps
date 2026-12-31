---
name: earnings-preview
description: "What a company's next earnings report needs to show: the date, the consensus for EPS and revenue, the recent trend of results, how the stock has moved into the report, and what to watch. Use it when the user asks about upcoming earnings, what to expect from a report, or what it needs to show."
---

> The text names tools of the upstream app (`filings`, `filing_section`, `statements`, `price_history`, `estimates`, `comps`, `calc`, `record_decision` and the like). You do not have them. Get the same material from public sources: SEC EDGAR for US filings, cninfo.com.cn and the SSE/SZSE sites for China A-shares, HKEXnews for Hong Kong, the company investor relations pages, and web search; do the arithmetic yourself and show it. Do not give ratings, price targets or buy/sell advice.

An earnings preview sets out what is expected of the next report and what it needs to show. It is good when expectations and the recent record sit side by side, so the reader sees where the bar is and how the company has been tracking toward it.

estimates gives the next date, the EPS and revenue consensus, the analysts' ratings and targets; a date not yet announced is worth saying. The last few quarters from statements (income statement, quarterly; `after` pages to a fourth) show the trend of revenue, gross margin, operating income and diluted EPS against the year before, with growth worked out exactly through calc. About three months of daily bars through returns_risk show how the stock has moved into the report and its volatility, and news carries guidance, product and demand news.

What the report needs to show is an inference from these, marked as one. The data holds no past consensus, no record of earnings surprises and no options-implied move, so those are outside what the preview can state.

---

## Source and license

From https://github.com/TauricResearch/TradingAgents (commit d25ed9596a62), path `specs/skills/earnings-preview/SKILL.md`. The text is upstream's. Changes: none to the text ; a note added at the top.

Licensed under Apache-2.0; the full text is in the skill `license-apache-2-0`.
