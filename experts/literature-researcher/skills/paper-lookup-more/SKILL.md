---
name: paper-lookup-more
description: "Part 2 of `paper-lookup`: references/crossref.md, references/doaj.md, references/europepmc.md, references/figshare.md, references/medrxiv.md, references/openalex.md, references/opencitations.md, references/pmc.md, references/pubmed.md, references/pubtator.md"
---

> This skill is in 3 parts: `paper-lookup`, `paper-lookup-more`, `paper-lookup-more-2`.

---

# File: references/crossref.md

# Crossref API

Crossref is the DOI registration agency for scholarly content. It provides metadata for 150M+ works including journal articles, books, conference papers, datasets, and preprints.

## Base URL

```
https://api.crossref.org
```

## Authentication

None required. Add `mailto=you@example.com` to get into the **polite pool** (higher list and single-record limits).

## Rate Limits

| Pool | Single record | List/search | Concurrency |
|------|---------------|-------------|-------------|
| Public (no mailto) | 5 req/sec | 1 req/sec | 1 |
| Polite (with mailto) | 10 req/sec | 3 req/sec | 3 |

These limits took effect 2025-12-01. Inspect rate-limit headers and honor `Retry-After`; HTTP 429 is a throttle, not an empty search.

## Key Endpoints

### 1. Search works

```
GET /works?query={text}&rows={n}&mailto=you@example.com
```

| Parameter | Default | Description |
|-----------|---------|-------------|
| `query` | -- | Free-text search across all fields |
| `query.author` | -- | Search author names |
| `query.bibliographic` | -- | Search titles, authors, ISSNs, years |
| `query.affiliation` | -- | Search affiliations |
| `query.container-title` | -- | Search journal names |
| `filter` | -- | Comma-separated `name:value` pairs |
| `sort` | `score` | `score`, `published`, `issued`, `deposited`, `updated`, `is-referenced-by-count`, `references-count` |
| `order` | `desc` | `asc` or `desc` |
| `rows` | 20 | Results per page (max 1000) |
| `offset` | 0 | Skip N results (max 10,000) |
| `cursor` | -- | Use `*` for cursor-based deep pagination |
| `select` | -- | Comma-separated field names to return |
| `facet` | -- | Facet counts, e.g. `type-name:10` |
| `sample` | -- | Return N random items (max 100) |

**Example:**
```
https://api.crossref.org/works?query=CRISPR+gene+therapy&filter=from-pub-date:2024-01-01,type:journal-article,has-abstract:true&rows=5&sort=published&order=desc&mailto=you@example.com
```

### 2. Get work by DOI

```
GET /works/{doi}?mailto=you@example.com
```

URL-encode the DOI: `10.1038/nature12373` becomes `10.1038%2Fnature12373`

**Example:**
```
https://api.crossref.org/works/10.1038%2Fnature12373?mailto=you@example.com
```

### 3. Journals

```
GET /journals?query={name}&rows={n}
GET /journals/{issn}
GET /journals/{issn}/works?query={text}&rows={n}
```

### 4. Funders

```
GET /funders?query={name}
GET /funders/{id}
GET /funders/{id}/works?rows={n}
```

Funder IDs are from the Funder Registry (e.g., `100000001` for NSF).

### 5. Members (publishers)

```
GET /members?query={name}
GET /members/{id}/works?rows={n}
```

## Key Filters

### Date filters (accept `YYYY`, `YYYY-MM`, `YYYY-MM-DD`)
| Filter | Description |
|--------|-------------|
| `from-pub-date` / `until-pub-date` | Publication date |
| `from-print-pub-date` / `until-print-pub-date` | Print publication date |
| `from-online-pub-date` / `until-online-pub-date` | Online publication date |
| `from-posted-date` / `until-posted-date` | Posted date (preprints) |

### Boolean filters
| Filter | Description |
|--------|-------------|
| `has-abstract` | Has an abstract |
| `has-orcid` | Has ORCID IDs |
| `has-funder` | Has funder info |
| `has-full-text` | Has full-text links |
| `has-references` | Has reference list |
| `has-license` | Has license info |

### Value filters
| Filter | Description |
|--------|-------------|
| `type` | `journal-article`, `posted-content`, `book-chapter`, `proceedings-article`, etc. |
| `issn` | Journal ISSN |
| `doi` | Specific DOI |
| `orcid` | Contributor ORCID |
| `funder` | Funder Registry ID |
| `member` | Crossref member ID |
| `prefix` | DOI prefix |
| `license.url` | License URL |
| `update-type` | `correction`, `retraction` |

**Syntax:** `filter=name1:value1,name2:value2`

## Pagination

### Offset-based (max 10,000)
```
/works?query=cancer&rows=100&offset=200
```

### Cursor-based (unlimited)
1. First request: `?cursor=*&rows=100`
2. Response includes `next-cursor`
3. Next request: `?cursor={next-cursor-value}&rows=100`
4. Stop when `message.items` is shorter than requested `rows` (or empty). A cursor can remain present on the last page; its presence alone does not mean more records.
5. Cursors expire after 5 minutes

## Response Format

### List response
```json
{
  "status": "ok",
  "message-type": "work-list",
  "message": {
    "total-results": 2779116,
    "items-per-page": 20,
    "next-cursor": "...",
    "items": [...]
  }
}
```

### Work object (key fields)
```json
{
  "DOI": "10.1038/nature12373",
  "title": ["Nanometre-scale thermometry in a living cell"],
  "author": [{"given": "G.", "family": "Kucsko", "sequence": "first"}],
  "publisher": "Springer Science and Business Media LLC",
  "type": "journal-article",
  "published": {"date-parts": [[2013, 7, 31]]},
  "container-title": ["Nature"],
  "ISSN": ["0028-0836", "1476-4687"],
  "volume": "500",
  "issue": "7460",
  "page": "54-58",
  "is-referenced-by-count": 1745,
  "references-count": 30,
  "abstract": "<p>Abstract text with HTML tags...</p>",
  "license": [{"URL": "...", "content-version": "vor"}],
  "link": [{"URL": "...", "content-type": "application/pdf"}],
  "reference": [{"key": "...", "doi-asserted-by": "crossref", "DOI": "..."}],
  "subject": ["Multidisciplinary"],
  "language": "en"
}
```

Note: `title` and `container-title` are arrays. `published.date-parts` is `[[year, month, day]]`. Abstract may contain HTML tags.

## Official sources reviewed 2026-09-30

- https://www.crossref.org/documentation/retrieve-metadata/rest-api/
- https://github.com/CrossRef/rest-api-doc
- https://www.crossref.org/blog/announcing-changes-to-rest-api-rate-limits/

---

# File: references/doaj.md

# DOAJ (Directory of Open Access Journals)

A curated directory of *open-access journals* and the articles those journals
have registered with DOAJ. Use it to answer "is this journal in DOAJ?" or
"articles in DOAJ-listed journals matching X." It is not a general literature
index and it is not Unpaywall.

Nature is not in DOAJ. A paper can be open access (hybrid, bronze, green)
without its journal being listed here. For "is there a free PDF of this DOI?"
use Unpaywall. For the yes/no "is this journal in DOAJ?" when you are already
on OpenAlex, `GET /sources/issn:{issn}` returns `is_in_doaj` (PLoS ONE
`1932-6203` is `true`; Nature `0028-0836` is `false`) — stay there. Come
to DOAJ when you need APC, licence, or `oa_start`. For "papers on CRISPR"
use PubMed / OpenAlex, then optionally restrict to DOAJ journals.

