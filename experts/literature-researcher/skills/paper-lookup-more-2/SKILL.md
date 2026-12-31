---
name: paper-lookup-more-2
description: "Part 3 of `paper-lookup`: references/ror.md, references/semantic-scholar.md, references/unpaywall.md, references/zenodo.md"
---

> This skill is in 3 parts: `paper-lookup`, `paper-lookup-more`, `paper-lookup-more-2`.

---

# File: references/ror.md

# ROR (Research Organization Registry)

Open registry of research organizations. Use it to turn an affiliation string
into a ROR ID (`https://ror.org/05a0ya142`) or to look up one org. It is not
a paper database. OpenAlex and Crossref already *carry* ROR IDs on works;
this API is how you resolve or check an existing ID.

All figures below verified 2026-09-10. Use the **v2** routes.

## Base URL

```
https://api.ror.org/v2
```

Docs: https://ror.readme.io/docs/rest-api

## Authentication

None. Heartbeat: `GET https://api.ror.org/heartbeat` → `OK`.

## Rate Limits

2000 requests / 5 minutes / IP. Traffic spikes around midnight UTC. For bulk
matching, run the API locally (Docker) rather than hammering the public host.

## Identifier

A ROR ID is `https://ror.org/` plus nine characters (`0` + 6 alphanumeric +
2 check-ish chars), e.g. `https://ror.org/05a0ya142`. The path
`/v2/organizations/05a0ya142` accepts the suffix alone.

## Key Endpoints

### 1. Keyword / identifier search

```
GET /v2/organizations?query={text}
```

Searches **only** `names` and `external_ids` (GRID, ISNI, Wikidata, Crossref
Funder ID). It does not search addresses, websites, or relationships.

Unquoted common words explode. Verified:

| `query` | `number_of_results` | First hit |
|---|---|---|
| `Broad Institute` | 13016 | Broad Institute (lucky, not guaranteed) |
| `"Broad Institute"` | 3 | Broad Institute |

Never take `items[0]` as the match without reading `names` and `status`.
Quote the string (`%22…%22`) when the user gave a proper name.

Pages contain at most 20 active records. `page` is 1-based and capped at 500 (10,000 results); exceeding it can return HTTP 200 with `errors`. Use the ROR dump for the whole registry. Filter and page per
https://ror.readme.io/docs/api-filtering and
https://ror.readme.io/docs/api-paging. Pass `all_status=true` if you need
inactive / withdrawn orgs in a list.

### 2. Affiliation matcher (unstructured strings)

```
GET /v2/organizations?affiliation={raw affiliation}
```

Best for "Broad Institute of MIT and Harvard, Cambridge, MA" dumped from a
PDF. As of 2026-05-26 this parameter defaults to the **single search**
strategy.

The JSON is **not** the same as `?query=`. Each item is a match wrapper:

```json
{
  "substring": "Broad Institute of MIT and Harvard, Cambridge, MA",
  "score": 1.0,
  "matching_type": "SINGLE SEARCH",
  "chosen": true,
  "organization": { "id": "https://ror.org/05a0ya142", "names": […], "status": "active" }
}
```

Read `items[].organization` and `chosen`. `items[0].id` is absent — that is
how a naive parse reports "no ROR ID" after a successful match.

Verified: 10 items, first `chosen` true, organization is Broad Institute.

### 3. One organization

```
GET /v2/organizations/{ror_id_or_suffix}
```

```
GET /v2/organizations/05a0ya142
```

Always returns the record, including `inactive` / `withdrawn`. Lists hide
those statuses by default; a single-id GET does not. Check `status` before
writing the ID into metadata.

v2 records have `names[]` (with types: ror_display, alias, acronym, label),
not a top-level `name`. `/organizations/{id}` without `/v2` currently still
returns the v2 shape; call `/v2/` so a future default change does not flip
the schema under you.

## Typical Workflow

1. Proper name or GRID/ISNI → `?query="…"` and inspect the shortlist.
2. Messy affiliation line → `?affiliation=` and keep rows with
   `chosen: true`. If none is chosen, report the candidates for review; neither a high score nor the first position establishes a match.
3. Known ROR ID → GET the record and confirm `status: active`.
4. Then, if the user wanted papers from that org, search OpenAlex /
   Crossref with the ROR ID. Do not search ROR for papers.

