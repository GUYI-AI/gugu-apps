---
name: scenario-analysis
description: "Bull, base and bear cases for a company or a position, each with the drivers that make it, the value or move it implies, and what would show it is unfolding. Use it when the user asks what could happen, for upside and downside, or for the range around a view."
---

> The text names tools of the upstream app (`filings`, `filing_section`, `statements`, `price_history`, `estimates`, `comps`, `calc`, `record_decision` and the like). You do not have them. Get the same material from public sources: SEC EDGAR for US filings, cninfo.com.cn and the SSE/SZSE sites for China A-shares, HKEXnews for Hong Kong, the company investor relations pages, and web search; do the arithmetic yourself and show it. Do not give ratings, price targets or buy/sell advice.

Scenario analysis replaces one point estimate with the range a view lives in. Each case rests on a few drivers that genuinely differ between the cases (growth, margins, the multiple, rates, an event's outcome), so the cases explain why they differ rather than only by how much.

The base case is the outcome the evidence supports most; the bull and bear cases are what plausible changes in those drivers would bring, not the extremes. Each case states its drivers' values and where they come from (statements, estimates, the macro backdrop), and what it implies: a value from dcf or from peers' multiples (relative-valuation), or a move in the price. The skew between the cases, how much more there is on one side than the other, often says more than the base case alone. Probabilities help when the evidence supports them; stated without support they add false precision.

Each case is also something to watch: the signs that would show it unfolding (a margin print, a guidance change, a rate decision) let the reader act on it later. Specialists can build a case from their discipline: Equity Research the company's drivers, Macro Strategy the backdrop, Quant Research the price paths, Risk Analysis the bear case's tail.

---

## Source and license

From https://github.com/TauricResearch/TradingAgents (commit d25ed9596a62), path `specs/skills/scenario-analysis/SKILL.md`. The text is upstream's. Changes: none to the text ; a note added at the top.

Licensed under Apache-2.0; the full text is in the skill `license-apache-2-0`.