All figures below verified 2026-09-10 against API **v4**.

## Base URL

```
https://doaj.org/api
```

Docs (live): https://doaj.org/api/docs

Search URLs you write as `/api/search/...` are served as v4; `next` links
in the JSON point at `/api/v4/search/...`. Either form works.

## Authentication

Public search needs no key. API keys are for publisher submitters. Do not
ask the user for a DOAJ key to look up a journal.

## Rate Limits

The documented rate is **2 requests/second**, with a burst queue of up to five. Serialize calls. Prefer a journal ISSN lookup over
paging through tens of thousands of article hits.

## Query syntax

The path segment *is* the query (Elasticsearch query string). Slash in a DOI
is escaped for you.

| Goal | Query |
|---|---|
| Article title words | `bibjson.title:CRISPR` |
| DOI | `doi:10.3389/fpsyg.2013.00479` |
| Journal ISSN | `issn:1932-6203` |
| Exact journal title | `bibjson.title.exact:"PLoS ONE"` |
| Short names | `title:`, `issn:`, `publisher:`, `license:` (journals) |

`.exact` works on full field names, **not** on the short aliases. Wildcard, regex, fuzzy, and proximity queries are disabled; do not assume all Elasticsearch operators are available.

## Key Endpoints

### 1. Search articles

```
GET /search/articles/{query}?page=1&pageSize=10
```

```
GET /search/articles/bibjson.title:CRISPR?pageSize=2
```

Verified: `total` 7777, `page` 1, `pageSize` 2, `results` length 2.
`next` was
`https://doaj.org/api/v4/search/articles/bibjson.title:CRISPR?page=2&pageSize=2`.
Follow `next` (or increment `page`) rather than guessing a last page —
`last` pointed at page 3889.

Each result has `id`, `created_date`, `last_updated`, `bibjson`. Identifiers
are a **list**:

```json
"identifier": [
  {"id": "10.3390/v14102045", "type": "doi"},
  {"id": "1999-4915", "type": "eissn"}
]
```

Pick `type == "doi"`. Do not take `identifier[0]` blindly (it may be an ISSN).

### 2. Search journals

```
GET /search/journals/{query}?page=1&pageSize=10
```

Verified:

| Query | `total` | Notes |
|---|---|---|
| `issn:0028-0836` (Nature) | 0 | Subscription journal. Empty is the answer. |
| `issn:1932-6203` (PLoS ONE) | 1 | `bibjson.title` `PLoS ONE`, `oa_start` 2006, `apc.has_apc` true, APC values must be re-read for the current journal and currency |

HTTP 200 + `total: 0` + `results: []` means "not a DOAJ journal," not an
outage. Unpaywall may still find a green or hybrid copy of a Nature paper.

Journal `bibjson` includes title, ISSNs, publisher, license, APC, and
`oa_start`. That is the record to quote when someone asks "is this journal
OA in DOAJ?"

## Typical Workflow

1. Have an ISSN or journal title → `/search/journals/issn:{issn}`.
2. Have a DOI you believe is in a DOAJ journal → `/search/articles/doi:{doi}`.
3. If journals search is empty, say so and check Unpaywall for the article.
4. Do not page `bibjson.title:CRISPR` as a substitute for PubMed.

## Failure Modes

| What you did | What happens | What to do |
|---|---|---|
| ISSN of a non-DOAJ journal | 200, `total: 0` | Report "not in DOAJ"; try Unpaywall |
| Took `identifier[0]` as the DOI | You may get an eISSN | Filter `type == "doi"` |
| Used DOAJ as Unpaywall | Misses hybrid/green OA | Article-level OA is Unpaywall |
| Second host just for yes/no | Extra call | OpenAlex `sources.is_in_doaj` if you are already there |
| Used short field + `.exact` | Query does not mean what you think | Use `bibjson.title.exact` |

## Official sources reviewed 2026-09-30

- https://doaj.org/api/docs

---

# File: references/europepmc.md

# Europe PMC API

Europe PMC is a single search surface over PubMed abstracts, PMC full text, **preprints** (bioRxiv,
medRxiv, Research Square, SSRN and others), patents, NHS guidelines, and theses. It is the one API in
this skill that does keyword search *across* those corpora at once.

Reach for it when you need something the others cannot do:

- **Keyword search of bioRxiv/medRxiv preprints.** The preprint servers' own APIs have no keyword
  search at all (see `references/biorxiv.md`). Europe PMC indexes them and filters with `SRC:"PPR"`.
- **Search inside full text**, not just titles and abstracts, with the results-limiting filters
  (`HAS_FT:Y`, `OPEN_ACCESS:Y`) applied server-side.
- **Full text that fails honestly.** `fullTextXML` returns a clean **404** when an article is not
  open access, where NCBI eFetch returns HTTP 200 with metadata and no `<body>` (see the hazard
  section of `references/pmc.md`).

All figures below verified 2026-07-27.

## Base URL

```
https://www.ebi.ac.uk/europepmc/webservices/rest
```

## Authentication

None. No key, no email parameter, no registration.

## Rate Limits

No published per-second limit. Europe PMC asks for reasonable use and recommends `cursorMark`
pagination over deep `page` offsets for large walks. Keep concurrency low and serialize long walks.

## Key Endpoints

### 1. Search

```
GET /search?query={query}&format=json&pageSize={n}&resultType={type}
```

| Parameter | Default | Description |
|---|---|---|
| `query` | required | Query language below. URL-encode it. |
| `format` | `xml` | `json`, `xml`, or `dc` |
| `resultType` | `lite` | `idlist` (IDs only), `lite` (core bibliographic), `core` (adds abstract, full-text links, MeSH, grants) |
| `pageSize` | 25 | Max **1,000**. Over that is rejected, not clamped -- see the error shape below. |
| `cursorMark` | `*` | Deep pagination -- use this, not `page` |
| `page` | 1 | 1-based. Only for shallow paging. |
| `sort` | relevance | `CITED desc`, `P_PDATE_D desc` (publication date), `TITLE asc` -- note the **space** before the direction, not a colon |

**Example** -- preprints about CRISPR:

```bash
curl -s --get "https://www.ebi.ac.uk/europepmc/webservices/rest/search" \
  --data-urlencode 'query=CRISPR AND SRC:"PPR"' \
  --data-urlencode 'format=json' \
  --data-urlencode 'pageSize=2' \
  --data-urlencode 'resultType=lite'
```

Returns `hitCount` 13341 with `resultList.result[]` entries whose `id` values look like `PPR1283561`
and `source` is `PPR`.

**Response envelope:**

```json
{
  "version": "6.9",
  "hitCount": 13341,
  "nextCursorMark": "AoIIQExCVyg1NTg2NjE3NQ==",
  "nextPageUrl": "https://www.ebi.ac.uk/europepmc/webservices/rest/search?...",
  "request": {"queryString": "CRISPR AND SRC:\"PPR\"", "resultType": "lite", "cursorMark": "*", "pageSize": 2},
  "resultList": {"result": [...]}
}
```

The echoed `request.queryString` is the query **as parsed** -- diff it against what you sent to catch
a mangled or truncated query before trusting `hitCount`.

**Errors arrive with HTTP 200 and no `resultList`.** `pageSize=1001` returns:

```json
{"errCode": 404, "errMsg": "Invalid page size provided. Valid size is between 1 and 1000"}
```

Note the `errCode` is 404 *inside a 200 response*. Check for `errCode` / the absence of `resultList`
before indexing into results -- neither the HTTP status nor an exception will tell you.

### 2. Full text XML