## Failure Modes

| What you did | What happens | What to do |
|---|---|---|
| Unquoted `University` / `Institute` query | Thousands of hits | Quote the name; do not auto-pick |
| Read `items[0].id` on an affiliation response | `null` | Use `items[0].organization.id` |
| Wrote an inactive ROR from a single-id GET | Record exists, `status` is not `active` | Read `status` |
| Used v1 field `name` | Missing | Use `names[].value` |

## Official sources reviewed 2026-09-30

- https://ror.readme.io/docs/rest-api
- https://ror.readme.io/docs/api-paging
- https://ror.readme.io/docs/api-affiliation

---

# File: references/semantic-scholar.md

# Semantic Scholar API

Semantic Scholar indexes 200M+ papers across all academic fields with AI-powered features: citation context, influential citations, TLDRs, and paper recommendations.

## Base URLs

```
https://api.semanticscholar.org/graph/v1       (Academic Graph)
https://api.semanticscholar.org/recommendations/v1  (Recommendations)
```

## Authentication

- **Without key:** Shared rate pool (frequently hits 429 errors). Works but unreliable.
- **With key:** 1 req/sec per key (higher on request).
- Header: `x-api-key: YOUR_KEY`
- Get a free key at: https://www.semanticscholar.org/product/api#api-key-form

## The `fields` Parameter

Almost every endpoint accepts `fields` -- a comma-separated list (no spaces) of fields to include. Paper endpoints default to `paperId` + `title`; author endpoints default to `authorId` + `name`. Supported nested fields vary by endpoint.

**Paper fields:**
`paperId`, `corpusId`, `externalIds`, `url`, `title`, `abstract`, `venue`, `publicationVenue`, `year`, `referenceCount`, `citationCount`, `influentialCitationCount`, `isOpenAccess`, `openAccessPdf`, `fieldsOfStudy`, `s2FieldsOfStudy`, `publicationTypes`, `publicationDate`, `journal`, `authors`, `citations`, `references`, `tldr`, `embedding`

**Author fields:**
`authorId`, `externalIds`, `url`, `name`, `affiliations`, `homepage`, `paperCount`, `citationCount`, `hIndex`, `papers`

## Paper ID Formats

The `{paper_id}` parameter accepts:
- `649def34f8be52c8b66281af98ae884c09aef38b` (S2 hash)
- `CorpusId:215416146`
- `DOI:10.1038/s41586-021-03819-2`
- `ARXIV:2005.14165`
- `PMID:19872477`
- `PMCID:2323736`
- `ACL:W12-3903`

## Key Endpoints

### 1. Paper search (relevance)

```
GET /graph/v1/paper/search?query={text}&fields={fields}&offset={n}&limit={n}
```

| Parameter | Default | Description |
|-----------|---------|-------------|
| `query` | required | Plain-text search |
| `fields` | paperId,title | Comma-separated |
| `offset` | 0 | Pagination start |
| `limit` | 100 | Max 100 |
| `year` | -- | `2019` or `2016-2020` |
| `publicationDateOrYear` | -- | `YYYY-MM-DD:YYYY-MM-DD` |
| `fieldsOfStudy` | -- | e.g., `Computer Science,Medicine` |
| `publicationTypes` | -- | e.g., `JournalArticle,Conference` |
| `openAccessPdf` | -- | Filter for OA papers |
| `minCitationCount` | -- | Minimum citations |
| `venue` | -- | Comma-separated venues |

**Max 1,000 results** accessible via offset.

**Example:**
```
https://api.semanticscholar.org/graph/v1/paper/search?query=CRISPR+gene+therapy&fields=title,year,abstract,citationCount,authors,openAccessPdf&limit=10&year=2023-2024
```

### 2. Paper bulk search (boolean queries, large result sets)

```
GET /graph/v1/paper/search/bulk?query={text}&fields={fields}&sort={field}:{order}&token={token}
```

- Supports boolean operators: `+` (AND), `|` (OR), `-` (NOT), `"..."` (phrase), `*` (wildcard), `()` (grouping)
- Token-based pagination (up to 10M papers)
- Returns up to 1,000 per call in `data`; the `total` is an estimate. Follow `token` until absent, rather than reconciling an estimated count as exact.
- Nested citations/references are unavailable in bulk search; fetch those through their dedicated endpoints.
- Sortable: `citationCount:desc`, `publicationDate:desc`, `paperId:asc`

