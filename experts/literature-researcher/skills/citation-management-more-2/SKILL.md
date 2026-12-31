---
name: citation-management-more-2
description: "Part 3 of `citation-management`: references/google_scholar_search.md, references/metadata_extraction.md"
---

> This skill is in 4 parts: `citation-management`, `citation-management-more`, `citation-management-more-2`, `citation-management-more-3`.

---

# File: references/google_scholar_search.md

# Google Scholar Search Guide

Comprehensive guide to searching Google Scholar for academic papers, including advanced search operators, filtering strategies, and metadata extraction.

## Overview

Google Scholar provides the most comprehensive coverage of academic literature across all disciplines:
- **Coverage**: Broad scholarly discovery; Google does not publish a complete current index count
- **Scope**: All academic disciplines
- **Content types**: Journal articles, books, theses, conference papers, preprints, patents, court opinions
- **Citation tracking**: "Cited by" links for forward citation tracking
- **Accessibility**: Free to use, no account required

## Basic Search

### Simple Keyword Search

Search for papers containing specific terms anywhere in the document (title, abstract, full text):

```
CRISPR gene editing
machine learning protein folding
climate change impact agriculture
quantum computing algorithms
```

**Tips**:
- Use specific technical terms
- Include key acronyms and abbreviations
- Start broad, then refine
- Check spelling of technical terms

### Exact Phrase Search

Use quotation marks to search for exact phrases:

```
"deep learning"
"CRISPR-Cas9"
"systematic review"
"randomized controlled trial"
```

**When to use**:
- Technical terms that must appear together
- Proper names
- Specific methodologies
- Exact titles

## Advanced Search Operators

### Author Search

Find papers by specific authors:

```
author:LeCun
author:"Geoffrey Hinton"
author:Church synthetic biology
```

**Variations**:
- Single last name: `author:Smith`
- Full name in quotes: `author:"Jane Smith"`
- Author + topic: `author:Doudna CRISPR`

**Tips**:
- Authors may publish under different name variations
- Try with and without middle initials
- Consider name changes (marriage, etc.)
- Use quotation marks for full names

### Title Search

Search only in article titles:

```
intitle:transformer
intitle:"attention mechanism"
intitle:review climate change
```

**Use cases**:
- Finding papers specifically about a topic
- More precise than full-text search
- Reduces irrelevant results
- Good for finding reviews or methods

### Publication Search

Use the Advanced Search window's publication field for a journal or conference.
The official help does not document `source:` as a stable public API operator;
verify the resulting venue manually. Title and date constraints are also
available in Advanced Search.

### Exclusion Operator

Exclude terms from results:

```
machine learning -survey
CRISPR -patent
climate change -news
deep learning -tutorial -review
```

**Common exclusions**:
- `-survey`: Exclude survey papers
- `-review`: Exclude review articles
- `-patent`: Exclude patents
- `-book`: Exclude books
- `-news`: Exclude news articles
- `-tutorial`: Exclude tutorials

### OR Operator

Search for papers containing any of multiple terms:

```
"machine learning" OR "deep learning"
CRISPR OR "gene editing"
"climate change" OR "global warming"
```

**Best practices**:
- OR must be uppercase
- Combine synonyms
- Include acronyms and spelled-out versions
- Use with exact phrases

### Wildcard Search

Use asterisk (*) as wildcard for unknown words:

```
"machine * learning"
"CRISPR * editing"
"* neural network"
```

**Note**: Limited wildcard support in Google Scholar compared to other databases.

## Advanced Filtering

### Year Range

Filter by publication year:

**Using interface**:
- Click "Since [year]" on left sidebar
- Select custom range

**Using search operators**:
```
# Not directly in search query
# Use interface or URL parameters
```

**In script**:
```bash
python scripts/search_google_scholar.py "quantum computing" \
  --year-start 2020 \
  --year-end 2024
```

### Sorting Options

**By relevance** (default):
- Google's algorithm determines relevance
- Considers citations, author reputation, publication venue
- Generally good for most searches

**By date**:
- Most recent papers first
- Good for fast-moving fields
- May miss highly cited older papers
- Click "Sort by date" in interface

**By citation count** (local sort of the retrieved sample, not a Scholar-wide sort):
```bash
python scripts/search_google_scholar.py "transformers" \
  --sort-by citations \
  --limit 50
```

### Language Filtering

**In interface**:
- Settings → Languages
- Select preferred languages

Language preferences depend on the user settings; do not assume an English-only default.

## Search Strategies

### Finding Seminal Papers

Identify highly influential papers in a field:

1. **Search by topic** with broad terms
2. **Inspect citation counts within the retrieved sample**
3. **Look for review articles** for comprehensive overviews
4. **Check publication dates** for foundational vs recent work

**Example**:
```
"generative adversarial networks"
# Inspect the returned sample; use citation chaining to find earlier work
```

### Finding Recent Work

Stay current with latest research:

1. **Search by topic**
2. **Filter to recent years** (last 1-2 years)
3. **Sort by date** for newest first
4. **Set up alerts** for ongoing tracking