```
GET /{PMCID}/fullTextXML
```

```
https://www.ebi.ac.uk/europepmc/webservices/rest/PMC7029759/fullTextXML
```

Returns a JATS `<article>` (not wrapped in `<pmc-articleset>` the way eFetch is). Pipe it through
`scripts/jats_to_text.py`, which handles both wrappers.

**404 means this endpoint did not supply the requested XML.** Check the PMCID and metadata before attributing it to licensing; an absent/wrong identifier can also fail. The historical PMC1500000 probe returned 404, but a single failure is not a universal OA classifier.

### 3. Citations and references

```
GET /{source}/{id}/citations?format=json&pageSize={n}&page={n}
GET /{source}/{id}/references?format=json&pageSize={n}&page={n}
```

`source` is the corpus code: `MED` (PubMed), `PMC`, `PPR` (preprints), `PAT` (patents), `AGR`, `CBA`,
`CTX`, `ETH`, `HIR`, `NBK`.

```
https://www.ebi.ac.uk/europepmc/webservices/rest/MED/32117569/citations?format=json&pageSize=1
```

Returns `hitCount` plus `citationList.citation[]` (or `referenceList.reference[]`). Both wrap the
list in a corpus-specific key, so parse by endpoint rather than assuming `resultList`.

### 4. Supplementary files and annotations

```
GET /{PMCID}/supplementaryFiles
```

This route takes a **PMCID without a source segment**, e.g.
`/PMC5998401/supplementaryFiles`, and returns a ZIP archive, not JSON.
`/MED/32117569/supplementaryFiles` is not the documented route. Its 404
cannot establish that an article has no supplements. Inspect `hasSuppl` in
`resultType=core` and the archive content; non-OA images may be excluded.