### 3. Paper details (by ID)

```
GET /graph/v1/paper/{paper_id}?fields={fields}
```

**Example:**
```
https://api.semanticscholar.org/graph/v1/paper/DOI:10.1038/s41586-021-03819-2?fields=title,year,abstract,citationCount,referenceCount,isOpenAccess,openAccessPdf,authors,tldr
```

**Response:**
```json
{
  "paperId": "dc32a984b651256a8ec282be52310e6bd33d9815",
  "title": "Highly accurate protein structure prediction with AlphaFold",
  "year": 2021,
  "citationCount": 34260,
  "isOpenAccess": true,
  "openAccessPdf": {"url": "https://...pdf", "status": "HYBRID"},
  "tldr": {"text": "This work develops AlphaFold, a system that..."},
  "authors": [{"authorId": "47921134", "name": "J. Jumper"}, ...]
}
```

### 4. Paper citations

```
GET /graph/v1/paper/{paper_id}/citations?fields={fields}&offset={n}&limit={n}
```

Returns `data[].citingPaper` with edge fields alongside the paper. `limit` max 1000. Pass response `next` as the next `offset`; stop when `next` is absent.

Citation-specific fields: `contexts`, `intents`, `isInfluential`

### 5. Paper references

```
GET /graph/v1/paper/{paper_id}/references?fields={fields}&offset={n}&limit={n}
```

Returns `data[].citedPaper` (opposite direction from citations). Same pagination as citations; unresolved paper IDs or optional fields can be null.

### 6. Paper title match

```
GET /graph/v1/paper/search/match?query={exact title}&fields={fields}
```

Returns the best match in `data[]`, including `matchScore`; it is not a bare paper object. HTTP 404 if no match. Check title, author, and year before treating a fuzzy title match as identity.

### 7. Author search

```
GET /graph/v1/author/search?query={name}&fields={fields}&offset={n}&limit={n}
```

### 8. Author details

```
GET /graph/v1/author/{author_id}?fields={fields}
```

### 9. Author's papers

```
GET /graph/v1/author/{author_id}/papers?fields={fields}&offset={n}&limit={n}
```

### 10. Paper recommendations

```
GET /recommendations/v1/papers/forpaper/{paper_id}?fields={fields}&limit={n}&from={pool}
```

`from`: `recent` (default) or `all-cs`. `limit` defaults to 100, max 500. Both recommendation routes return `recommendedPapers[]`, not `data[]`; they have no cursor pagination.

### 11. Multi-paper recommendations (POST)

```
POST /recommendations/v1/papers/
Content-Type: application/json

{
  "positivePaperIds": ["paperId1", "paperId2"],
  "negativePaperIds": ["paperId3"]
}
```

### 12. Paper batch (POST)

```
POST /graph/v1/paper/batch?fields={fields}
Content-Type: application/json

{"ids": ["DOI:10.1038/nature12373", "ARXIV:2005.14165"]}
```

Max 500 IDs per request. The response is an ordered array, with null entries possible for unresolved IDs. Keep positional correspondence and report missing items. `fields` belongs in the URL, not the JSON body.

## Pagination

| Endpoint | Max per page | Max total | Method |
|----------|-------------|-----------|--------|
| Relevance search | 100 | 1,000 | offset/next |
| Bulk search | 1,000 | 10,000,000 | token |
| Citations/References | 1,000 | all | offset/next |
| Author search / author papers | 1,000 | -- | offset/next |

## Publication Types

`Review`, `JournalArticle`, `CaseReport`, `ClinicalTrial`, `Conference`, `Dataset`, `Editorial`, `LettersAndComments`, `MetaAnalysis`, `News`, `Study`, `Book`, `BookSection`

## Fields of Study

`Computer Science`, `Medicine`, `Chemistry`, `Biology`, `Materials Science`, `Physics`, `Geology`, `Psychology`, `Art`, `History`, `Geography`, `Sociology`, `Business`, `Political Science`, `Economics`, `Philosophy`, `Mathematics`, `Engineering`, `Environmental Science`, `Agricultural and Food Sciences`, `Education`, `Law`, `Linguistics`

## Error Format

```json
{"message": "Too Many Requests", "code": "429"}
```