**Example**:
```bash
python scripts/search_google_scholar.py "AlphaFold protein structure" \
  --year-start 2023 \
  --year-end 2024 \
  --limit 50
```

### Finding Review Articles

Get comprehensive overviews of a field:

```
intitle:review "machine learning"
"systematic review" CRISPR
intitle:survey "natural language processing"
```

**Indicators**:
- "review", "survey", "perspective" in title
- Often highly cited
- Published in review journals (Nature Reviews, Trends, etc.)
- Comprehensive reference lists

### Citation Chain Search

**Forward citations** (papers citing a key paper):
1. Find seminal paper
2. Click "Cited by X"
3. See all papers that cite it
4. Identify how field has developed

**Backward citations** (references in a key paper):
1. Find recent review or important paper
2. Check its reference list
3. Identify foundational work
4. Trace development of ideas

**Example workflow**:
```
# Find original transformer paper
"Attention is all you need" author:Vaswani

# Check "Cited by 120,000+"
# See evolution: BERT, GPT, T5, etc.

# Check references in original paper
# Find RNN, LSTM, attention mechanism origins
```

### Comprehensive Literature Search

For thorough coverage (e.g., systematic reviews):

1. **Generate synonym list**:
   - Main terms + alternatives
   - Acronyms + spelled out
   - US vs UK spelling

2. **Use OR operators**:
   ```
   ("machine learning" OR "deep learning" OR "neural networks")
   ```

3. **Combine multiple concepts**:
   ```
   ("machine learning" OR "deep learning") ("drug discovery" OR "drug development")
   ```

4. **Search without date filters** initially:
   - Get total landscape
   - Filter later if too many results

5. **Export results** for systematic analysis:
   ```bash
   python scripts/search_google_scholar.py \
     '"machine learning" OR "deep learning" drug discovery' \
     --limit 500 \
     --output comprehensive_search.json
   ```

## Extracting Citation Information

### From Google Scholar Results Page

Each result shows:
- **Title**: Paper title (linked to full text if available)
- **Authors**: Author list (often truncated)
- **Source**: Journal/conference, year, publisher
- **Cited by**: Number of citations + link to citing papers
- **Related articles**: Link to similar papers
- **All versions**: Different versions of the same paper

### Export Options

**Manual export**:
1. Click "Cite" under paper
2. Select BibTeX format
3. Copy citation

**Limitations**:
- One paper at a time
- Manual process
- Time-consuming for many papers

**Automated export** (using script):
```bash
# Search and export to BibTeX
python scripts/search_google_scholar.py "quantum computing" \
  --limit 50 \
  --format bibtex \
  --output quantum_papers.bib
```

### Metadata Available

From Google Scholar you can typically extract:
- Title
- Authors (may be incomplete)
- Year
- Source (journal/conference)
- Citation count
- Link to full text (when available)
- Link to PDF (when available)

**Note**: Metadata quality varies:
- Some fields may be missing
- Author names may be incomplete
- Need to verify with DOI lookup for accuracy

## Rate Limiting and Access

### Rate Limits

Google Scholar has rate limiting to prevent automated scraping:

**Symptoms of rate limiting**:
- CAPTCHA challenges
- Temporary IP blocks
- 429 "Too Many Requests" errors

**Best practices**:
1. **Add delays between requests**: 2-5 seconds minimum
2. **Limit query volume**: Don't search hundreds of queries rapidly
3. **Treat `scholarly` as an unofficial scraper**, not a supported Google API
4. **Stop on blocking** and use OpenAlex or PubMed for bulk work
5. Respect robots.txt; Google does not provide bulk record access

**In our scripts**:
```python
# Automatic rate limiting built in
time.sleep(random.uniform(2, 5))  # Client pacing, not a guaranteed safe quota
```

### Ethical Considerations

