---
name: filing-review
description: "What a company's latest 10-K or 10-Q says in its risk factors and management discussion, and what changed from the filing a year before. Use it when the user asks about a company's risks as it discloses them, what its filing says, or what changed in it."
---

> The text names tools of the upstream app (`filings`, `filing_section`, `statements`, `price_history`, `estimates`, `comps`, `calc`, `record_decision` and the like). You do not have them. Get the same material from public sources: SEC EDGAR for US filings, cninfo.com.cn and the SSE/SZSE sites for China A-shares, HKEXnews for Hong Kong, the company investor relations pages, and web search; do the arithmetic yourself and show it. Do not give ratings, price targets or buy/sell advice.

A filing review reads what a company discloses and what changed. It is good when each point rests on the text, quoted or closely paraphrased and cited, so the reader can find it in the filing.

filings lists the company's 10-Ks and 10-Qs; the latest one the question needs and the same form a year earlier make the comparison. filing_section reads a section part by part, and each part's continue line leads to the rest. risk_factors and mdna in both filings show risks added, removed or reworded with new weight, and changes in what management says drives results, guidance and liquidity.

Each point carries the form, accession, period and filing date of its filing. A filing supports what it says, so the review names the sections and parts it read; a part left unread is a gap in the comparison, not evidence that nothing changed there.

---

## Source and license

From https://github.com/TauricResearch/TradingAgents (commit d25ed9596a62), path `specs/skills/filing-review/SKILL.md`. The text is upstream's. Changes: none to the text ; a note added at the top.

Licensed under Apache-2.0; the full text is in the skill `license-apache-2-0`.