HTTP 404 for not found, 429 for rate limit.

## Official sources reviewed 2026-09-30

- https://api.semanticscholar.org/graph/v1/swagger.json
- https://api.semanticscholar.org/recommendations/v1/swagger.json

---

# File: references/unpaywall.md

# Unpaywall API

Unpaywall tells you whether a legal, free copy of a scholarly article exists. Given a DOI, it returns open access status, PDF links, and location details.

## Base URL

```
https://api.unpaywall.org/v2
```

## Authentication

No API key. You must include your **email address** as a query parameter: `?email=you@example.com`

**Important:** Use a real email address. Unpaywall rejects placeholder emails like `test@example.com` with HTTP 422.

## Rate Limits

100,000 calls per day. For heavier use, download the database snapshot.

## Key Endpoints

### 1. DOI Lookup

```
GET /v2/{doi}?email=you@example.com
```

**Example:**
```
https://api.unpaywall.org/v2/10.1038/nature12373?email=you@example.com
```

### 2. Search (retired)

```
GET /v2/search?query={text}&email=you@example.com
```

**Retired on 2026-09-18; returns HTTP 410 Gone.** Use OpenAlex `/works?search=...` for discovery, or find papers in PubMed/Semantic Scholar and use the supported Unpaywall DOI lookup. Do not retry the retired search route.

## Response Format

### DOI Lookup response
```json
{
  "doi": "10.1038/nature12373",
  "doi_url": "https://doi.org/10.1038/nature12373",
  "title": "Nanometre-scale thermometry in a living cell",
  "year": 2013,
  "published_date": "2013-07-31",
  "genre": "journal-article",
  "publisher": "Springer Nature",
  "is_oa": true,
  "oa_status": "green",
  "best_oa_location": {
    "url": "https://dash.harvard.edu/bitstream/1/...",
    "url_for_pdf": "https://dash.harvard.edu/bitstream/1/...pdf",
    "url_for_landing_page": "https://dash.harvard.edu/handle/...",
    "host_type": "repository",
    "version": "acceptedVersion",
    "license": "cc-by",
    "is_best": true,
    "oa_date": "2016-01-01"
  },
  "first_oa_location": {...},
  "oa_locations": [...],
  "has_repository_copy": true,
  "journal_name": "Nature",
  "journal_issns": "0028-0836,1476-4687",
  "journal_issn_l": "0028-0836",
  "journal_is_oa": false,
  "journal_is_in_doaj": false,
  "z_authors": [
    {"raw_author_name": "G. Kucsko", "author_position": "first"},
    {"raw_author_name": "P. C. Maurer", "author_position": "middle"}
  ]
}
```

### OA Status values
| Status | Meaning |
|--------|---------|
| `gold` | Published in a fully OA journal |
| `hybrid` | OA in a subscription journal (publisher-hosted) |
| `bronze` | Free to read on publisher site but no OA license |
| `green` | Available via a repository (e.g., institutional, preprint) |
| `closed` | No free legal copy found |

### OA Location fields
| Field | Description |
|-------|-------------|
| `url` | Best URL (PDF if available, else landing page) |
| `url_for_pdf` | Direct PDF URL (null if no PDF) |
| `url_for_landing_page` | Landing page URL |
| `host_type` | `publisher` or `repository` |
| `version` | `submittedVersion`, `acceptedVersion`, `publishedVersion` |
| `license` | e.g., `cc-by`, `cc-by-nc`, `implied-oa`, or null |
| `is_best` | Whether this is the `best_oa_location` |
| `oa_date` | When first available at this location |

## Typical Workflow

1. You have a DOI from PubMed, Crossref, or another source
2. Call Unpaywall with the DOI
3. Check `is_oa` and `best_oa_location`; use `url_for_pdf` if non-null, otherwise the landing-page URL. OA does not guarantee a direct PDF.
4. Check `oa_status` to understand what kind of OA it is
5. If closed, report that Unpaywall found no OA copy. This does not establish that every possible copy requires a subscription.

## Official sources reviewed 2026-09-30

- https://unpaywall.org/products/api
- https://unpaywall.org/data-format

---

# File: references/zenodo.md

# Zenodo