**DO**:
- Respect rate limits
- Use reasonable delays
- Cache results (don't re-query)
- Use official APIs when available
- Attribute data properly

**DON'T**:
- Scrape aggressively
- Use multiple IPs to bypass limits
- Violate terms of service
- Burden servers unnecessarily
- Use data commercially without permission

### Institutional Access

**Benefits of institutional access**:
- Access to full-text PDFs through library subscriptions
- Better download capabilities
- Integration with library systems
- Link resolver to full text

**Setup**:
- Google Scholar → Settings → Library links
- Add your institution
- Links appear in search results

## Tips and Best Practices

### Search Optimization

1. **Start simple, then refine**:
   ```
   # Too specific initially
   intitle:"deep learning" intitle:review
   # Publication and years: use Advanced Search controls
   
   # Better approach
   deep learning review
   # Review results
   # Add title, publication, and year controls as needed
   ```

2. **Use multiple search strategies**:
   - Keyword search
   - Author search for known experts
   - Citation chaining from key papers
   - Source search in top journals

3. **Check spelling and variations**:
   - Color vs colour
   - Optimization vs optimisation
   - Tumor vs tumour
   - Try common misspellings if few results

4. **Combine operators strategically**:
   ```
   # Good combination
   author:Church intitle:"synthetic biology"
   # Apply 2015-2024 using the year controls
   
   # Find reviews by specific author on topic in recent years
   ```

### Result Evaluation

1. **Check citation counts**:
   - High citations indicate influence
   - Recent papers may have low citations but be important
   - Citation counts vary by field

2. **Verify publication venue**:
   - Peer-reviewed journals vs preprints
   - Conference proceedings
   - Book chapters
   - Technical reports

3. **Check for full text access**:
   - [PDF] link on right side
   - "All X versions" may have open access version
   - Check institutional access
   - Try author's website or ResearchGate

4. **Look for review articles**:
   - Comprehensive overviews
   - Good starting point for new topics
   - Extensive reference lists

### Managing Results

1. **Use citation manager integration**:
   - Export to BibTeX
   - Import to Zotero, Mendeley, EndNote
   - Maintain organized library

2. **Set up alerts** for ongoing research:
   - Google Scholar → Alerts
   - Get emails for new papers matching query
   - Track specific authors or topics

3. **Create collections**:
   - Save papers to Google Scholar Library
   - Organize by project or topic
   - Add labels and notes

4. **Export systematically**:
   ```bash
   # Save search results for later analysis
   python scripts/search_google_scholar.py "your topic" \
     --output topic_papers.json
   
   # Can re-process later without re-searching
   python scripts/extract_metadata.py \
     --input topic_papers.json \
     --output topic_refs.bib
   ```

## Advanced Techniques

### Boolean Logic Combinations

Combine multiple operators for precise searches:

```
# Highly cited reviews on specific topic by known authors
intitle:review "machine learning" ("drug discovery" OR "drug development")
author:Horvath OR author:Bengio
# Apply 2020-2024 using the year controls

# Method papers excluding reviews
intitle:method "protein folding" -review -survey

# Papers in top journals only
CRISPR
# Use Advanced Search publication and date controls; inspect actual venue
```

### Finding Open Access Papers

```
# Search with generic terms
machine learning

# Filter by "All versions" which often includes preprints
# Look for green [PDF] links (often open access)
# Check arXiv, bioRxiv versions
```

**In script**: the Scholar client has no open-access filter, but each result
carries an `eprint_url` when a free copy exists, so filter the JSON:

```bash
python scripts/search_google_scholar.py "topic" --output papers.json
python -c "import json;d=json.load(open('papers.json'));print(json.dumps([r for r in d['results'] if r['eprint_url']],indent=2))" > open_access_papers.json
```

OpenAlex exposes this directly as a field:

```bash
python scripts/search_openalex.py "topic" --output papers.json   # each result has is_open_access
```

### Tracking Research Impact

**For a specific paper**:
1. Find the paper
2. Click "Cited by X"
3. Analyze citing papers:
   - How is it being used?
   - What fields cite it?
   - Recent vs older citations?

**For an author**:
1. Search `author:LastName`
2. Check h-index and i10-index
3. View citation history graph
4. Identify most influential papers

**For a topic**:
1. Search topic
2. Sort by citations
3. Identify seminal papers (highly cited, older)
4. Check recent highly-cited papers (emerging important work)

### Finding Preprints and Early Work

```
# arXiv papers
site:arxiv.org "deep learning"

# bioRxiv papers
site:biorxiv.org CRISPR

# All preprint servers
("arxiv" OR "biorxiv" OR "medrxiv") your topic
```

**Note**: Preprints are not peer-reviewed. Always check if published version exists.

## Common Issues and Solutions

### Too Many Results

**Problem**: Search returns 100,000+ results, overwhelming.

**Solutions**:
1. Add more specific terms
2. Use `intitle:` to search only titles
3. Filter by recent years
4. Add exclusions (e.g., `-review`)
5. Search within specific journals

### Too Few Results

**Problem**: Search returns 0-10 results, suspiciously few.

**Solutions**:
1. Remove restrictive operators
2. Try synonyms and related terms
3. Check spelling
4. Broaden year range
5. Use OR for alternative terms

### Irrelevant Results

**Problem**: Results don't match intent.

**Solutions**:
1. Use exact phrases with quotes
2. Add more specific context terms
3. Use `intitle:` for title-only search
4. Exclude common irrelevant terms
5. Combine multiple specific terms

### CAPTCHA or Rate Limiting

**Problem**: Google Scholar shows CAPTCHA or blocks access.

**Solutions**:
1. Wait several minutes before continuing
2. Reduce query frequency
3. Use longer delays in scripts (5-10 seconds)
4. Stop automated requests and switch to an official metadata API
5. Consider using institutional access

### Missing Metadata

**Problem**: Author names, year, or venue missing from results.

**Solutions**:
1. Click through to see full details
2. Check "All versions" for better metadata
3. Look up by DOI if available
4. Extract metadata from CrossRef/PubMed instead
5. Manually verify from paper PDF

### Duplicate Results

**Problem**: Same paper appears multiple times.

**Solutions**:
1. Click "All X versions" to see consolidated view
2. Choose version with best metadata
3. Use deduplication in post-processing:
   ```bash
   python scripts/format_bibtex.py results.bib \
     --deduplicate \
     --output clean_results.bib
   ```

## Integration with Scripts

### search_google_scholar.py Usage

**Basic search**:
```bash
python scripts/search_google_scholar.py "machine learning drug discovery"
```

**With year filter**:
```bash
python scripts/search_google_scholar.py "CRISPR" \
  --year-start 2020 \
  --year-end 2024 \
  --limit 100
```

**Sort by citations**:
```bash
python scripts/search_google_scholar.py "transformers" \
  --sort-by citations \
  --limit 50
```

**Export to BibTeX**:
```bash
python scripts/search_google_scholar.py "quantum computing" \
  --format bibtex \
  --output quantum.bib
```

**Export to JSON for later processing**:
```bash
python scripts/search_google_scholar.py "topic" \
  --format json \
  --output results.json

# Later: extract full metadata
python scripts/extract_metadata.py \
  --input results.json \
  --output references.bib
```

### Batch Searching

For multiple topics:

```bash
# Create file with search queries (queries.txt)
# One query per line

# Search each query
while read query; do
  python scripts/search_google_scholar.py "$query" \
    --limit 50 \
    --output "${query// /_}.json"
  sleep 10  # Delay between queries
done < queries.txt
```

## Summary

Google Scholar is the most comprehensive academic search engine, providing:

✓ **Broad coverage**: All disciplines, 100M+ documents  
✓ **Free access**: No account or subscription required  
✓ **Citation tracking**: "Cited by" for impact analysis  
✓ **Multiple formats**: Articles, books, theses, patents  
✓ **Full-text search**: Not just abstracts  

Key strategies:
- Use advanced operators for precision
- Combine author, title, source searches
- Track citations for impact
- Export systematically to citation manager
- Respect rate limits and access policies
- Verify metadata with CrossRef/PubMed

For biomedical research, complement with PubMed for MeSH terms and curated metadata.


Reviewed sources: [Google Scholar Help](https://scholar.google.com/intl/en/scholar/help.html), [scholarly search_pubs API](https://scholarly.readthedocs.io/en/stable/scholarly_user.html). Searches are illustrative; this refresh did not scrape Scholar or test proxy services.

---

# File: references/metadata_extraction.md

# Metadata Extraction Guide

Comprehensive guide to extracting accurate citation metadata from DOIs, PMIDs, arXiv IDs, and URLs using various APIs and services.

## Overview

Accurate metadata is essential for proper citations. This guide covers:
- Identifying paper identifiers (DOI, PMID, arXiv ID)
- Querying metadata APIs (CrossRef, PubMed, arXiv, DataCite)
- Required BibTeX fields by entry type
- Handling edge cases and special situations
- Validating extracted metadata

## Paper Identifiers

### DOI (Digital Object Identifier)

**Format**: `10.XXXX/suffix`

**Examples**:
```
10.1038/s41586-021-03819-2    # Nature article
10.1126/science.aam9317       # Science article
10.1016/j.cell.2023.01.001    # Cell article
10.1371/journal.pone.0123456  # PLOS ONE article
```

**Properties**:
- Permanent identifier
- Most reliable for metadata
- Resolves to current location
- Publisher-assigned

**Where to find**:
- First page of article
- Article webpage
- CrossRef, Google Scholar, PubMed
- Usually prominent on publisher site

### PMID (PubMed ID)

**Format**: 8-digit number (typically)

**Examples**:
```
34265844
28445112
35476778
```

**Properties**:
- Specific to PubMed database
- Biomedical literature only
- Assigned by NCBI
- Permanent identifier

**Where to find**:
- PubMed search results
- Article page on PubMed
- Often in article PDF footer
- PMC (PubMed Central) pages

### PMCID (PubMed Central ID)

**Format**: PMC followed by numbers

**Examples**:
```
PMC8287551
PMC7456789
```

**Properties**:
- Free full-text articles in PMC
- Subset of PubMed articles
- Open access or author manuscripts

### arXiv ID

**Format**: YYMM.NNNNN or archive/YYMMNNN

**Examples**:
```
2103.14030        # New format (since 2007)
2401.12345        # 2024 submission
arXiv:hep-th/9901001  # Old format
```

**Properties**:
- Preprints (not peer-reviewed)
- Physics, math, CS, q-bio, etc.
- Version tracking (v1, v2, etc.)
- Free, open access

**Where to find**:
- arXiv.org
- Often cited before publication
- Paper PDF header

### Other Identifiers

**ISBN** (Books):
```
978-0-12-345678-9
0-123-45678-9
```

**arXiv category**:
```
cs.LG    # Computer Science - Machine Learning
q-bio.QM # Quantitative Biology - Quantitative Methods
math.ST  # Mathematics - Statistics
```

## Metadata APIs

### CrossRef API

**Primary source for DOIs** - Most comprehensive metadata for journal articles.

**Base URL**: `https://api.crossref.org/works/`

**No API key required**. Identify your application with `User-Agent`; add your
own contact email as `mailto` for the polite pool. Single-record requests are
limited to 5/s public or 10/s polite; list queries to 1/s or 3/s respectively.
Read response rate/concurrency headers and back off on 429. See the current
[Crossref limits](https://community.crossref.org/t/refining-rest-api-limits-for-improved-stability-and-reliability/16137).

#### Basic DOI Lookup

**Request**:
```
GET https://api.crossref.org/works/10.1038/s41586-021-03819-2
```

**Response** (simplified):
```json
{
  "message": {
    "DOI": "10.1038/s41586-021-03819-2",
    "title": ["Article title here"],
    "author": [
      {"given": "John", "family": "Smith"},
      {"given": "Jane", "family": "Doe"}
    ],
    "container-title": ["Nature"],
    "volume": "595",
    "issue": "7865",
    "page": "123-128",
    "published-print": {"date-parts": [[2021, 7, 1]]},
    "publisher": "Springer Nature",
    "type": "journal-article",
    "ISSN": ["0028-0836"]
  }
}
```

#### Fields Available

**Identity/type fields**:
- `DOI`: Digital Object Identifier
- `title`: Article title (array; may be absent or empty)
- `type`: Content type (journal-article, book-chapter, etc.)

**Usually present**:
- `author`: Array of author objects
- `container-title`: Journal/book title
- `published-print`, `published-online`, `published`, or `issued`: Publication date (do not substitute registration/deposit dates)
- `volume`, `issue`, `page`: Publication details
- `publisher`: Publisher name

**Sometimes present**:
- `abstract`: Article abstract
- `subject`: Subject categories
- `ISSN`: Journal ISSN
- `ISBN`: Book ISBN
- `reference`: Reference list
- `is-referenced-by-count`: Citation count

#### Content Types

CrossRef `type` field values:
- `journal-article`: Journal articles
- `book-chapter`: Book chapters
- `book`: Books
- `proceedings-article`: Conference papers
- `posted-content`: Preprints
- `dataset`: Research datasets
- `report`: Technical reports
- `dissertation`: Theses/dissertations

### PubMed E-utilities API

**Specialized for biomedical literature** - Curated metadata with MeSH terms.

**Base URL**: `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/`

**API key recommended** (free):
- Higher rate limits
- Better performance

#### PMID to Metadata

**Step 1: EFetch for full record**

```
GET https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?
  db=pubmed&
  id=34265844&
  retmode=xml&
  api_key=YOUR_KEY
```

**Response**: XML with comprehensive metadata

**Step 2: Parse XML**

Key fields:
```xml
<PubmedArticle>
  <MedlineCitation>
    <PMID>34265844</PMID>
    <Article>
      <ArticleTitle>Title here</ArticleTitle>
      <AuthorList>
        <Author><LastName>Smith</LastName><ForeName>John</ForeName></Author>
      </AuthorList>
      <Journal>
        <Title>Nature</Title>
        <JournalIssue>
          <Volume>595</Volume>
          <Issue>7865</Issue>
          <PubDate><Year>2021</Year></PubDate>
        </JournalIssue>
      </Journal>
      <Pagination><MedlinePgn>123-128</MedlinePgn></Pagination>
      <Abstract><AbstractText>Abstract text here</AbstractText></Abstract>
    </Article>
  </MedlineCitation>
  <PubmedData>
    <ArticleIdList>
      <ArticleId IdType="doi">10.1038/s41586-021-03819-2</ArticleId>
      <ArticleId IdType="pmc">PMC8287551</ArticleId>
    </ArticleIdList>
  </PubmedData>
</PubmedArticle>
```

#### Unique PubMed Fields

**MeSH Terms**: Controlled vocabulary
```xml
<MeshHeadingList>
  <MeshHeading>
    <DescriptorName UI="D003920">Diabetes Mellitus</DescriptorName>
  </MeshHeading>
</MeshHeadingList>
```

**Publication Types**:
```xml
<PublicationTypeList>
  <PublicationType UI="D016428">Journal Article</PublicationType>
  <PublicationType UI="D016449">Randomized Controlled Trial</PublicationType>
</PublicationTypeList>
```

**Grant Information**:
```xml
<GrantList>
  <Grant>
    <GrantID>R01-123456</GrantID>
    <Agency>NIAID NIH HHS</Agency>
    <Country>United States</Country>
  </Grant>
</GrantList>
```

### arXiv API

**Preprints in physics, math, CS, q-bio** - Free, open access.

**Base URL**: `https://export.arxiv.org/api/query`

**No API key required**

#### arXiv ID to Metadata

**Request**:
```
GET https://export.arxiv.org/api/query?id_list=1706.03762
```

**Response**: Atom XML

```xml
<!-- Illustrative response shape; namespaces are declared on the feed. -->
<entry>
  <id>http://arxiv.org/abs/1706.03762v7</id>
  <title>Attention Is All You Need</title>
  <author><name>Ashish Vaswani</name></author>
  <!-- Additional authors omitted in this schematic, never omit them in a citation. -->
  <published>2017-06-12T17:57:34Z</published>
  <summary>Abstract text...</summary>
  <category term="cs.CL" scheme="http://arxiv.org/schemas/atom"/>
</entry>
```

#### Key Fields

- `id`: arXiv URL
- `title`: Preprint title
- `author`: Author list
- `published`: First version date
- `updated`: Latest version date
- `summary`: Abstract
- `arxiv:doi`: Optional DOI; verify its registration metadata before calling it a journal version
- `arxiv:journal_ref`: Journal reference if published
- `category`: arXiv categories

#### Version Tracking

arXiv tracks versions:
- `v1`: Initial submission
- `v2`, `v3`, etc.: Revisions

**Always check** for a journal version using publisher metadata and `arxiv:journal_ref`.
A DOI alone does not prove peer review. The script preserves an explicit `vN`
identifier; an unversioned request retrieves the current version. Make at most
one request every three seconds over one connection across all your workers.
The script enforces this interval within one extractor instance and rejects
Atom error entries even when the transport returns HTTP 200.

### DataCite API

**Research datasets, software, other outputs** - Assigns DOIs to non-traditional scholarly works.

**Base URL**: `https://api.datacite.org/dois/`

**Similar to CrossRef** but for datasets, software, code, etc.

**Request**:
```
GET https://api.datacite.org/dois/10.5281/zenodo.1234567
```

**Response**: JSON:API object at `data.attributes`, including `titles`, `creators`,
`publicationYear`, and `types`; this is not Crossref's `message` schema. A public
GET needs no credentials and retrieves findable records. A missing DataCite or
Crossref record does not prove a DOI is invalid: other agencies register DOIs.

`extract_metadata.py --doi` currently reads Crossref records only. For DataCite
DOIs use `doi_to_bibtex.py` (DOI content negotiation); `validate_citations.py`
also checks DataCite after a Crossref 404. See the
[DataCite singleton guide](https://support.datacite.org/docs/api-get-doi).

### PMC ID conversion

`extract_metadata.py --pmcid PMC7611378` uses
`GET https://pmc.ncbi.nlm.nih.gov/tools/idconv/api/v1/articles/` with `ids`,
`format=json`, `tool`, and optional `email`. It reads `records[0].pmid` (which
may be numeric), then uses PubMed; if no PMID exists, it tries the returned DOI.
Only articles present in PMC can be mapped. The service accepts up to 200 IDs
of the same type per call, without pagination; this helper sends one ID.

This active [ID converter](https://pmc.ncbi.nlm.nih.gov/tools/id-converter-api/)
is separate from the retired PMC OA Web Service.

## Required BibTeX Fields

### @article (Journal Articles)

**Required**:
- `author`: Author names
- `title`: Article title
- `journal`: Journal name
- `year`: Publication year

**Optional but recommended**:
- `volume`: Volume number
- `number`: Issue number
- `pages`: Page range (e.g., 123--145)
- `doi`: Digital Object Identifier
- `url`: URL if no DOI
- `month`: Publication month

**Example**:
```bibtex
@article{Smith2024,
  author  = {Smith, John and Doe, Jane},
  title   = {Novel Approach to Protein Folding},
  journal = {Nature},
  year    = {2024},
  volume  = {625},
  number  = {8001},
  pages   = {123--145},
  doi     = {10.1038/nature12345}
}
```

### @book (Books)

**Required**:
- `author` or `editor`: Author(s) or editor(s)
- `title`: Book title
- `publisher`: Publisher name
- `year`: Publication year

**Optional but recommended**:
- `edition`: Edition number (if not first)
- `address`: Publisher location
- `isbn`: ISBN
- `url`: URL
- `series`: Series name

**Example**:
```bibtex
@book{Kumar2021,
  author    = {Kumar, Vinay and Abbas, Abul K. and Aster, Jon C.},
  title     = {Robbins and Cotran Pathologic Basis of Disease},
  publisher = {Elsevier},
  year      = {2021},
  edition   = {10},
  isbn      = {978-0-323-53113-9}
}
```

### @inproceedings (Conference Papers)

**Required**:
- `author`: Author names
- `title`: Paper title
- `booktitle`: Conference/proceedings name
- `year`: Year

**Optional but recommended**:
- `pages`: Page range
- `organization`: Organizing body
- `publisher`: Publisher
- `address`: Conference location
- `month`: Conference month
- `doi`: DOI if available

**Example**:
```bibtex
@inproceedings{Vaswani2017,
  author    = {Vaswani, Ashish and Shazeer, Noam and others},
  title     = {Attention is All You Need},
  booktitle = {Advances in Neural Information Processing Systems},
  year      = {2017},
  pages     = {5998--6008},
  volume    = {30}
}
```

### @incollection (Book Chapters)

**Required**:
- `author`: Chapter author(s)
- `title`: Chapter title
- `booktitle`: Book title
- `publisher`: Publisher name
- `year`: Publication year

**Optional but recommended**:
- `editor`: Book editor(s)
- `pages`: Chapter page range
- `chapter`: Chapter number
- `edition`: Edition
- `address`: Publisher location

**Example**:
```bibtex
@incollection{Brown2020,
  author    = {Brown, Peter O. and Botstein, David},
  title     = {Exploring the New World of the Genome with {DNA} Microarrays},
  booktitle = {DNA Microarrays: A Molecular Cloning Manual},
  editor    = {Eisen, Michael B. and Brown, Patrick O.},
  publisher = {Cold Spring Harbor Laboratory Press},
  year      = {2020},
  pages     = {1--45}
}
```

### @phdthesis (Dissertations)

**Required**:
- `author`: Author name
- `title`: Thesis title
- `school`: Institution
- `year`: Year

**Optional**:
- `type`: Type (e.g., "PhD dissertation")
- `address`: Institution location
- `month`: Month
- `url`: URL

**Example**:
```bibtex
@phdthesis{Johnson2023,
  author = {Johnson, Mary L.},
  title  = {Novel Approaches to Cancer Immunotherapy},
  school = {Stanford University},
  year   = {2023},
  type   = {{PhD} dissertation}
}
```

### @misc (Preprints, Software, Datasets)

**Required**:
- `author`: Author(s)
- `title`: Title
- `year`: Year

**For preprints, add**:
- `howpublished`: Repository (e.g., "bioRxiv")
- `doi`: Preprint DOI
- `note`: Preprint ID

**Example (preprint)**:
```bibtex
@misc{Zhang2024,
  author       = {Zhang, Yi and Chen, Li and Wang, Hui},
  title        = {Novel Therapeutic Targets in Alzheimer's Disease},
  year         = {2024},
  howpublished = {bioRxiv},
  doi          = {10.1101/2024.01.001},
  note         = {Preprint}
}
```

**Example (software)**:
```bibtex
@misc{AlphaFold2021,
  author       = {DeepMind},
  title        = {{AlphaFold} Protein Structure Database},
  year         = {2021},
  howpublished = {Software},
  url          = {https://alphafold.ebi.ac.uk/},
  doi          = {10.5281/zenodo.5123456}
}
```

## Extraction Workflows

### From DOI

**Best practice** - Most reliable source:

```bash
# Single DOI
python scripts/extract_metadata.py --doi 10.1038/s41586-021-03819-2

# Multiple DOIs
python scripts/extract_metadata.py \
  --doi 10.1038/nature12345 \
  --doi 10.1126/science.abc1234 \
  --output refs.bib
```

**Process**:
1. Query CrossRef API with DOI
2. Parse JSON response
3. Extract required fields
4. Determine entry type (@article, @book, etc.)
5. Format as BibTeX
6. Validate completeness

### From PMID

**For biomedical literature**:

```bash
# Single PMID
python scripts/extract_metadata.py --pmid 34265844

# Multiple PMIDs
python scripts/extract_metadata.py \
  --pmid 34265844 \
  --pmid 28445112 \
  --output refs.bib
```

**Process**:
1. Query PubMed EFetch with PMID
2. Parse XML response
3. Extract citation fields (the bundled extractor does not retain MeSH terms)
4. Check for DOI in response
5. If DOI exists, optionally query CrossRef for additional metadata
6. Format as BibTeX

### From arXiv ID

**For preprints**:

```bash
python scripts/extract_metadata.py --arxiv 2103.14030
```

**Process**:
1. Query arXiv API with ID
2. Parse Atom XML response
3. Inspect journal reference and DOI for a possible published version
4. If verified as published: explicitly re-extract publisher metadata by DOI
5. If not published: Use preprint metadata
6. Format as @misc with preprint note

**Important**: Always check if preprint has been published!

### From URL

**When you only have URL**:

```bash
python scripts/extract_metadata.py \
  --url "https://www.nature.com/articles/s41586-021-03819-2"
```

**Process**:
1. Parse URL to extract identifier
2. Identify type (DOI, PMID, arXiv)
3. Extract identifier from URL
4. Query appropriate API
5. Format as BibTeX

**URL patterns**:
```
# DOI URLs
https://doi.org/10.1038/nature12345
https://dx.doi.org/10.1126/science.abc123
https://www.nature.com/articles/s41586-021-03819-2

# PubMed URLs
https://pubmed.ncbi.nlm.nih.gov/34265844/
https://www.ncbi.nlm.nih.gov/pubmed/34265844

# arXiv URLs
https://arxiv.org/abs/2103.14030
https://arxiv.org/pdf/2103.14030.pdf
```

### Batch Processing

**From file with mixed identifiers**:

```bash
# Create file with one identifier per line
# identifiers.txt:
#   10.1038/nature12345
#   34265844
#   2103.14030
#   https://doi.org/10.1126/science.abc123

python scripts/extract_metadata.py \
  --input identifiers.txt \
  --output references.bib
```

**Process**:
- Script auto-detects identifier type
- Queries appropriate API
- Combines all into single BibTeX file
- Handles errors gracefully

## Special Cases and Edge Cases

### Preprints Later Published

**Issue**: Preprint cited, but journal version now available.

**Solution**:
1. Check arXiv metadata for DOI field
2. Verify the DOI points to a published version before replacing the preprint
3. Update citation to journal article
4. Note preprint version in comments if needed

**Example**:
```bibtex
% Example publisher citation; do not infer an arXiv-to-DOI mapping from this template.
% Published as:
@article{Jumper2021,
  author  = {Jumper, John and Evans, Richard and others},
  title   = {Highly Accurate Protein Structure Prediction with {AlphaFold}},
  journal = {Nature},
  year    = {2021},
  volume  = {596},
  pages   = {583--589},
  doi     = {10.1038/s41586-021-03819-2}
}
```

### Multiple Authors (et al.)

**Issue**: Many authors (10+).

**BibTeX practice**:
- Preserve the complete author list from the verified source.
- Let the bibliography style truncate display names; use `and others` only when the source or style requires it.

**Example**:
```bibtex
@article{LargeCollaboration2024,
  author = {First, Author and Second, Author and Third, Author and others},
  ...
}
```

### Author Name Variations

**Issue**: Authors publish under different name formats.

**Standardization**:
```
# Common variations
John Smith
John A. Smith
John Andrew Smith
J. A. Smith
Smith, J.
Smith, J. A.

# BibTeX format (recommended)
author = {Smith, John A.}
```

**Extraction preference**:
1. Use full name if available
2. Include middle initial if available
3. Format: Last, First Middle

### No DOI Available

**Issue**: Older papers or books without DOIs.

**Solutions**:
1. Use PMID if available (biomedical)
2. Use ISBN for books
3. Use URL to stable source
4. Include full publication details

**Example**:
```bibtex
@article{OldPaper1995,
  author  = {Author, Name},
  title   = {Title Here},
  journal = {Journal Name},
  year    = {1995},
  volume  = {123},
  pages   = {45--67},
  url     = {https://stable-url-here},
  note    = {PMID: 12345678}
}
```

### Conference Papers vs Journal Articles

**Issue**: Same work published in both.

**Best practice**:
- Cite journal version if both available
- Journal version is archival
- Conference version for timeliness

**If citing conference**:
```bibtex
@inproceedings{Smith2024conf,
  author    = {Smith, John},
  title     = {Title},
  booktitle = {Proceedings of NeurIPS 2024},
  year      = {2024}
}
```

**If citing journal**:
```bibtex
@article{Smith2024journal,
  author  = {Smith, John},
  title   = {Title},
  journal = {Journal of Machine Learning Research},
  year    = {2024}
}
```

### Book Chapters vs Edited Collections

**Extract correctly**:
- Chapter: Use `@incollection`
- Whole book: Use `@book`
- Book editor: List in `editor` field
- Chapter author: List in `author` field

### Datasets and Software

**Use @misc** with appropriate fields:

```bibtex
@misc{DatasetName2024,
  author       = {Author, Name},
  title        = {Dataset Title},
  year         = {2024},
  howpublished = {Zenodo},
  doi          = {10.5281/zenodo.123456},
  note         = {Version 1.2}
}
```

## Validation After Extraction

Always validate extracted metadata:

```bash
python scripts/validate_citations.py extracted_refs.bib
```

**Check**:
- All required fields present
- DOI resolves correctly
- Author names formatted consistently
- Year is reasonable (4 digits)
- Journal/publisher names correct
- Page ranges use -- not -
- Special characters handled properly

## Best Practices

### 1. Prefer DOI When Available

DOIs provide:
- Permanent identifier
- Best metadata source
- Publisher-verified information
- Resolvable link

### 2. Verify Automatically Extracted Metadata

Spot-check:
- Author names match publication
- Title matches (including capitalization)
- Year is correct
- Journal name is complete

### 3. Handle Special Characters

**LaTeX special characters**:
- Protect capitalization: `{AlphaFold}`
- Handle accents: `M{\"u}ller` or use Unicode
- Chemical formulas: `H$_2$O` or `\ce{H2O}`

### 4. Use Consistent Citation Keys

**Convention**: `FirstAuthorYEARkeyword`
```
Smith2024protein
Doe2023machine
Johnson2024cancer
```

### 5. Include DOI for Modern Papers

Include a DOI when one has been assigned; publication year does not guarantee one:
```bibtex
doi = {10.1038/nature12345}
```

### 6. Document Source

For non-standard sources, add note:
```bibtex
note = {Preprint, not peer-reviewed}
note = {Technical report}
note = {Dataset accompanying [citation]}
```

## Summary

Metadata extraction workflow:

1. **Identify**: Determine identifier type (DOI, PMID, arXiv, URL)
2. **Query**: Use appropriate API (CrossRef, PubMed, arXiv)
3. **Extract**: Parse response for required fields
4. **Format**: Create properly formatted BibTeX entry
5. **Validate**: Check completeness and accuracy
6. **Verify**: Spot-check critical citations

**Use scripts** to automate:
- `extract_metadata.py`: Universal extractor
- `doi_to_bibtex.py`: Quick DOI conversion
- `validate_citations.py`: Verify accuracy

**Always validate** extracted metadata before final submission!

---

## Source and license

From https://github.com/K-Dense-AI/scientific-agent-skills (commit cf1d86a15103), path `skills/citation-management/SKILL.md`. The text is upstream's. Changes: references appended to this file; split into parts to fit the size limit ; a note added at the top.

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
