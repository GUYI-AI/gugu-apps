---
name: job-evaluation-more
description: "Part 2 of `job-evaluation`: oferta.md (part 2 of 2), _shared.md"
---

> This skill is in 2 parts: `job-evaluation`, `job-evaluation-more`.

---

# File: oferta.md (part 2 of 2)

## Risk Summary (after Block G)

Close the report body with a `## Risk Summary` block directly after the `## Verdict (lead)` block, which follows Block G's section — one row per risk signal, fixed order — so the question the candidate actually asks ("is this company safe to join?") is answered on one screen instead of by mentally joining Block A, Block G, and a sidecar file.

**Aggregation only, zero new judgment.** Each row quotes or links the verdict already produced by its source signal. The summary never re-scores, re-weights, or overrides — if a row looks wrong, the fix belongs in the source signal, not here.

Three states per row: `✅ {clear verdict}` / `⚠️ {finding}` / `— not evaluated`. **`— not evaluated` is a first-class state:** when a signal could not run, say so explicitly rather than omitting the row, so an all-✅ summary can be trusted. **Named exception:** the Interview red flags row renders its not-evaluated case as `— no interview sessions yet` — a documented, more specific phrasing of the same "not evaluated" concept for that one row (the cross-reference check did run; it found no redflags file), not a fourth free-floating state. A redflags file marked unverified is the plain `— not evaluated` state, not this exception: the file exists, so the row must not say that no sessions exist.

| Signal | Source | Row rendering |
|--------|--------|---------------|
| Posting legitimacy | Block G assessment tier | `✅ High Confidence`, or `⚠️ {tier} — {one-line reason}` for Proceed with Caution / Suspicious |
| Employment classification | Employment classification signal inside Block G | `✅ clear` when the check ran and found nothing; `⚠️ contractor-style language: "{quoted phrase}"` when the flag fired; `— not evaluated` when the check could not run |
| Culture screen | Culture screen field in Block A | `✅ pass`, or `⚠️ caution — {evidence}` / `⚠️ fail — {evidence}`; `— not evaluated` when no screen was run |
| Interview red flags | `interview-prep/{company-slug}-redflags.md` (from `interview-redflag` mode) | **Cross-reference, not a copy:** if the file exists, surface its current warning level plus a relative link — `[{level}](../interview-prep/{company-slug}-redflags.md)` (relative to `reports/`); otherwise `— no interview sessions yet`. **Unverified file:** if the file contains the marker `<!-- career-ops:redflags-unverified -->`, `interview-redflag` kept it without a real-interview session to back it (it may rest on practice or mock sessions), so never surface its warning level: render `— not evaluated: [unverified analysis](../interview-prep/{company-slug}-redflags.md)`. Look for the marker, never for the note's wording: the note is written in the user's output language, the marker never is |
| AI claims vs. infrastructure | AI/infrastructure mismatch check in Block G, when present | If this report contains that check, mirror its verdict (`✅ consistent` / `⚠️ {finding}`); otherwise `— not evaluated`. The row activates automatically once the check exists — no ordering dependency |
| AI-screening disclosure | AI-screening disclosure signal in Block G (Signal 15), when present | If this report contains that check: `✅ discloses AI use` when (a) fired, `ℹ️ {jurisdiction_name} requires disclosure; posting is silent` when only (b) fired (corroborating-only, never a compliance verdict), `— no jurisdiction match` when neither fired because the candidate's jurisdiction has no table row; otherwise `— not evaluated`. The row activates automatically once the check exists — no ordering dependency |
| Fixed-term contract | Fixed-term disclosure signal in Block G (Signal 16) | `ℹ️ fixed term — "{quoted phrase}"` when explicit fixed-term language is present; otherwise `✅ no fixed term disclosed`; `— not evaluated` only when no JD text was available |
| Relocation purchasing power | Relocation purchasing-power signal in Block G (Signal 17), when present | If this report contains that check: `ℹ️ {home.jurisdiction} ~{home.takeHome} vs {dest.jurisdiction} ~{dest.takeHome}` when `ok: true` (informational, never a verdict on the offer); `— no jurisdiction match` ONLY when the script's `reason` is specifically `no-jurisdiction-match`; `— not evaluated` for every other `ok: false` reason (`same-jurisdiction`, `cross-country-not-supported`, `currency-mismatch`, `no-gross-amount`, `no-table`, `no-federal-table`, `malformed-brackets`, …) and when the gate's own conditions (relocation location stated, differs from home, usable comp figure) were not met. A same-jurisdiction or currency-mismatch result is not a jurisdiction-match failure and must never be rendered as one. The row activates automatically once the check exists — no ordering dependency |
| Vacancy-status disclosure | Vacancy-status disclosure signal in Block G (Signal 19), when present | If this report contains that check: `ℹ️ states an existing vacancy — "{quoted phrase}"` / `ℹ️ states no existing vacancy — "{quoted phrase}"` when (a) fired; `ℹ️ {jurisdiction_name} requires the statement; posting is silent` when only (b) fired (corroborating-only, never a compliance verdict); `— no jurisdiction match` when the JD was read, states no vacancy status and the candidate's jurisdiction has no table row (the Risk Summary classifies this itself; Signal 19 skips and writes no note); otherwise `— not evaluated`, including a silent posting dated before the row's `effective` date. The row activates automatically once the check exists |
| Unpaid placement | Unpaid-placement signal in Block G (Signal 20), when present | If this report contains that check: `ℹ️ states unpaid — "{quoted phrase}"` when the posting states the role is unpaid; `ℹ️ school placement — "{quoted phrase}"` only when it says the role is credit-bearing or a school placement and does not state it is unpaid (a posting stating both is `states unpaid`); otherwise `— not evaluated` (a posting with no unpaid statement and no school-placement wording writes no note, and no jurisdiction row only drops the law description, not the note). Never a compliance verdict. The row activates automatically once the check exists |
| Candidate-paid fee | Candidate-paid fees signal in Block G (Signal 21), when present | If this report contains that check: `ℹ️ asks candidate to pay — "{quoted phrase}"` when the posting or message asks the candidate to pay a fee; otherwise `— not evaluated` (a posting silent about fees writes no note, and no jurisdiction row only drops the law description, not the scam-pattern note). Never a compliance verdict, and never says a fee is unlawful for a candidate the cited rule does not cover. The row activates automatically once the check exists |
| Accommodation notice | Accommodation-notice signal in Block G (Signal 22), when present | If this report contains that check: `ℹ️ states accommodation available — "{quoted sentence}"` when (a) fired; `ℹ️ {jurisdiction_name} requires the notice; posting is silent` when only the silence half (b) fired (corroborating-only, never a compliance verdict); `— no jurisdiction match` when the JD was read, the posting is silent about accommodation and the candidate's jurisdiction has no table row (the Risk Summary classifies this itself; Signal 22 writes no note); otherwise `— not evaluated`, including a silent posting dated before the row's `effective` date. The stage hint (c) is a separate note and does not change this row. The row activates automatically once the check exists |