The previously listed `/textMinedTerms/{semanticType}` route is not in the
current Articles REST operation list and was not verified as supported.
Use PubTator3 for this skill's entity workflow, or consult the official
[Europe PMC Annotations API](https://europepmc.org/AnnotationsApi). Do not
interpret a legacy-route 404 as evidence that no annotations exist.

## Query Language

Field-prefixed terms combined with `AND` / `OR` / `NOT` (uppercase), quoted phrases, and
parentheses.

| Field | Matches | Example |
|---|---|---|
| `SRC` | Corpus | `SRC:"PPR"` (preprints), `SRC:"MED"`, `SRC:"PMC"` |
| `PUBLISHER` | Preprint server or publisher | `PUBLISHER:"bioRxiv"`, `PUBLISHER:"medRxiv"` |
| `AUTH` | Author name | `AUTH:"Doudna J"` |
| `TITLE` | Title | `TITLE:"gene editing"` |
| `ABSTRACT` | Abstract | `ABSTRACT:organoid` |
| `PUB_YEAR` | Publication year | `PUB_YEAR:2023`, `PUB_YEAR:[2020 TO 2024]` |
| `HAS_FT` | Full text indexed | `HAS_FT:Y` |
| `OPEN_ACCESS` | Open access | `OPEN_ACCESS:Y` |
| `IN_EPMC` | Full text hosted in Europe PMC | `IN_EPMC:Y` |
| `DOI` | DOI | `DOI:"10.1038/nature12373"` |
| `EXT_ID` | PMID | `EXT_ID:32117569` |
| `JOURNAL` | Journal title | `JOURNAL:"Nature"` |
| `MESH` | MeSH term | `MESH:"CRISPR-Cas Systems"` |
| `LANG` | Language | `LANG:eng` |

A bare term with no prefix searches title, abstract, and full text together.

**The pattern that closes the preprint gap:**

```bash
curl -s --get "https://www.ebi.ac.uk/europepmc/webservices/rest/search" \
  --data-urlencode 'query=(SRC:"PPR" AND PUBLISHER:"bioRxiv" AND "organoid")' \
  --data-urlencode 'format=json' \
  --data-urlencode 'pageSize=2' \
  --data-urlencode 'resultType=lite'
```

`hitCount` 1972, with `bookOrReportDetails.publisher` confirming `bioRxiv` on each hit. Take the
`doi` (a `10.1101/...` preprint DOI) from these results and hand it to the bioRxiv API for
preprint-specific metadata such as the published-version link.

## Result Object (resultType=core, key fields)

```json
{
  "id": "37917583",
  "source": "MED",
  "pmid": "37917583",
  "pmcid": "PMC10680139",
  "doi": "10.1016/j.celrep.2023.113339",
  "title": "...",
  "authorString": "Smith J, Jones A.",
  "journalInfo": {"volume": "42", "journal": {"title": "Cell reports"}},
  "pubYear": "2023",
  "abstractText": "...",
  "isOpenAccess": "Y",
  "inEPMC": "Y",
  "hasPDF": "Y",
  "hasSuppl": "Y",
  "citedByCount": 14,
  "fullTextUrlList": {"fullTextUrl": [{"documentStyle": "pdf", "url": "..."}]}
}
```

**The boolean-ish fields are the strings `"Y"` / `"N"`, not JSON booleans.** A truthiness test
passes for `"N"`, so compare explicitly. `pmcid` is absent -- not null -- when the article is not in
PMC.

Preprint (`SRC:"PPR"`) records differ in shape: the server name lives in
`bookOrReportDetails.publisher`, and `journalInfo` is absent. Do not assume one schema across corpora.

## Identifiers

Every result carries `id` + `source`, and that **pair** is the key -- `id` alone is not unique across
corpora. Endpoints that take an article path want `{source}/{id}`, e.g. `MED/32117569`. Preprint IDs
are `PPR`-prefixed (`PPR1283561`) and are Europe PMC's own, not bioRxiv's; use the record's `doi` to
cross-reference.

## Pagination and Count Reconciliation

1. `hitCount` on the first response is the total.
2. Request with `cursorMark=*`, then pass the returned `nextCursorMark` on each subsequent call.
3. **Stop when `resultList.result` is empty or `nextCursorMark` is absent, null, or equals the cursor you sent.** A historical walk echoed the cursor on an empty final page; a one-hit public query on 2026-09-30 omitted it. Do not assume either termination shape is universal.
4. Reconcile retrieved count against `hitCount` and report both.

Historical verified walk (`AUTH:"Doudna J" AND PUB_YEAR:2013 AND SRC:"MED"`, `pageSize=5`): pages of 5, 5, 5, 4,
then a 5th request returning 0 results with the cursor unchanged. Retrieved 19, `hitCount` 19.

`scripts/paginate.py --api europepmc` implements this, including the repeated-cursor stop condition.

Deep `page` offsets degrade and are capped; `cursorMark` is the supported path for anything past a
few pages.

## Official sources reviewed 2026-09-30

- https://europepmc.org/RestfulWebService

---

# File: references/figshare.md

# Figshare

A general research repository (figures, datasets, posters, papers, media).
Use it when the user names Figshare or a `figshare.com` DOI, or wants files
deposited there. It is not a journal index. For OA journal PDFs use Unpaywall;
for EBI-hosted study packages use BioStudies; for CERN-style software dumps
prefer Zenodo.

All figures below verified 2026-09-10.

## Base URL

```
https://api.figshare.com/v2
```

Docs: https://docs.figshare.com/v2/

## Authentication

Public article metadata does not need a token. Private records, uploads, and
account endpoints do (`Authorization: token ACCESS_TOKEN`). This skill only
uses the public routes.

## Rate Limits

The official recommendation is **at most 1 request/second**. Abuse can be throttled or blocked even though the docs describe no automatic rate limiter. Serialize.

## Key Endpoints

### 1. Search — POST, not GET

```
POST /v2/articles/search
Content-Type: application/json

{"search_for": "CRISPR", "page": 1, "page_size": 10}
```

Verified: HTTP 200, a **bare JSON array** (no `total`, no `hits` wrapper).
First hit was a CRISPR supplementary dataset (`defined_type_name: dataset`).

There is no count in the body and no useful `Link`/`X-Count` header on this
call. Walk `page` until a page comes back shorter than `page_size` or empty.
Do not invent a total. The API limits paging depth to an offset of 1,000 (page limit depends on `page_size`); a 422 beyond that is a bound, not completion. Narrow a query or use the documented bulk interface for larger sets.

**GET is not a search.** This is the trap that produces a confident wrong
paper:

```
GET /v2/articles?search_for=CRISPR&page_size=1
```

Verified: HTTP 200, one article, title *Social capital in the workplace…*,
DOI `10.1016/j.labeco.2007.07.006`. The query string is ignored; you are
listing articles. If the user asked for CRISPR and you used GET, you will
report the wrong object with a 200.

### 2. One article

```
GET /v2/articles/{id}
```

```
GET /v2/articles/12345
```

Verified: HTTP 200 with `id`, `title`, `doi`, `defined_type_name`, `url`,
authors, files, license. Use this after search, or when the user already
has a Figshare id.

Files, when public, appear on the article object. A 404 is either no such
id or a record you are not allowed to read (the API uses 404 for both).

## Typical Workflow

1. `POST /articles/search` with a JSON body.
2. Read `id`, `title`, `doi`, `defined_type_name` from each element.
3. `GET /articles/{id}` only if you need files or a fuller record.
4. If they wanted papers *about* a topic, go to OpenAlex / PubMed. Figshare
   search is repository search.

## Failure Modes

| What you did | What happens | What to do |
|---|---|---|
| `GET /articles?search_for=…` | HTTP 200, unrelated latest-ish articles | POST `/articles/search` |
| Expected `{hits: …, total: N}` | A raw array | Treat `[]` as empty; no total to reconcile |
| Reported a Figshare hit as a journal article | `defined_type_name` may be dataset, figure, media | Read and report the type |

## Official sources reviewed 2026-09-30

- https://docs.figshare.com/v2/

---

# File: references/medrxiv.md

# medRxiv API

medRxiv is a preprint server for health sciences. The API is identical to bioRxiv's API -- same endpoints, same response format -- just use `medrxiv` as the server parameter.

**Important:** Like bioRxiv, there is **no keyword search**. Use Europe PMC (`SRC:"PPR" AND PUBLISHER:"medRxiv"`), Semantic Scholar, or OpenAlex for keyword searches of medRxiv content. PubMed coverage of preprints is selective.

## Base URL

```
https://api.biorxiv.org
```

(Same base URL as bioRxiv -- the server is specified in the path.)

**Use `api.biorxiv.org`, not `api.medrxiv.org`.** The `api.medrxiv.org` host answers some paths but
is not equivalent, and its failures are not graceful (verified 2026-07-27):

| Request | Result |
|---|---|
| `api.medrxiv.org/details/medrxiv/10d` | **HTTP 500**, empty body |
| `api.medrxiv.org/details/medrxiv/2024-01-01/2024-01-03/0` | 200, but `count: 60` -- returns the whole interval, ignoring the documented page size, and omits `category` from `messages` |
| `api.biorxiv.org/details/medrxiv/2024-01-01/2024-01-03/0` | 200, `count: 30`, full `messages` block |

Every example below uses `api.biorxiv.org`.

## Authentication

None required. Fully public API.

## Key Endpoints

### 1. Content Detail -- Browse by date range

```
GET /details/medrxiv/{interval}/{cursor}/{format}
```

| Parameter | Values | Description |
|-----------|--------|-------------|
| `interval` | `YYYY-MM-DD/YYYY-MM-DD` | Date range (inclusive) |
| | `N` (integer) | N most recent preprints |
| | `Nd` (integer + "d") | Last N days |
| `cursor` | Integer (default `0`) | Absolute record offset. **`/details/` returns 30 per page, so step by 30** -- see Pagination. |
| `format` | `json` (default), `xml` | Response format |

Optional: `?category=cardiovascular%20medicine` (use URL-encoding for spaces)

**Examples:**
```
https://api.biorxiv.org/details/medrxiv/2024-01-01/2024-01-31/0
https://api.biorxiv.org/details/medrxiv/5
https://api.biorxiv.org/details/medrxiv/10d
```

### 2. Content Detail -- DOI lookup

```
GET /details/medrxiv/{doi}/na/{format}
```

**Example:**
```
https://api.biorxiv.org/details/medrxiv/10.1101/2021.04.29.21256344/na/json
```

### 3. Published Article Links

```
GET /pubs/medrxiv/{interval}/{cursor}
GET /pubs/medrxiv/{doi}/na
```

Links preprints to their published journal versions. Accepts both preprint DOI and published DOI.

## Response Format

Same as bioRxiv:

```json
{
  "messages": [{
    "status": "ok",
    "category": "all",
    "interval": "2024-01-01:2024-01-03",
    "funder": "all",
    "cursor": 0,
    "count": 30,
    "count_new_papers": "46",
    "total": "60"
  }],
  "collection": [{
    "title": "Paper title...",
    "authors": "Surname, A.; Surname, B.",
    "author_corresponding": "Full Name",
    "author_corresponding_institution": "Institution",
    "doi": "10.1101/2021.04.29.21256344",
    "date": "2021-05-03",
    "version": "1",
    "type": "PUBLISHAHEADOFPRINT",
    "license": "cc_by_nc_nd",
    "category": "cardiovascular medicine",
    "abstract": "Full abstract text...",
    "published": "10.1371/journal.pone.0256482",
    "server": "medRxiv"
  }]
}
```

## Pagination

**30 results per page on `/details/`, 100 on `/pubs/`** -- same as bioRxiv, and the same silent
hazard: `cursor` is an absolute record offset, out-of-step values return HTTP 200, and stepping a
`/details/` walk by 100 skips records 30-99 of every hundred while looking successful. Step by the
`count` the response reported. See the Pagination and `messages` sections of
`references/biorxiv.md` for the full behavior, including why `total` and `count_new_papers` differ
and which endpoints expose no counts at all.

`scripts/paginate.py --api medrxiv` implements the walk with the correct step.

## Rate Limits

No documented rate limits. No authentication required.

## Categories

These are website slugs; use spaces (URL-encoded) or underscores in API category values, e.g. `cardiovascular_medicine`.

`addiction-medicine`, `allergy-and-immunology`, `anesthesia`, `cardiovascular-medicine`, `dentistry-and-oral-medicine`, `dermatology`, `emergency-medicine`, `endocrinology`, `epidemiology`, `forensic-medicine`, `gastroenterology`, `genetic-and-genomic-medicine`, `geriatric-medicine`, `health-economics`, `health-informatics`, `health-policy`, `health-systems-and-quality-improvement`, `hematology`, `hiv-aids`, `infectious-diseases`, `intensive-care-and-critical-care-medicine`, `medical-education`, `medical-ethics`, `nephrology`, `neurology`, `nursing`, `nutrition`, `obstetrics-and-gynecology`, `occupational-and-environmental-health`, `oncology`, `ophthalmology`, `orthopedics`, `otolaryngology`, `pain-medicine`, `palliative-medicine`, `pathology`, `pediatrics`, `pharmacology-and-therapeutics`, `primary-care-research`, `psychiatry-and-clinical-psychology`, `public-and-global-health`, `radiology-and-imaging`, `rehabilitation-medicine-and-physical-therapy`, `respiratory-medicine`, `rheumatology`, `sexual-and-reproductive-health`, `sports-medicine`, `surgery`, `toxicology`, `transplantation`, `urology`

## Official sources reviewed 2026-09-30

- https://api.biorxiv.org/

---

# File: references/openalex.md

# OpenAlex API

OpenAlex is a comprehensive index of 250M+ scholarly works, authors, institutions, sources, and topics. It's the broadest multidisciplinary database in this skill.

## Base URL

```
https://api.openalex.org
```

## Authentication

- **API key recommended** (free). Get one at https://openalex.org/settings/api
- Pass as `?api_key=YOUR_KEY` or `Authorization: Bearer YOUR_KEY`.
- Current access is budget-based; do not promise a higher quota from the legacy `mailto` parameter.

## Rate Limits

- **100 requests/second** max
- Usage-based pricing: $0.10/day without a key, $1/day with a free account key
- Single entity lookups by ID/DOI are free (unlimited)
- List + filter queries: ~$0.0001 each (~10,000/day free)
- Search queries: ~$0.001 each (~1,000/day free)

## Key Endpoints

### 1. Get a single work

```
GET /works/{id}
```

Accepts multiple ID formats:
```
/works/W2741809807                              (OpenAlex ID)
/works/doi:10.7717/peerj.4375                  (DOI)
/works/pmid:29456894                            (PMID)
/works/https://doi.org/10.7717/peerj.4375      (full DOI URL)
```

### 2. Search works

```
GET /works?search={query}&per_page={n}&page={n}
```

| Parameter | Default | Description |
|-----------|---------|-------------|
| `search` | -- | Full-text search (title, abstract, fulltext). Supports boolean: `AND`, `OR`, `NOT` (uppercase) |
| `search.exact` | -- | No stemming |
| `search.semantic` | -- | AI embedding search (beta, 1 req/s, max 50 results) |
| `filter` | -- | Comma-separated `field:value` pairs |
| `sort` | relevance | `cited_by_count:desc`, `publication_date:desc`, `relevance_score:desc` |
| `per_page` | 25 | Results per page (max 100) |
| `page` | 1 | Page number (max `page * per_page` = 10,000) |
| `cursor` | -- | Use `*` for first page of deep pagination |
| `select` | -- | Comma-separated fields to return |
| `group_by` | -- | Aggregate by field |

**Advanced search:** Supports wildcards (`machin*`), fuzzy (`machin~1`), proximity (`"climate change"~5`), boolean grouping.

**Example:**
```
https://api.openalex.org/works?search=CRISPR+gene+therapy&filter=from_publication_date:2023-01-01&sort=cited_by_count:desc&per_page=10
```

### 3. Filter works

```
GET /works?filter={filters}
```

Key filter fields:
| Filter | Example | Description |
|--------|---------|-------------|
| `from_publication_date` | `2023-01-01` | Published after date |
| `to_publication_date` | `2024-12-31` | Published before date |
| `publication_year` | `2024` | Exact year |
| `type` | `article` | Work type |
| `cited_by_count` | `>100` | Citation threshold |
| `is_oa` | `true` | Open access only |
| `has_abstract` | `true` | Has abstract |
| `authorships.author.id` | `A5048491430` | By author ID |
| `primary_location.source.id` | `S137773608` | By journal/source |
| `institutions.country_code` | `us` | By country |
| `topics.id` | `T10001` | By topic ID; legacy concepts are deprecated |
| `doi` | `10.1038/nature12373` | By DOI |

**Operators:** `>`, `<`, `! ` (negation), `|` (OR within filter)

**Example:**
```
https://api.openalex.org/works?filter=from_publication_date:2024-01-01,type:article,is_oa:true,cited_by_count:>50
```

### 4. Other entities

```
GET /authors?search={name}
GET /authors/{id}
GET /sources?search={name}          (journals, repositories)
GET /sources/{id}
GET /institutions?search={name}
GET /institutions/{id}
GET /topics/{id}
```

Authors and institutions accept similar filter/sort/pagination parameters.

### 5. Cursor pagination (for >10,000 results)

```
GET /works?filter=publication_year:2024&cursor=*&per_page=100
```

Response includes `meta.next_cursor`. Pass it as `cursor={value}` in the next request. Stop when `next_cursor` is null and the results are exhausted. The supported page maximum is 100; 200 is deprecated legacy behavior.

## Response Format

### Work object (key fields)

```json
{
  "id": "https://openalex.org/W2741809807",
  "doi": "https://doi.org/10.7717/peerj.4375",
  "title": "The state of OA",
  "publication_year": 2018,
  "publication_date": "2018-02-13",
  "type": "article",
  "language": "en",
  "is_retracted": false,
  "cited_by_count": 1169,
  "open_access": {
    "is_oa": true,
    "oa_status": "gold",
    "oa_url": "https://doi.org/10.7717/peerj.4375"
  },
  "authorships": [{
    "author": {"id": "https://openalex.org/A5048491430", "display_name": "Heather Piwowar"},
    "institutions": [{"display_name": "Impactstory"}]
  }],
  "primary_location": {
    "source": {"display_name": "PeerJ", "issn_l": "2167-8359"}
  },
  "abstract_inverted_index": {"Despite": [0], "growing": [1], "interest": [2], ...},
  "referenced_works": ["https://openalex.org/W123...", ...],
  "ids": {"openalex": "...", "doi": "...", "pmid": "..."}
}
```

### Abstract inverted index

Abstracts are stored as `{word: [positions]}`. Use the bundled parser:
```bash
python3 scripts/openalex_abstract.py work.json
```

It reports collisions and gaps instead of silently overwriting tokens. A null
index means no abstract was supplied; `select` can also exclude the field.

### List response

```json
{
  "meta": {"count": 3771834, "page": 1, "per_page": 10},
  "results": [...]
}
```

## Error Format

HTTP 403 for invalid API key, 429 for rate limit exceeded. Error responses include a message field.

## Official sources reviewed 2026-09-30

- https://help.openalex.org/api/authentication/
- https://help.openalex.org/api/paging/
- https://help.openalex.org/api/searching/
- https://help.openalex.org/api/semantic-search/
- https://help.openalex.org/api/endpoints/
- https://help.openalex.org/access/example-costs/

---

# File: references/opencitations.md

# OpenCitations

Open citation data (who cites whom) as open lists of citing/cited PIDs. Use it when you
need an openly licensed citation edge, a count you can cite, or an Open Citation
Identifier (OCI). It is not a paper search and it does not return titles on the Index
endpoints.

For a literature search use PubMed, OpenAlex, or Semantic Scholar. For a citation
*graph with titles and abstracts*, start with Semantic Scholar or OpenAlex and treat
OpenCitations as the open-data check. Europe PMC `/citations` is the biomedical
alternative when you already have a `{source}/{id}` pair.

All figures below verified 2026-09-10.

## Base URLs

```
https://api.opencitations.net/index/v2    # citation edges and counts
https://api.opencitations.net/meta/v1     # bibliographic metadata for a PID
```

Index v2 is current (v2.2.0, 2025-04-15). Meta lives at **v1** — `meta/v2/...`
is HTTP 404.

## Authentication

Optional. Public calls work without a token. For heavier use, request an access
token from OpenCitations and send `Authorization: <token>`. Do not add a new
`.env` key for this; proceed without one.

## Rate Limits

The Index API documents **180 requests/minute per IP**. Serialize requests. Call `/citation-count` before
`/citations` — the list endpoint returns **every** incoming citation in one
body, with no page parameter.

## Identifier prefix (required)

Index v2 accepts `doi:`, `pmid:`, `omid:`, `issn:`, and `isbn:`; for papers prefer the first three. A bare DOI is HTTP 400:

```
GET /index/v2/citation-count/10.1038/nature12373
  -> 400  the value '10.1038/nature12373' is not valid for parameter 'id'
          Example: /index/v2/citation-count/doi:10.1108/jd-12-2013-0166

GET /index/v2/citation-count/doi:10.1038/nature12373
  -> 200  [{"count": "1806"}]
```

## Key Endpoints

### 1. Incoming citation count

```
GET /index/v2/citation-count/{id}
```

Always a one-element JSON array. `count` is a **string**, not an integer.

| Query | HTTP | Body |
|---|---|---|
| `doi:10.1038/nature12373` | 200 | `[{"count": "1806"}]` |
| `pmid:23803767` | 200 | `[{"count": "94"}]` |
| `doi:10.9999/not-a-real-doi` | 200 | `[{"count": "0"}]` |

A missing work is HTTP 200 with `"0"`, not 404. Do not treat 200 as "this DOI
is in the index."

### 2. Outgoing reference count

```
GET /index/v2/reference-count/{id}
```

Same shape as citation-count.

### 3. Incoming citations / outgoing references

```
GET /index/v2/citations/{id}
GET /index/v2/references/{id}
```

Each item:

| Field | Meaning |
|---|---|
| `oci` | Open Citation Identifier (`citingOmidsuffix-citedOmidsuffix`) |
| `citing` / `cited` | Space-separated PIDs, each prefixed (`doi:`, `pmid:`, `omid:`, `openalex:`) |
| `creation` | ISO date of the citing work |
| `timespan` | XSD duration (`P6Y0M1D`) between cited and citing publication |
| `journal_sc` / `author_sc` | `"yes"` / `"no"` self-citation flags |

Verified on `doi:10.1038/nature12373` `/references`: 30 rows. First `citing` is
`omid:br/06120344846 doi:10.1038/nature12373 openalex:W2159974629 pmid:23903748`.
Parse the `doi:` token out; do not take the whole string as one DOI.

Verified on `doi:10.1186/1756-8722-6-59` `/citations`: 217 rows in one response.
For `nature12373` the count is 1806 — do not pull that list unless the user
asked for the full set.

### 4. One citation by OCI

```
GET /index/v2/citation/{oci}
```

`oci` is the two-number form without an `oci:` prefix.

### 5. Metadata (titles, authors)

```
GET /meta/v1/metadata/{id}
```

Same `doi:` / `pmid:` / `omid:` prefix. Returns `id` (space-separated PIDs),
`title`, `author` (semicolon-separated, may include ORCID + OMID). Use this
when you have an edge from Index and need a human-readable label.

## Typical Workflow

1. You have a DOI or PMID.
2. `citation-count` first. If `"0"`, say OpenCitations has no incoming citations
   — not that the paper is uncited everywhere.
3. For a short list, `/references` or `/citations`. Extract the `doi:` token
   from each `citing`/`cited` string.
4. Resolve titles with Meta, Crossref, or Semantic Scholar. Do not invent them
   from the OCI.

## Failure Modes

| What you did | What happens | What to do |
|---|---|---|
| Bare DOI, no `doi:` prefix | HTTP 400 | Prefix the scheme |
| Unknown DOI | HTTP 200, `count: "0"` | Report a gap; try Semantic Scholar |
| Parsed `citing` as one DOI | You store `omid:br/… doi:10.… pmid:…` | Split on spaces; keep the `doi:` value |
| `/citations` on a highly cited work | Multi-megabyte JSON, no pagination | Count first; bound the pull |
| `meta/v2/...` | HTTP 404 HTML | Use `meta/v1` |

## Official sources reviewed 2026-09-30

- https://api.opencitations.net/index/v2
- https://api.opencitations.net/meta/v1

---

# File: references/pmc.md

# PMC (PubMed Central)

PMC is a **full-text archive** of biomedical and life sciences articles. It is separate from PubMed -- PubMed has citations/abstracts, PMC has full text. Not all PubMed articles are in PMC, and vice versa.

## E-utilities for PMC

### Base URL

```
https://eutils.ncbi.nlm.nih.gov/entrez/eutils/
```

Same E-utilities as PubMed, but with `db=pmc`.

### eSearch -- Search PMC

```
GET /esearch.fcgi?db=pmc&term={query}&retmode=json
```

Same parameters as PubMed eSearch. PubMed and PMC ESearch are both limited to the first 10,000 matching IDs; partition larger searches or use an appropriate bulk workflow. Returns PMC UIDs (numeric, e.g., `13033346`). You need to prepend "PMC" to get a PMCID (e.g., `PMC13033346`).

### eFetch -- Get Full Text XML

```
GET /efetch.fcgi?db=pmc&id={pmcid}&retmode=xml
```

| rettype | retmode | Returns |
|---------|---------|---------|
| *(omit)* | `xml` | JATS XML -- full text for **eligible OA and Author Manuscript articles**; metadata only otherwise, with no error. See the hazard below before using this. |

**Example:**
```
https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pmc&id=7029759&retmode=xml
```

The XML uses JATS (Journal Article Tag Suite) format:
- `<front>` -- journal metadata, article metadata, author info
- `<body>` -- full article text with `<sec>` sections, `<p>` paragraphs, `<fig>` figures
- `<back>` -- `<ref-list>` with all references

Pass numeric IDs only (not "PMC7029759", just "7029759").

### Hazard: eFetch returns metadata-only XML for non-OA articles, with HTTP 200

This is the most dangerous failure in this skill, because nothing about the response says it failed.
When the publisher does not permit XML redistribution, eFetch returns a **well-formed
`<pmc-articleset>`** containing `<front>` metadata, **no `<body>`**, and the reason as an XML
*comment* -- which every standard parser discards. Verified 2026-07-27 on PMCID 1500000:

```
HTTP/1.1 200 OK

<pmc-articleset><article article-type="obituary" ...>
  <!--The publisher of this article does not allow downloading of the full text in XML form.-->
  <front>...</front>
</article></pmc-articleset>
```

An agent that fetches this, parses it, and reports "retrieved full text" has retrieved only the
title, journal, and author list. An article being readable on the PMC website does not establish that its XML is available through this API. The absence of a body is a retrieval limitation, not evidence about the article contents.

**Always confirm `<body>` exists before claiming you have full text.** Two ways, in order of
preference:

1. **Use `scripts/jats_to_text.py`**, which exits non-zero with `no <body> element` when the article
   is metadata-only and surfaces the publisher-restriction comment instead of dropping it.
2. **Fall back to Europe PMC** (`references/europepmc.md`), whose `fullTextXML` endpoint returns a
   clean **404** for the same article rather than a 200 with no body -- an honest failure is easier to
   handle than a plausible one.

If full text is unavailable, say so explicitly and offer the abstract (PubMed eFetch) or an OA copy
elsewhere (Unpaywall, CORE) rather than presenting `<front>` metadata as the article.

## Retired OA Web Service

The PMC OA Web Service (`oa.fcgi`) was retired on **2026-08-25**. Do not use it
as an availability preflight, retraction check, or source of FTP package links.
The old OA-package FTP workflow is no longer the supported retrieval path.
For a targeted paper, fetch via E-utilities, BioC, or Europe PMC and validate
that the response actually contains article text. For bulk access consult
[PMC Article Datasets](https://pmc.ncbi.nlm.nih.gov/tools/textmining/) and the
[PMC Cloud Service](https://pmc.ncbi.nlm.nih.gov/tools/cloud/).

Use the article's current license for reuse decisions. For retractions inspect
PubMed/publisher notices and Crossref update relationships; a missing OA copy
says nothing about retraction status.

## BioC API -- Structured Full Text

An alternative way to get full text in a structured passage format.

### Base URL

```
https://www.ncbi.nlm.nih.gov/research/bionlp/RESTful/pmcoa.cgi/
```

### Endpoint

```
GET /BioC_{format}/{id}/{encoding}
```

| Parameter | Values |
|-----------|--------|
| `format` | `json` or `xml` |
| `id` | PMID (e.g., `17299597`) or PMCID (e.g., `PMC7029759`) |
| `encoding` | `unicode` or `ascii` |

**Example:**
```
https://www.ncbi.nlm.nih.gov/research/bionlp/RESTful/pmcoa.cgi/BioC_json/PMC7029759/unicode
```

**Response structure (JSON):** a list of BioC collections. Read `[0].documents`, not a top-level `documents` object.
```json
[{
  "source": "PMC",
  "documents": [{
    "id": "PMC7029759",
    "infons": {"license": "...", "doi": "..."},
    "passages": [
      {
        "offset": 0,
        "infons": {"section_type": "TITLE"},
        "text": "Article title..."
      },
      {
        "offset": 42,
        "infons": {"section_type": "ABSTRACT"},
        "text": "Abstract text..."
      },
      {
        "offset": 500,
        "infons": {"section_type": "INTRO"},
        "text": "Introduction text..."
      }
    ]
  }]
}]
```

Section types: `TITLE`, `ABSTRACT`, `INTRO`, `METHODS`, `RESULTS`, `DISCUSS`, `CONCL`, `REF`, `SUPPL`, `FIG`, `TABLE`

**Coverage:** PMC Open Access and eligible Author Manuscript articles; not all PMC records. Do not use the count in the 2019 BioC paper as a current coverage total.

## PMC ID Converter API

Converts between PMID, PMCID, DOI, and Manuscript ID.

### Base URL

```
https://pmc.ncbi.nlm.nih.gov/tools/idconv/api/v1/articles/
```

### Parameters

| Parameter | Required | Description |
|-----------|----------|-------------|
| `ids` | Yes | Up to 200 comma-separated IDs, all of the same identifier type |
| `idtype` | No | `pmcid`, `pmid`, `mid`, `doi` (default: auto-detect) |
| `format` | No | `json`, `xml`, `csv`, `html` (default: xml) |
| `tool` | Recommended | Your application name |
| `email` | Recommended | Your contact email |

**Example:**
```
https://pmc.ncbi.nlm.nih.gov/tools/idconv/api/v1/articles/?ids=PMC7029759&format=json
```

**Response:**
```json
{
  "status": "ok",
  "records": [{
    "pmcid": "PMC7029759",
    "pmid": "32117569",
    "doi": "10.12688/f1000research.22211.2"
  }]
}
```

The JSON `pmid` may be numeric; normalize identifiers to strings before joining across APIs. Inspect per-record errors/availability as well as top-level `status`. Only returns related identifiers for articles that are in PMC. If an article is in PubMed but not PMC, no PMCID will be returned.

## Rate Limits

| Service | Limit |
|---------|-------|
| E-utilities (`db=pmc`) | 3/sec without key, 10/sec with key |
| BioC API | Serialize conservatively; an E-utilities API key does not establish a higher BioC quota |
| ID Converter | Follow general NCBI policy |

Include `tool` and `email` parameters on E-utility requests. Large batch jobs should run outside peak hours (Mon-Fri 5AM-9PM ET).

## Official sources reviewed 2026-09-30

- https://pmc.ncbi.nlm.nih.gov/tools/developers/
- https://pmc.ncbi.nlm.nih.gov/tools/oa-service/
- https://pmc.ncbi.nlm.nih.gov/tools/id-converter-api/
- https://www.ncbi.nlm.nih.gov/research/bionlp/APIs/BioC-PMC/
- https://pmc.ncbi.nlm.nih.gov/tools/textmining/

---

# File: references/pubmed.md

# PubMed (NCBI E-utilities)

PubMed provides citations, abstracts, and metadata for 37M+ biomedical and life science articles. It does NOT contain full text -- for that, use PMC.

## Base URL

```
https://eutils.ncbi.nlm.nih.gov/entrez/eutils/
```

## Authentication

- **API key optional** but recommended. Without: 3 req/sec. With: 10 req/sec.
- Pass as: `&api_key=YOUR_KEY`
- Also include `&tool=your_app_name&email=your@email.com` on all requests.

## Key Endpoints

### 1. eSearch -- Search and get PMIDs

```
GET /esearch.fcgi?db=pubmed&term={query}&retmode=json
```

| Parameter | Required | Default | Description |
|-----------|----------|---------|-------------|
| `db` | Yes | -- | `pubmed` |
| `term` | Yes | -- | Search query. Supports PubMed syntax: field tags `[AU]`, `[TI]`, `[TA]`, `[MH]` (MeSH), boolean AND/OR/NOT |
| `retmax` | No | 20 | Max PMIDs returned (max 10,000) |
| `retstart` | No | 0 | Pagination offset within the first 10,000 matching IDs |
| `retmode` | No | `xml` | `json` or `xml` |
| `rettype` | No | `uilist` | `uilist` (IDs) or `count` (count only) |
| `sort` | No | Set explicitly | `relevance`, `pub_date`, `Author`, `JournalName` |
| `datetype` | No | -- | `pdat` (publication), `mdat` (modification), `edat` (entrez) |
| `mindate` / `maxdate` | No | -- | Date range `YYYY/MM/DD` |
| `reldate` | No | -- | Items from last N days |
| `usehistory` | No | -- | `y` to return `WebEnv`/`query_key`; does not bypass the PubMed/PMC ESearch 10,000-ID cap |

**Large searches:** split the query into disjoint date intervals with fewer than 10,000 hits each, or use NCBI EDirect. Reconcile counts and deduplicate PMIDs across partitions; `retstart` alone cannot traverse a larger PubMed result.

**Example:**
```
https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=CRISPR+gene+therapy&retmode=json&retmax=5&sort=pub_date
```

**Response:**
```json
{
  "esearchresult": {
    "count": "224107",
    "retmax": "5",
    "retstart": "0",
    "idlist": ["39984857", "39984678", "39984543", "39984210", "39983901"]
  }
}
```

### 2. eSummary -- Get document summaries

```
GET /esummary.fcgi?db=pubmed&id={pmids}&retmode=json
```

| Parameter | Required | Description |
|-----------|----------|-------------|
| `db` | Yes | `pubmed` |
| `id` | Yes* | Comma-separated PMIDs; prefer POST above about 200 IDs. Alternatively supply `WebEnv` and `query_key` |
| `retmode` | No | `json` or `xml` |

**Example:**
```
https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=39984857,39984678&retmode=json
```

**Response fields:** `uid`, `pubdate`, `source` (journal), `authors`, `title`, `volume`, `issue`, `pages`, `fulljournalname`, `elocationid` (DOI), `articleids` (PMC, DOI, etc.), `pubtype`, `pmcrefcount`

### 3. eFetch -- Retrieve full records (abstracts, MEDLINE)

```
GET /efetch.fcgi?db=pubmed&id={pmids}&rettype={type}&retmode={mode}
```

| rettype | retmode | Returns |
|---------|---------|---------|
| *(omit)* | `xml` | Full PubMed XML (citation + abstract) |
| `medline` | `text` | MEDLINE format |
| `abstract` | `text` | Plain text abstract |
| `uilist` | `text` | PMID list |

**Example -- get abstracts as XML:**
```
https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=39984857&retmode=xml
```

Use POST for more than about 200 explicit IDs. The XML contains `<PubmedArticle>` with `<MedlineCitation>` (title, abstract, MeSH terms, authors) and `<PubmedData>` (article IDs, publication history).

### 4. eLink -- Find related articles

```
GET /elink.fcgi?dbfrom=pubmed&db=pubmed&id={pmid}&cmd=neighbor_score&retmode=json
```

For `cmd=neighbor_score`, read `linksets[].linksetdbs[].links[]` objects with `id` and `score` (confirmed in a public JSON response on 2026-09-30); relatedness is not a citation edge. `neighbor_score` is the documented scored-neighbor command.

## Search Syntax Tips

- **Field tags:** `aspirin[TI]` (title), `Smith J[AU]` (author), `Nature[TA]` (journal), `neoplasms[MH]` (MeSH heading)
- **Boolean:** `CRISPR AND (therapy OR treatment)`
- **Date range:** `2020/01/01:2024/12/31[PDAT]`
- **Publication type:** `review[PT]`, `clinical trial[PT]`
- **Organism:** `humans[MH]`, `mice[MH]`

## Rate Limits

- **3 requests/second** without API key
- **10 requests/second** with API key
- Include `tool` and `email` parameters on every request
- Large batch jobs should run outside peak hours (Mon-Fri 5AM-9PM ET)

## Error Format

```json
{"error": "API rate limit exceeded", "count": "11"}
```

HTTP 400 for bad requests, 429 for rate limiting.

## Official sources reviewed 2026-09-30

- https://www.ncbi.nlm.nih.gov/books/NBK25499/

---

# File: references/pubtator.md

# PubTator3

NCBI text-mined annotations on PubMed abstracts (and some PMC full text): genes,
diseases, chemicals, species, variants, and cell lines, plus typed relations.
Use it when the user wants *entities in a paper* or papers that mention a
normalized entity (`@CHEMICAL_remdesivir`), not when they want a citation list.

Europe PMC has a separate Annotations API. PubMed search
does not normalize "remdesivir" to a concept ID. PubTator3 APIs are **not** the
old PubTator / `CBBresearch` endpoints.

All figures below verified 2026-09-10.

## Base URL

```
https://www.ncbi.nlm.nih.gov/research/pubtator3-api
```

Docs: https://www.ncbi.nlm.nih.gov/research/pubtator3/api

## Authentication

None.

## Rate Limits

No more than **3 requests per second**. Serialize. For bulk annotation dumps use
the FTP site (`https://ftp.ncbi.nlm.nih.gov/pub/lu/PubTator3/`) rather than the
API.

## Key Endpoints

### 1. Resolve a mention to an entity ID

```
GET /entity/autocomplete/?query={text}&concept={type}&limit={n}
```

`concept` is optional (`chemical`, `disease`, `gene`, `species`, `variant`,
`cellline`).

```
GET /entity/autocomplete/?query=remdesivir&limit=3
```

Returns a JSON array. First hit (verified):

```json
{
  "_id": "@CHEMICAL_remdesivir",
  "biotype": "chemical",
  "db_id": "C000606551",
  "db": "ncbi_mesh",
  "name": "remdesivir"
}
```

Search with `_id` (`@CHEMICAL_remdesivir`), not the display name. Nearby
synonyms (`@CHEMICAL_GS_441524_triphosphate`) are different entities.

### 2. Search papers by text, entity, or relation

```
GET /search/?text={query}&page={n}
```

`text` may be free text, an `@TYPE_name` entity ID, a boolean combination, or a
relation:

```
@CHEMICAL_Doxorubicin AND @DISEASE_Neoplasms
relations:ANY|@CHEMICAL_Doxorubicin|@DISEASE_Neoplasms
relations:ANY|@CHEMICAL_Doxorubicin|DISEASE
```

```
GET /search/?text=@CHEMICAL_remdesivir
```

Verified: `count` 23295, `page_size` 10, `current` 1, `total_pages` 2330,
`results` length 10. First result `pmid` is an **integer** (`37711410`); `_id`
is a string. Page with `page` (1-based). There is no cursor.

Do not use this as a general PubMed replacement. Rank is entity-centric.

### 3. Export annotations for PMIDs

```
GET /publications/export/{format}?pmids={id,id}&full={true|false}
```

`format` is `pubtator`, `biocxml`, or `biocjson`. `full=true` (PMC full text)
works only for `biocxml` / `biocjson`.

```
GET /publications/export/biocjson?pmids=29355051
```

The JSON is **not** a bare BioC document. It is:

```json
{ "PubTator3": [ { "_id": "29355051|None", "id": "29355051", "passages": [...], "relations": [...] } ] }
```

Verified on PMID 29355051: one document, two passages, first passage has 5
annotations. An annotation looks like:

```json
{
  "infons": {
    "type": "Species",
    "database": "ncbi_taxonomy",
    "normalized_id": 112863,
    "biotype": "species"
  },
  "text": "Lycium barbarum",
  "locations": [{"offset": 14, "length": 15}]
}
```

Read `PubTator3[0].passages[].annotations`. A 200 with `"PubTator3": []` is
"no documents," not a transport success you can ignore.

### 4. Related entities

```
GET /relations?e1={entityId}&type={relation}&e2={entity_type}
```

Relation types include `treat`, `cause`, `interact`, `associate`,
`positive_correlate`, `negative_correlate`, `prevent`, `inhibit`, `stimulate`,
`drug_interact`, `cotreat`, `convert`, and `compare`. `e1` must be an autocomplete `_id`; `type` and `e2` are optional. Related entity types include gene, disease, chemical, and variant.

## Typical Workflow

1. Autocomplete the user's string → `@CHEMICAL_…` / `@DISEASE_…`.
2. Search with that ID (and a relation if they asked "what does X treat?").
3. Export `biocjson` for the PMIDs you will report, and list the annotations.
4. For the paper itself (abstract, OA PDF), go to PubMed / Europe PMC /
   Unpaywall. PubTator full-text annotations cover a subset; check returned passages before claiming full-text coverage.

## Failure Modes

| What you did | What happens | What to do |
|---|---|---|
| Parsed export JSON as BioC root | No `passages` at the top level | Descend into `PubTator3` |
| Searched `remdesivir` and treated hits as exact-chemical papers | Keyword search, not the concept | Autocomplete, then search `@CHEMICAL_remdesivir` |
| Called the old `pubtator-api` or `CBBresearch` URL | May still 200, but the contract changed | Use `pubtator3-api` |
| `full=true` with `format=pubtator` | No full text | Use `biocjson` or `biocxml` |
| Parallel fan-out | Easy to exceed 3 req/s | Serialize |

## Official sources reviewed 2026-09-30

- https://www.ncbi.nlm.nih.gov/research/pubtator3/api

---

## Source and license

From https://github.com/K-Dense-AI/scientific-agent-skills (commit cf1d86a15103), path `skills/paper-lookup/SKILL.md`. The text is upstream's. Changes: a space added between "!" and code (market format rule); references appended to this file; split into parts to fit the size limit ; a note added at the top.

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