CERN's general research repository: papers, preprints, software, datasets,
presentations, and posters, each with a DataCite DOI (`10.5281/zenodo.…`).
Use it when the user wants a deposited record or file, not a journal article
index. For journal OA PDFs use Unpaywall. For biology datasets that live at
EBI, try BioStudies first.

All figures below verified 2026-09-10.

## Base URL

```
https://zenodo.org/api
```

Docs: https://developers.zenodo.org/

## Authentication

**Published records are public.** `GET /api/records` works with no token.

Deposit / publish (`/api/deposit/depositions`) requires a personal access
token and is out of scope for this skill. Without a token that path returns
HTTP **403** `Permission denied.` (not always 401). Do not start a deposit
flow from a literature lookup.

## Rate Limits

Public search is limited to **30 requests/minute**. Guest global limits are 60/minute and 2,000/hour; authenticated global limits are 100/minute and 5,000/hour. Inspect `X-RateLimit-Limit`, `X-RateLimit-Remaining`, and `X-RateLimit-Reset`; serialize long walks.

## Key Endpoints

### 1. Search published records

```
GET /api/records?q={elasticsearch}&type={type}&size={n}&page={n}
```

`q` is Elasticsearch syntax. `type` filters the Invenio resource type
(`publication`, `software`, `dataset`, `image`, `poster`, `presentation`,
`video`, `other`). Default search mixes all of them.

```
GET /api/records?q=CRISPR+organoid&size=2
```

Verified: HTTP 200, `hits.total` 3499, two hits. First hit was an SSRN
*publication*, not a dataset. Always read `metadata.resource_type`.

```
GET /api/records?q=scanpy&type=software&size=2
```

Verified: `hits.total` 40; both hits `resource_type.type` is `software`.

Response shape:

```json
{
  "hits": { "total": 3499, "hits": [ { "id": …, "doi": …, "metadata": {…}, "files": […], "links": {…} } ] },
  "links": { "self": "…", "next": "…" }
}
```

Page with `page` (1-based) and `size`. Follow `links.next` when present. The documented `size` maximum is 25 anonymously or 100 authenticated. Use metadata exports/OAI-PMH for bulk retrieval rather than assuming unlimited search paging.

### 2. One record by id or DOI

```
GET /api/records/{id}
GET /api/records?q=doi:%2210.5281/zenodo.{id}%22
```

**Follow redirects.** A concept (parent) record id 302s to the latest version:

```
GET /api/records/3246410
  -> 302  Location: /api/records/3246411
GET /api/records/3246411   (after curl -L)
  -> 200  id=3246411
          doi=10.5281/zenodo.3246411          # this version
          conceptdoi=10.5281/zenodo.3246410   # all versions
          conceptrecid=3246410
```

`curl` without `-L` returns HTML "Redirecting…" and JSON parse fails. Use
`-L` and then report both DOIs: the version DOI is the file you fetched;
the concept DOI is the stable cite-all-versions id.

Files (when present) live on `files[]` with a download URL under `links`.
A record can be published and still have no downloadable file.

## Typical Workflow

1. Search with `q` and a `type` if the user said software, data, or poster.
2. Take `id` / `doi` from `hits.hits[]`.
3. `GET /api/records/{id}` with `-L` for files and the concept/version pair.
4. If they wanted a journal PDF, stop and use Unpaywall on the paper DOI
   instead of scraping a Zenodo landing page.

## Failure Modes

| What you did | What happens | What to do |
|---|---|---|
| Search without `type` | Software, data, and papers mixed | Filter `type=` or report the resource type |
| `GET /records/{conceptrecid}` without `-L` | HTTP 302 + HTML | Follow redirects; record both DOIs |
| Treated deposit docs as required auth | You ask the user for a token to *search* | Search is public |
| Cited `10.5281/zenodo.{concept}` as the file you downloaded | Concept DOI is all versions | Use the version DOI in provenance |

## Official sources reviewed 2026-09-30

- https://developers.zenodo.org/

---

## Source and license

From https://github.com/K-Dense-AI/scientific-agent-skills (commit cf1d86a15103), path `skills/paper-lookup/SKILL.md`. The text is upstream's. Changes: a space added between "!" and code (market format rule); references appended to this file; split into parts to fit the size limit ; a note added at the top.

Sections left out:
- SKILL.md: Citing Scientific Agent Skills

```text
MIT License

Copyright (c) 2025 K-Dense Inc.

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