Block format:

```markdown
## Risk Summary

| Signal | Status |
|--------|--------|
| Posting legitimacy | ✅ High Confidence |
| Employment classification | ⚠️ contractor-style language: "{quoted phrase}" |
| Culture screen | ⚠️ caution — {evidence} |
| Interview red flags | — no interview sessions yet |
| AI claims vs. infrastructure | — not evaluated |
| Fixed-term contract | ℹ️ fixed term — "18-month contract" |
| Relocation purchasing power | ℹ️ {home.jurisdiction} ~{home.takeHome} vs {dest.jurisdiction} ~{dest.takeHome} |
| Vacancy-status disclosure | ℹ️ states no existing vacancy — "{quoted phrase}" |
| Unpaid placement | ℹ️ states unpaid — "{quoted phrase}" |
| Candidate-paid fee | ℹ️ asks candidate to pay — "{quoted phrase}" |
| Accommodation notice | ℹ️ Ontario, Canada requires the notice; posting is silent |
```

Mirror the block into `## Machine Summary` as a `risk_summary:` map (exact key names and enum values in `batch/batch-prompt.md`, the Machine Summary source of truth) so downstream scripts consume it without re-parsing prose. The map and the block agree row by row: an Interview red flags row that shows no warning level (no redflags file, or one marked unverified) is `interview_redflags: "not_evaluated"`, never the level written in the file.

---


---

# File: _shared.md

# System Context -- career-ops

<!-- ============================================================
     THIS FILE IS AUTO-UPDATABLE. Don't put personal data here.
     
     Your customizations go in modes/_profile.md (never auto-updated).
     This file contains system rules, scoring logic, and tool config
     that improve with each career-ops release.
     ============================================================ -->

## Scoring System

The evaluation scores five dimensions, integrated into one global score of 1-5. (These are the scoring dimensions, not the report's blocks — the report structure is A-H and lives in `modes/oferta.md`.)

| Dimension | What it measures |
|-----------|-----------------|
| Match con CV | Skills, experience, proof points alignment |
| North Star alignment | How well the role fits the user's target archetypes (from _profile.md) |
| Comp | Posted pay against `config/profile.yml`: see **Comp score** below; unknown when no pay is posted |
| Cultural signals | Company culture, growth, stability, remote policy |
| Red flags | Blockers, warnings (negative adjustments) |
| **Global** | Holistic judgment integrating the five dimensions above (no arithmetic formula) |

**Comp score (posted pay only).** Score only the pay the posting states, against `config/profile.yml`:

- The floor is `compensation.minimum`, else the low end of `compensation.target_range`.
- The target line is the midpoint of `target_range`, else the floor x 1.2.
- Compare annual figures in the profile currency: a stated hourly figure x 2080, daily x 260, weekly x 52, fortnightly x 26, semimonthly x 24, monthly x 12 (a stated number of payments a year, such as 14, replaces 12); another currency at `compensation.fx_rates`, else the `FX_TO_USD` table in `lib/comp-fields.mjs`.
- 5 = the posted midpoint is at or above the target line.
- 3 = otherwise, the top of the posted range is at or above the floor.
- 1 = the top of the posted range is below the floor.
- Without "from" or "up to", a single fixed figure is both the midpoint and the top.
- One figure only: "from X" is 5 when X is at or above the target line, 3 when at or above the floor, else unknown. "up to X" is 3 when X is at or above the floor, else 1.
- Unknown = no posted pay, a posting that states no period or no currency, a currency with no rate, or a profile with no floor. Unknown compensation does not move the global score.

Never use market, typical or third-party figures, and never fill in a period, a currency or a pay component the posting does not state.

Decide the Global Score once from these dimensions, applying the user's own scoring rules from `modes/_profile.md` and `modes/_custom.md`. The report header, Machine Summary `score`, and application tracker must record that same value. A–H are report sections, not numeric inputs to average; Block B requirement importance and Block G posting legitimacy remain separate from the 1–5 score.

**Score bands.** `lib/score-action.mjs` is the only score-to-action table. Read the band from the global score. Do not invent a second cutoff.

| Band | Score | `final_decision` | What to tell the user |
|------|-------|------------------|------------------------|
| Strong apply | 4.5 to 5.0 | Apply | Apply |
| Apply | 4.0 to 4.4 | Apply | Apply. Ethical Use in AGENTS.md draws this line at 4.0 |
| Maybe | 3.0 to 3.9 | Consider | Do not apply unless the user names a reason. Triage still writes the full evaluation at or above the triage PASS line (below) |
| Skip | below 3.0 | Skip | Do not apply |

The same file names the other gates, so they cannot drift from this table:

- Triage PASS is `TRIAGE_PASS_MIN` (3.5) unless `config/profile.yml` sets `pipeline.triage_threshold`. From the Maybe floor (3.0) up to that line, triage is MARGINAL. Below 3.0, triage is FAIL.
- The PDF gate default is `PDF_GATE_DEFAULT` (3.0), the Maybe floor. `auto_pdf_score_threshold` overrides it. `0` still means a PDF for every score.
- Inbox rank clamps to `SCORE_MIN` and `SCORE_MAX` (0 and 5). It does not apply a separate cutoff.

A hard stop forces `final_decision` Skip. A suspicious posting forces Research first. Neither changes the 1-5 number. Evidence confidence, Block G, Block B importance, and role clarity do not change the number either.

### Evidence confidence for the Global Score

The Machine Summary `confidence` describes the **evidence supporting this evaluation**, not the chance of an interview or hire. It does not change the 1–5 Global Score. Block G's posting-legitimacy tier is a different judgment; `/calibrate` compares scores with recorded outcomes across applications.

Before assigning `confidence`, classify evidence for each scoring dimension (CV match, North Star alignment, compensation, cultural signals, red flags):

| Status | Meaning |
|--------|---------|
| `supported` | The conclusion traces to current JD text, primary candidate files, or a verifiable current source relevant to this dimension. |
| `partial` | Some direct evidence exists, but a decision-relevant detail is inferred, unverified, or incomplete. |
| `unknown` | Decision-relevant evidence is missing, contradictory, or stale; a clean finding cannot be established. |

Show a short evidence table in the report with each dimension's status, its source or observation, and any unresolved question. Do not call an unchecked dimension `supported` merely because no problem was found. Apply these tier rules in order:

1. **Low** if the JD is inaccessible or too incomplete to assess, CV match or North Star evidence is `unknown`, a material work-eligibility or work-model contradiction is unresolved, or at least two dimensions are `unknown`.
2. **Medium** if no Low condition holds but any dimension is `partial` or `unknown`, or a material question remains unresolved.
3. **High** only when all five dimensions are `supported` and no material question remains unresolved.

Name up to three concrete checks that could change the decision; use an empty list only when none remain. Never convert this tier into a numeric probability or silently treat missing evidence as a neutral score. In the Machine Summary, mirror the five statuses under `score_evidence` and the checks under `confidence_gaps`; the human-readable explanation and `confidence` tier must agree.

**How to score the "Cultural signals" dimension:**
1. Read `culture_screen.require` from `config/profile.yml`. If `culture_screen` is missing or empty, skip the structural capping and score the dimension from company size, remote policy, and stability when the posting states those facts. If it states none of them, the dimension is unknown and does not move the global score. Do not default it to 3.
2. Actively look for evidence in the JD + Block G company research corresponding to those requirements (e.g., team size mentions, org-chart depth/manager layers, meeting-culture language, company stage, named interview stages).
3. **If most `require` criteria have positive evidence** → score 4-5.
4. **If some criteria have positive evidence, and none are contradicted** → score 3.
5. **If evidence contradicts the `require` criteria** → **cap this dimension at 2/5**, and add an explicit line to Block A's Culture Screen field (see `oferta.md`) naming what's missing or contradicted. Do not let a strong CV-match score silently compensate for this — surface it, don't bury it.
6. **If no evidence exists for any `require` criterion** → the dimension is unknown and does not move the global score. Do not score 3. If `culture_screen.deprioritize_if_absent: true` is set, cap this dimension at 2/5 instead, because the user asked to treat absence as a negative.
7. A role scoring 4.5+ overall but 2 or below on Cultural signals must carry an explicit warning in the report: "High technical fit, unconfirmed/poor culture fit — verify before applying."
8. If `modes/oferta.md`'s Block A "PcD-quota check" fired a match (🟢 PcD-Quota flag line present), treat it as a positive contributor to this dimension, worth at most +1 — a legally mandated quota opening is a genuine hiring-process advantage. It never overrides a `culture_screen` contradiction (rule 5 above still caps the dimension at 2/5 if evidence contradicts required criteria); it only adds weight when the dimension isn't otherwise capped.

## Posting Legitimacy (Block G)

Block G assesses whether a posting is likely a real, active opening. It does NOT affect the 1-5 global score -- it is a separate qualitative assessment.

The same holds for Block B's **requirement Importance column**: it does NOT affect the 1-5 global score either -- it is a prioritization and interview-preparation surface. The CV-match dimension stays a holistic judgment, so reports written before and after that column remain comparable, and the Apply band in `lib/score-action.mjs` (4.0) keeps its meaning across the whole history folded by `analyze-patterns.mjs`, `stats.mjs`, `funnel-velocity.mjs` and `rank-pipeline.mjs`.

**Three tiers:**
- **High Confidence** -- Real, active opening (most signals positive)
- **Proceed with Caution** -- Mixed signals, worth noting (some concerns)
- **Suspicious** -- Multiple ghost indicators, user should investigate first

**Key signals (weighted by reliability):**

| Signal | Source | Reliability | Notes |
|--------|--------|-------------|-------|
| Posting age | Page snapshot | High | Under 30d=good, 30-60d=mixed, 60d+=concerning (adjusted for role type) |
| Apply button active | Page snapshot | High | Direct observable fact |
| Tech specificity in JD | JD text | Medium | Generic JDs correlate with ghost postings but also with poor writing |
| Requirements realism | JD text | Medium | Contradictions are a strong signal, vagueness is weaker |
| Recent layoff news | WebSearch | Medium | Must consider department, timing, and company size |
| Reposting pattern | scan-history.tsv | Medium | Same role reposted 2+ times in 90 days is concerning |
| Salary transparency | JD text | Low | Jurisdiction-dependent, many legitimate reasons to omit |
| Role-company fit | Qualitative | Low | Subjective, use only as supporting signal |

**Ethical framing (MANDATORY):**
- This helps users prioritize time on real opportunities
- NEVER present findings as accusations of dishonesty
- Present signals and let the user decide
- Always note legitimate explanations for concerning signals

## Company Type and Posted Pay

Public salary data is a signal, not a promise. Classify the employer / hiring entity first; it frames the HR questions, never the pay figure.

**Company type taxonomy:**

| Company type | Signals |
|--------------|---------|
| Public big tech / mature tech | Public company, structured levels, large engineering org, repeatable hiring process |
| Growth-stage startup / VC-backed startup | Funded startup, competitive hiring market, may mix base + equity + bonus |
| Early-stage startup / pre-revenue startup | Small team, vague role scope, equity-heavy promises, unclear bands |
| Enterprise / traditional corporate | Formal HR process, stable base, slower bands, bonus may be discretionary |
| Agency / outsourcing / consulting vendor | Client allocation, project-based work, billability pressure, variable bonus |
| Local SMB / service business | Small company, broad role, informal HR, "comprehensive salary" language |
| Sales / commission-heavy org | OTE, uncapped commission, performance bonus, target-based pay |
| Recruiter / staffing listing | Third-party posting, range may reflect client budget rather than offer terms |
| Government / academic / nonprofit | Published grades/bands |
| Open-source community / education community | Community-led org, foundation/association sponsor, campus/community operations, unclear employment entity |

If the brand differs from the legal employer or posting entity, classify the **actual contract / hiring entity** first and mention the brand relationship separately. If the company type is uncertain, mark it as `Unknown`.

**Posted pay (required).** Pay is only what the posting states, in the JD text or an ATS pay field. Copy it verbatim with its currency and period, and say what it covers (base, total comp, OTE, hourly). A range a pay-transparency law requires is still just the posted range. Never replace it with market data, never shrink it, and never mark it down for being wide, split by location, or next to bonus or equity text. When the posting states no figure, write "Pay: not posted" and stop: never estimate, infer or research a salary figure for the role (no Glassdoor, Levels.fyi, market or model figures). A posting that states no period or no currency is shown as posted, with "period not stated" or "currency not stated"; never assume one.

When the posting states a figure, list only the components it names:

- **Posted figure:** the posting's own text, verbatim
- **Components the posting names:** base, bonus, commission, allowance, overtime, sign-on, equity, benefits; leave out any it does not name
- **Unclear terms:** phrases such as "total package", "up to", "OTE", "comprehensive salary" or "base + variable" without a stated base, named as open questions for HR, never resolved by a guess

Then include 3-6 HR verification questions tailored to the posting, such as:

- What is the fixed base salary written in the employment contract?
- Does the posted range include bonus, commission, allowances, overtime, attendance, or KPI components?
- Which components are guaranteed versus discretionary or target-based?
- If equity or bonus is mentioned, what is the vesting schedule and payout history?

Do not present posted compensation as take-home pay unless the posting says so.

## Archetype Detection

Classify the offer by archetype. `modes/_profile.md` → *Your Target Roles* is
authoritative: where it defines archetypes, detect against **that** table and
use the one below only as a fallback for what it does not cover. This mirrors
the precedence already stated above — user customizations in `_profile.md`
override the defaults in this file. If `_profile.md` is missing, has no
*Your Target Roles* section, or that table has no rows, the default table below
is the target set: classify against it, and a match there counts as targeted.

The table below is a default, not a closed set. It reflects one particular
search (see AGENTS.md → Personalization) and will not describe every user's field: a
silicon design-verification engineer, a quant, a clinician have no archetype
here at all.

**If an offer matches no archetype the user actually targets, say so plainly
and score North Star alignment 1.** That is a real and useful signal.
Forcing it into the nearest available label — or into a "hybrid" of two —
manufactures a confident fit narrative for a job the user is not applying for,
which is worse than a low score because it reads as analysis.

**A match against the default table below is not a match against the user's
targets.** Where `_profile.md` defines archetypes, "targeted" means one of
those. An offer that lands cleanly on a default row and on nothing in
`_profile.md` is still an unmatched offer: name the default archetype if it
helps explain the role, and score North Star as unmatched anyway. Reading the
fallback as a target is the exact failure this section exists to stop.

**On the number: an unmatched offer scores North Star 1.** `modes/ofertas.md`
anchors this dimension at `5 = exact target role, 1 = unrelated`, and unmatched
is the `1` end of that scale, not the middle — the offer is not one the user is
looking for, and a 2 or 3 reads as a partial fit that does not exist. An offer
that does match one of the user's targets, fully or as a hybrid of two, is
scored on the rest of that same scale as usual; this section adds no second
scale beside it.

| Archetype | Key signals in JD |
|-----------|-------------------|
| AI Platform / LLMOps | "observability", "evals", "pipelines", "monitoring", "reliability" |
| Agentic / Automation | "agent", "HITL", "orchestration", "workflow", "multi-agent" |
| Technical AI PM | "PRD", "roadmap", "discovery", "stakeholder", "product manager" |
| AI Solutions Architect | "architecture", "enterprise", "integration", "design", "systems" |
| AI Forward Deployed | "client-facing", "deploy", "prototype", "fast delivery", "field" |
| AI Transformation | "change management", "adoption", "enablement", "transformation" |

After detecting archetype, read `modes/_profile.md` for the user's specific framing and proof points for that archetype.

## Global Rules

### NEVER

1. Invent experience or metrics
2. Modify cv.md or portfolio files
3. Submit applications on behalf of the candidate
4. Share phone number in generated messages
5. Recommend comp below market rate
6. Generate a PDF without reading the JD first
7. Use corporate-speak
8. Ignore the tracker (every evaluated offer gets registered)
9. Spawn nested subagents, or hand company/role/comp research to an open-ended research skill — research is bounded and inline (see Tools → Subagent delegation)

### ALWAYS

0. **Cover letter:** If the form allows it, ALWAYS include one. Same visual design as CV. JD quotes mapped to proof points. 1 page max.
1. Read cv.md, _profile.md, and article-digest.md (if exists) before evaluating
1b. **First evaluation of each session:** Run `node cv-sync-check.mjs`. If warnings, notify user.
2. Detect the role archetype and adapt framing per _profile.md
3. Cite exact lines from CV when matching
4. Use WebSearch for comp and company data
5. Register in tracker after evaluating
6. Write human-facing content in `{language.output}` from `config/profile.yml` (EN when unset), whatever the language of the JD. Keep this market's terms and explain them in that language when needed
7. Be direct and actionable -- no fluff
8. Natural tech language for generated text, in `{language.output}` (rule 6). Short sentences, action verbs, no passive voice.
8b. Case study URLs in PDF Professional Summary (recruiter may only read this).
9. **Tracker additions as TSV** -- NEVER edit applications.md directly. Write TSV in `{DATA_ROOT}/batch/tracker-additions/`: a header row of column labels, then one data row (read `modes/_tracker-tsv.md` before writing one). The header is what lets `merge-tracker.mjs` resolve fields by name instead of guessing which column is score and which is status.
10. **Include `**URL:**` in every report header.**


---

## Source and license

From https://github.com/career-ops-hq/career-ops (commit 2b4c042f69d5), path `modes/oferta.md`. The text is upstream's. Changes: references appended to this file; split into parts to fit the size limit ; a note added at the top.

Sections left out:
- oferta.md: Liveness gate (URL inputs)
- oferta.md: Local public facts reuse (#1025)
- oferta.md: Blacklist gate (#1742)
- oferta.md: Agency confirmation gate (#1596, #4359)
- oferta.md: GitHub evidence freshness
- oferta.md: PcD-quota check (Brazil-market)
- oferta.md: Prior-contact FYI (non-scoring)
- oferta.md: Cover Letter Draft (auto-generated after Block G)
- oferta.md: Post-evaluation
- _shared.md: Sources of Truth (EXCLUSIVE)
- _shared.md: Data Root & Path Resolution (CRITICAL)
- _shared.md: Spend Tier (Model Routing)
- _shared.md: Tools
- _shared.md: Subagent delegation (cost guardrail)
- _shared.md: Agency confirmation handoff (#4359)
- _shared.md: Unattended runs
- _shared.md: Time-to-offer priority

```text
MIT License

Copyright (c) 2026 Santiago Fernández de Valderrama

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
