---
name: citation-management-more-3
description: "Part 4 of `citation-management`: references/pubmed_search.md, references/script_reference.md, references/search_strategies.md, assets/citation_checklist.md"
---

> This skill is in 4 parts: `citation-management`, `citation-management-more`, `citation-management-more-2`, `citation-management-more-3`.

---

# File: references/pubmed_search.md

# PubMed Search Guide

Comprehensive guide to searching PubMed for biomedical and life sciences literature, including MeSH terms, field tags, advanced search strategies, and E-utilities API usage.

## Overview

PubMed is the premier database for biomedical literature:
- **Coverage**: Biomedical citations, including MEDLINE records and online books
- **Scope**: Biomedical and life sciences
- **Sources**: MEDLINE, life science journals, online books
- **Authority**: Maintained by National Library of Medicine (NLM) / NCBI
- **Access**: Free, no account required
- **Updates**: Daily with new citations
- **Curation**: High-quality metadata, MeSH indexing

## Basic Search

### Simple Keyword Search

PubMed automatically maps terms to MeSH and searches multiple fields:

```
diabetes
CRISPR gene editing
Alzheimer's disease treatment
cancer immunotherapy
```

**Automatic Features**:
- Automatic MeSH mapping
- Plural/singular variants
- Abbreviation expansion
- Spell checking

### Exact Phrase Search

Use quotation marks for exact phrases:

```
"CRISPR-Cas9"
"systematic review"
"randomized controlled trial"
"machine learning"
```

## MeSH (Medical Subject Headings)

### What is MeSH?

MeSH is a controlled vocabulary thesaurus for indexing biomedical literature:
- **Hierarchical structure**: Organized in tree structures
- **Consistent indexing**: Same concept always tagged the same way
- **Comprehensive**: Covers diseases, drugs, anatomy, techniques, etc.
- **Indexing**: NLM assigns MeSH using automated indexing and curation; recent and non-MEDLINE records can lack MeSH

### Finding MeSH Terms

**MeSH Browser**: https://meshb.nlm.nih.gov/search

**Example**:
```
Search: "heart attack"
MeSH term: "Myocardial Infarction"
```

**In PubMed**:
1. Search with keyword
2. Open a relevant article record and inspect its MeSH terms when present
3. Confirm descriptors in the MeSH Browser
4. Combine descriptors with title/abstract synonyms

### Using MeSH in Searches

**Basic MeSH search**:
```
"Diabetes Mellitus"[MeSH]
"CRISPR-Cas Systems"[MeSH]
"Alzheimer Disease"[MeSH]
"Neoplasms"[MeSH]
```

**MeSH with subheadings**:
```
"Diabetes Mellitus/drug therapy"[MeSH]
"Neoplasms/genetics"[MeSH]
"Heart Failure/prevention and control"[MeSH]
```

**Common subheadings**:
- `/drug therapy`: Drug treatment
- `/diagnosis`: Diagnostic aspects
- `/genetics`: Genetic aspects
- `/epidemiology`: Occurrence and distribution
- `/prevention and control`: Prevention methods
- `/etiology`: Causes
- `/surgery`: Surgical treatment
- `/metabolism`: Metabolic aspects

### MeSH Explosion

By default, MeSH searches include narrower terms (explosion):

```
"Neoplasms"[MeSH]
# Includes: Breast Neoplasms, Lung Neoplasms, etc.
```

**Disable explosion** (exact term only):
```
"Neoplasms"[MeSH:NoExp]
```

### MeSH Major Topic

Search only where MeSH term is a major focus:

```
"Diabetes Mellitus"[MeSH Major Topic]
# Only papers where diabetes is main topic
```

## Field Tags

Field tags specify which part of the record to search.

### Common Field Tags

**Title and Abstract**:
```
cancer[Title]                    # In title only
treatment[Title/Abstract]        # In title or abstract
"machine learning"[Title/Abstract]
```

**Author**:
```
"Smith J"[Author]
"Doudna JA"[Author]
"Collins FS"[Author]
```

**Author - Full Name**:
```
"Smith, John"[Full Author Name]
```

**Journal**:
```
"Nature"[Journal]
"Science"[Journal]
"New England Journal of Medicine"[Journal]
"Nat Commun"[Journal]           # Abbreviated form
```

**Publication Date**:
```
2023[Publication Date]
2020:2024[Publication Date]      # Date range
2023/01/01:2023/12/31[Publication Date]
```

**Date Created**:
```
2023[Date - Create]              # When added to PubMed
```

**Publication Type**:
```
"Review"[Publication Type]
"Clinical Trial"[Publication Type]
"Meta-Analysis"[Publication Type]
"Randomized Controlled Trial"[Publication Type]
```

**Language**:
```
English[Language]
French[Language]
```

**DOI**:
```
10.1038/nature12345[DOI]
```

**PMID (PubMed ID)**:
```
12345678[PMID]
```

**Article ID**:
```
PMC1234567[PMC]                  # PubMed Central ID
```

### Less Common But Useful Tags

```
humans[MeSH Terms]               # Only human studies
animals[MeSH Terms]              # Only animal studies
"United States"[Place of Publication]
nih[Grant Number]                # NIH-funded research
"Female"[MeSH Terms]                    # Female subjects
"Aged, 80 and over"[MeSH Terms]        # Elderly subjects
```

## Boolean Operators

Combine search terms with Boolean logic.

### AND

Both terms must be present (default behavior):

```
diabetes AND treatment
"CRISPR-Cas9" AND "gene editing"
cancer AND immunotherapy AND "clinical trial"[Publication Type]
```

### OR

Either term must be present:

```
"heart attack" OR "myocardial infarction"
diabetes OR "diabetes mellitus"
CRISPR OR Cas9 OR "gene editing"
```

**Use case**: Synonyms and related terms

### NOT

Exclude terms:

```
cancer NOT review
diabetes NOT animal
"machine learning" NOT "deep learning"
```

**Caution**: May exclude relevant papers that mention both terms.

### Combining Operators

Use parentheses for complex logic:

```
(diabetes OR "diabetes mellitus") AND (treatment OR therapy)

("CRISPR" OR "gene editing") AND ("therapeutic" OR "therapy") 
  AND 2020:2024[Publication Date]

(cancer OR neoplasm) AND (immunotherapy OR "immune checkpoint inhibitor") 
  AND ("clinical trial"[Publication Type] OR "randomized controlled trial"[Publication Type])
```

## Advanced Search Builder

**Access**: https://pubmed.ncbi.nlm.nih.gov/advanced/

**Features**:
- Visual query builder
- Add multiple query boxes
- Select field tags from dropdowns
- Combine with AND/OR/NOT
- Preview results
- Shows final query string
- Save queries

**Workflow**:
1. Add search terms in separate boxes
2. Select field tags
3. Choose Boolean operators
4. Preview results
5. Refine as needed
6. Copy final query string
7. Use in scripts or save

**Example built query**:
```
#1: "Diabetes Mellitus, Type 2"[MeSH]
#2: "Metformin"[MeSH]
#3: "Clinical Trial"[Publication Type]
#4: 2020:2024[Publication Date]
#5: #1 AND #2 AND #3 AND #4
```

## Filters and Limits

### Article Types

```
"Review"[Publication Type]
"Systematic Review"[Publication Type]
"Meta-Analysis"[Publication Type]
"Clinical Trial"[Publication Type]
"Randomized Controlled Trial"[Publication Type]
"Case Reports"[Publication Type]
"Comparative Study"[Publication Type]
```

### Species

```
humans[MeSH Terms]
mice[MeSH Terms]
rats[MeSH Terms]
```

### Sex

```
"Female"[MeSH Terms]
"Male"[MeSH Terms]
```

### Age Groups

```
"Infant"[MeSH Terms]
"Child"[MeSH Terms]
"Adolescent"[MeSH Terms]
"Adult"[MeSH Terms]
"Aged"[MeSH Terms]
"Aged, 80 and over"[MeSH Terms]
```

### Text Availability

```
free full text[Filter]           # Free full-text available
```

### Journal Categories

```
"Journal Article"[Publication Type]
```

## E-utilities API

NCBI provides programmatic access via E-utilities (Entrez Programming Utilities).

### Overview

**Base URL**: `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/`

**Main Tools**:
- **ESearch**: Search and retrieve PMIDs
- **EFetch**: Retrieve full records
- **ESummary**: Retrieve document summaries
- **ELink**: Find related articles
- **EInfo**: Database statistics

**No API key required**, but recommended for:
- Higher rate limits (10/sec vs 3/sec)
- Better performance
- Identify your project

**Get API key**: https://www.ncbi.nlm.nih.gov/account/

### ESearch - Search PubMed

Retrieve PMIDs for a query. The 10,000 ceiling is a total query window, not
a per-page limit that cursor/history parameters bypass. Split larger searches
into disjoint date ranges and deduplicate, or use NCBI EDirect. See
[NCBI's PubMed update](https://ncbiinsights.ncbi.nlm.nih.gov/2021/10/05/updated-pubmed-api/).

**Endpoint**: `/esearch.fcgi`

**Parameters**:
- `db`: Database (pubmed)
- `term`: Search query
- `retmax`: Maximum results (default 20, max 10000)
- `retstart`: Zero-based offset within the first 10,000 matches; `retstart + retmax` cannot exceed 10,000
- `sort`: PubMed values include `relevance`, `pub_date`, `Author`, and `JournalName`
- `api_key`: Your API key (optional but recommended)

**Example URL**:
```
https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?
  db=pubmed&
  term=diabetes+AND+treatment&
  retmax=100&
  retmode=json&
  api_key=YOUR_API_KEY
```

**Illustrative response (two-record excerpt)**:
```json
{
  "esearchresult": {
    "count": "250000",
    "retmax": "100",
    "idlist": ["12345678", "12345679"]
  }
}
```

### EFetch - Retrieve Records

Get full metadata for PMIDs.

**Endpoint**: `/efetch.fcgi`

**Parameters**:
- `db`: Database (pubmed)
- `id`: Comma-separated PMIDs
- `retmode=xml`: Full PubMed XML (omit `rettype`); JSON is not a PubMed EFetch format
- `retmode=text&rettype=abstract` or `retmode=text&rettype=medline`: Text views
- `api_key`: Optional NCBI API key; `tool` and `email` identify the caller

**Example URL**:
```
https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?
  db=pubmed&
  id=12345678,12345679&
  retmode=xml&
  api_key=YOUR_API_KEY
```

**Response**: XML with complete metadata including:
- Title
- Authors (with affiliations)
- Abstract
- Journal
- Publication date
- DOI
- PMID, PMCID
- MeSH terms
- Keywords

### ESummary - Get Summaries

Lighter-weight alternative to EFetch.

**Example**:
```
https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?
  db=pubmed&
  id=12345678&
  retmode=json&
  api_key=YOUR_API_KEY
```

**Returns**: JSON `result.uids` plus records keyed by PMID; this is not ESearch's
`esearchresult` shape. This endpoint is an illustrative manual alternative; the
bundled search script uses ESearch and EFetch only.

### ELink - Find Related Articles

Find related articles or links to other databases.

**Example**:
```
https://eutils.ncbi.nlm.nih.gov/entrez/eutils/elink.fcgi?
  dbfrom=pubmed&
  db=pubmed&
  id=12345678&
  linkname=pubmed_pubmed_citedin&
  cmd=neighbor&
  retmode=xml
```

**Link types**:
- `pubmed_pubmed`: Related articles
- `pubmed_pubmed_citedin`: Papers citing this article
- `pubmed_pmc`: PMC full-text versions (set target `db=pmc`)
- `pubmed_protein`: Related protein records

ELink XML contains `LinkSet/LinkSetDb/Link/Id` when matching links exist; an
empty link set is valid. The cited-in relationship is not a complete citation
index. EInfo (`einfo.fcgi?db=pubmed&retmode=json`) reports database fields and
link names, not article records. These are illustrative manual API calls.

### Rate Limiting

**Without API key**:
- 3 requests per second
- Block if exceeded

**With API key**:
- 10 requests per second
- Better for programmatic access

**Best practice**:
```python
import time
time.sleep(0.34)  # ~3 requests/second
# or
time.sleep(0.11)  # ~10 requests/second with API key
```

### API Key Usage

**Get API key**:
1. Create NCBI account: https://www.ncbi.nlm.nih.gov/account/
2. Settings → API Key Management
3. Create new API key
4. Copy key

**Use in requests**:
```
&api_key=YOUR_API_KEY_HERE
```

**Store securely**:
```bash
# In environment variable
export NCBI_API_KEY="your_key_here"

# In script
import os
api_key = os.getenv('NCBI_API_KEY')
```

## Search Strategies

### Comprehensive Systematic Search

For systematic reviews and meta-analyses:

```
# 1. Identify key concepts
Concept 1: Diabetes
Concept 2: Treatment
Concept 3: Outcomes

# 2. Find MeSH terms and synonyms
Concept 1: "Diabetes Mellitus"[MeSH] OR diabetes OR diabetic
Concept 2: "Drug Therapy"[MeSH] OR treatment OR therapy OR medication
Concept 3: "Treatment Outcome"[MeSH] OR outcome OR efficacy OR effectiveness

# 3. Combine with AND
("Diabetes Mellitus"[MeSH] OR diabetes OR diabetic) 
  AND ("Drug Therapy"[MeSH] OR treatment OR therapy OR medication)
  AND ("Treatment Outcome"[MeSH] OR outcome OR efficacy OR effectiveness)

# 4. Add filters
AND 2015:2024[Publication Date]
AND ("Clinical Trial"[Publication Type] OR "Randomized Controlled Trial"[Publication Type])
AND English[Language]
AND humans[MeSH Terms]
```

### Finding Clinical Trials

```
# Specific disease + clinical trials
"Alzheimer Disease"[MeSH] 
  AND ("Clinical Trial"[Publication Type] 
       OR "Randomized Controlled Trial"[Publication Type])
  AND 2020:2024[Publication Date]

# Specific drug trials
"Metformin"[MeSH] 
  AND "Diabetes Mellitus, Type 2"[MeSH]
  AND "Randomized Controlled Trial"[Publication Type]
```

### Finding Reviews

```
# Systematic reviews on topic
"CRISPR-Cas Systems"[MeSH] 
  AND ("Systematic Review"[Publication Type] OR "Meta-Analysis"[Publication Type])

# Reviews in high-impact journals
cancer immunotherapy 
  AND "Review"[Publication Type]
  AND ("Nature"[Journal] OR "Science"[Journal] OR "Cell"[Journal])
```

### Finding Recent Papers

```
# Papers from last year
"machine learning"[Title/Abstract] 
  AND "drug discovery"[Title/Abstract]
  AND 2024[Publication Date]

# Recent papers in specific journal
"CRISPR"[Title/Abstract] 
  AND "Nature"[Journal]
  AND 2023:2024[Publication Date]
```

### Author Tracking

```
# Specific author's recent work
"Doudna JA"[Author] AND 2020:2024[Publication Date]

# Author + topic
"Church GM"[Author] AND "synthetic biology"[Title/Abstract]
```

### High-Quality Evidence

```
# Meta-analyses and systematic reviews
(diabetes OR "diabetes mellitus") 
  AND (treatment OR therapy)
  AND ("Meta-Analysis"[Publication Type] OR "Systematic Review"[Publication Type])

# RCTs only
cancer immunotherapy 
  AND "Randomized Controlled Trial"[Publication Type]
  AND 2020:2024[Publication Date]
```

## Script Integration

The bundled client fetches explicit PMIDs in batches of 200, checks each batch
for completeness, and refuses to export when any batch fails or includes
unsupported PubmedBookArticle records. It does not export the full PubMed XML.

### search_pubmed.py Usage

**Basic search**:
```bash
python scripts/search_pubmed.py "diabetes treatment"
```

**With MeSH terms**:
```bash
python scripts/search_pubmed.py \
  --query '"Diabetes Mellitus"[MeSH] AND "Drug Therapy"[MeSH]'
```

**Date range filter**:
```bash
python scripts/search_pubmed.py "CRISPR" \
  --date-start 2020-01-01 \
  --date-end 2024-12-31 \
  --limit 200
```

**Publication type filter**:
```bash
python scripts/search_pubmed.py "cancer immunotherapy" \
  --publication-types "Clinical Trial,Randomized Controlled Trial" \
  --limit 100
```

**Export to BibTeX**:
```bash
python scripts/search_pubmed.py "Alzheimer's disease" \
  --limit 100 \
  --format bibtex \
  --output alzheimers.bib
```

**Complex query from file**:
```bash
# Save complex query in query.txt
cat > query.txt << 'EOF'
("Diabetes Mellitus, Type 2"[MeSH] OR "diabetes"[Title/Abstract])
AND ("Metformin"[MeSH] OR "metformin"[Title/Abstract])
AND "Randomized Controlled Trial"[Publication Type]
AND 2015:2024[Publication Date]
AND English[Language]
EOF

# Run search
python scripts/search_pubmed.py --query-file query.txt --limit 500
```

### Batch Searches

```bash
# Search multiple topics
TOPICS=("diabetes treatment" "cancer immunotherapy" "CRISPR gene editing")

for topic in "${TOPICS[@]}"; do
  python scripts/search_pubmed.py "$topic" \
    --limit 100 \
    --output "${topic// /_}.json"
  sleep 1
done
```

### Extract Metadata

```bash
# Search returns PMIDs
python scripts/search_pubmed.py "topic" --output results.json

# Extract full metadata
python scripts/extract_metadata.py \
  --input results.json \
  --output references.bib
```

## Tips and Best Practices

### Search Construction

1. **Start with MeSH terms**:
   - Use MeSH Browser to find correct terms
   - More precise than keyword search
   - Combine with text words: not every PubMed record has MeSH indexing

2. **Include text word variants**:
   ```
   # Better coverage
   ("Diabetes Mellitus"[MeSH] OR diabetes OR diabetic)
   ```

3. **Use field tags appropriately**:
   - `[MeSH]` for standardized concepts
   - `[Title/Abstract]` for specific terms
   - `[Author]` for known authors
   - `[Journal]` for specific venues

4. **Build incrementally**:
   ```
   # Step 1: Basic search
   diabetes
   
   # Step 2: Add specificity
   "Diabetes Mellitus, Type 2"[MeSH]
   
   # Step 3: Add treatment
   "Diabetes Mellitus, Type 2"[MeSH] AND "Metformin"[MeSH]
   
   # Step 4: Add study type
   "Diabetes Mellitus, Type 2"[MeSH] AND "Metformin"[MeSH] 
     AND "Clinical Trial"[Publication Type]
   
   # Step 5: Add date range
   ... AND 2020:2024[Publication Date]
   ```

### Optimizing Results

1. **Too many results**: Add filters
   - Restrict publication type
   - Narrow date range
   - Add more specific MeSH terms
   - Use Major Topic: `[MeSH Major Topic]`

2. **Too few results**: Broaden search
   - Remove restrictive filters
   - Use OR for synonyms
   - Expand date range
   - Use MeSH explosion (default)

3. **Irrelevant results**: Refine terms
   - Use more specific MeSH terms
   - Add exclusions with NOT
   - Use Title field instead of all fields
   - Add MeSH subheadings

### Quality Control

1. **Document search strategy**:
   - Save exact query string
   - Record search date
   - Note number of results
   - Save filters used

2. **Export systematically**:
   - Use consistent file naming
   - Export to JSON for flexibility
   - Convert to BibTeX as needed
   - Keep original search results

3. **Validate retrieved citations**:
   ```bash
   python scripts/validate_citations.py pubmed_results.bib
   ```

### Staying Current

1. **Set up search alerts**:
   - PubMed → Save search
   - Receive email updates
   - Daily, weekly, or monthly

2. **Track specific journals**:
   ```
   "Nature"[Journal] AND CRISPR[Title]
   ```

3. **Follow key authors**:
   ```
   "Church GM"[Author]
   ```

## Common Issues and Solutions

### Issue: MeSH Term Not Found

**Solution**: 
- Check spelling
- Use MeSH Browser
- Try related terms
- Use text word search as fallback

### Issue: Zero Results

**Solution**:
- Remove filters
- Check query syntax
- Use OR for broader search
- Try synonyms

### Issue: Poor Quality Results

**Solution**:
- Add publication type filters
- Restrict to recent years
- Use MeSH Major Topic
- Filter by journal quality

### Issue: Duplicates from Different Sources

**Solution**:
```bash
python scripts/format_bibtex.py results.bib \
  --deduplicate \
  --output clean.bib
```

### Issue: API Rate Limiting

**Solution**:
- Get API key (increases limit to 10/sec)
- Add delays in scripts
- Process in batches
- Use off-peak hours

## Summary

PubMed provides authoritative biomedical literature search:

✓ **Curated content**: MeSH indexing, quality control  
✓ **Precise search**: Field tags, MeSH terms, filters  
✓ **Programmatic access**: E-utilities API  
✓ **Free access**: No subscription required  
✓ **Comprehensive**: 35M+ citations, daily updates  

Key strategies:
- Use MeSH terms for precise searching
- Combine with text words for comprehensive coverage
- Apply appropriate field tags
- Filter by publication type and date
- Use E-utilities API for automation
- Document search strategy for reproducibility

For broader coverage across disciplines, complement with Google Scholar.

---

# File: references/script_reference.md

# Bundled Script Reference

Purpose, arguments, and usage examples for each script in `scripts/`:
`search_openalex.py`, `search_pubmed.py`, `search_google_scholar.py`,
`extract_metadata.py`, `validate_citations.py`, `format_bibtex.py`, and
`doi_to_bibtex.py`.

`_common.py` is not a command. It holds the brace-aware BibTeX parser, the
entry renderer, the page-range normaliser, and the citation-key scheme that
every script above shares — which is what lets entries found through different
databases deduplicate against each other.

## Tools and Scripts

### search_openalex.py

Search OpenAlex across disciplines. Casual keyless use is supported; an optional account key raises the available budget.

**Features**:
- Keyless REST API with cursor pagination
- Year range and work-type filtering
- Sort by relevance or citation count
- Abstracts reconstructed from OpenAlex's inverted index
- Open-access status on every record
- Export to JSON or BibTeX

**Usage**:
```bash
# Basic search
python scripts/search_openalex.py "quantum computing"

# Most-cited work in a window
python scripts/search_openalex.py "quantum computing" \
  --year-start 2020 \
  --year-end 2024 \
  --limit 100 \
  --sort-by citations \
  --output quantum_papers.json

# Reviews only, straight to BibTeX
python scripts/search_openalex.py "CRISPR gene editing" \
  --type review \
  --limit 50 \
  --format bibtex \
  --output crispr_reviews.bib
```

Set `OPENALEX_API_KEY` for your account budget; it is sent in the Authorization header. `OPENALEX_EMAIL`/`--email` supplies optional contact information. The client uses the supported 100-record page limit and exits with an error if any requested page fails, preventing a partial bibliography from being reported as complete.

### search_google_scholar.py

Search Google Scholar and export results.

**Features**:
- Optional unofficial `scholarly` scraper; Google offers no bulk API
- Pagination support
- Year range filtering
- Export to JSON or BibTeX
- Citation count information

**Usage**:
```bash
# Basic search
python scripts/search_google_scholar.py "quantum computing"

# Advanced search with filters
python scripts/search_google_scholar.py "quantum computing" \
  --year-start 2020 \
  --year-end 2024 \
  --limit 100 \
  --sort-by citations \
  --output quantum_papers.json

# Export directly to BibTeX
python scripts/search_google_scholar.py "machine learning" \
  --limit 50 \
  --format bibtex \
  --output ml_papers.bib
```

`--sort-by citations` sorts only the retrieved sample; it is not a global
Google Scholar sort. Year bounds are passed to `scholarly.search_pubs`.
Blocked/failed searches return no bibliography.

### search_pubmed.py

Search PubMed using E-utilities API.

**Features**:
- Complex query support (MeSH, field tags, Boolean)
- Date range filtering
- Publication type filtering
- Batch retrieval with metadata
- Export to JSON or BibTeX

**Usage**:
```bash
# Simple keyword search
python scripts/search_pubmed.py "CRISPR gene editing"

# Complex query with filters
python scripts/search_pubmed.py \
  --query '"CRISPR-Cas Systems"[MeSH] AND "therapeutic"[Title/Abstract]' \
  --date-start 2020-01-01 \
  --date-end 2024-12-31 \
  --publication-types "Clinical Trial,Review" \
  --limit 200 \
  --output crispr_therapeutic.json

# Export to BibTeX
python scripts/search_pubmed.py "Alzheimer's disease" \
  --limit 100 \
  --format bibtex \
  --output alzheimers.bib
```

### extract_metadata.py

Extract available metadata from paper identifiers. Search JSON records need a
DOI, PMID, PMCID, arXiv ID, or article URL; raw OpenAlex IDs are not supported.

**Features**:
- Supports DOI, PMID, PMCID, arXiv ID, URL; identifier flags are repeatable
- Queries CrossRef, PubMed, arXiv APIs
- Handles multiple identifier types
- Batch processing from newline identifiers or bundled search JSON (`results`/`entries`)
- Outputs BibTeX or JSON; partial extraction exits 2 after explicitly reporting failures

**Usage**:
```bash
# Single DOI
python scripts/extract_metadata.py --doi 10.1038/s41586-021-03819-2

# Single PMID
python scripts/extract_metadata.py --pmid 34265844

# Single arXiv ID
python scripts/extract_metadata.py --arxiv 2103.14030

# From URL
python scripts/extract_metadata.py \
  --url "https://www.nature.com/articles/s41586-021-03819-2"

# Batch processing (file with one identifier per line)
python scripts/extract_metadata.py \
  --input paper_ids.txt \
  --output references.bib

# Different output formats
python scripts/extract_metadata.py \
  --doi 10.1038/nature12345 \
  --format json  # or bibtex
```

### validate_citations.py

Validate BibTeX entries for accuracy, completeness, citation count standard compliance, and manuscript integration.

**Features**:
- DOI registration checks via Crossref, DataCite, and resolver fallback; inconclusive lookups are warnings
- Required field checking
- Duplicate detection
- Format validation
- **Heuristic citation-count warnings** for named venues; only an explicit `--min-count` is enforced.
- **Mandatory post-writing checks** matching manuscript citations (Markdown or LaTeX) with defined BibTeX entries to detect unresolved/missing or unused references.
- Detailed reporting

**Usage**:
```bash
# Basic validation
python scripts/validate_citations.py references.bib

# Validate against a venue standard (e.g., Nature, NeurIPS, Literature Review)
python scripts/validate_citations.py references.bib --venue nature
python scripts/validate_citations.py references.bib --venue neurips
python scripts/validate_citations.py references.bib --venue review

# Validate with custom minimum citation count
python scripts/validate_citations.py references.bib --min-count 40

# Check references against a written manuscript file (detect missing or unused citations)
python scripts/validate_citations.py references.bib --manuscript paper.md

# Combined full validation
python scripts/validate_citations.py references.bib \
  --venue nature \
  --manuscript paper.md \
  --report validation_report.json \
  --verbose
```

### format_bibtex.py

Format and clean BibTeX files.

**Features**:
- Standardize formatting
- Sort entries (by key, year, author)
- Remove duplicates
- Validate syntax
- Fix common errors
- Enforce citation key conventions

**Usage**:
```bash
# Basic formatting
python scripts/format_bibtex.py references.bib

# Sort by year (newest first)
python scripts/format_bibtex.py references.bib \
  --sort year \
  --descending \
  --output sorted_refs.bib

# Remove duplicates
python scripts/format_bibtex.py references.bib \
  --deduplicate \
  --output clean_refs.bib

# Complete cleanup
python scripts/format_bibtex.py references.bib \
  --rekey \
  --deduplicate \
  --sort year \
  --output final_refs.bib
```

### doi_to_bibtex.py

Quick DOI to BibTeX conversion.

**Features**:
- Fast single DOI conversion
- Batch processing from newline identifiers or bundled search JSON (`results`/`entries`)
- Outputs BibTeX or JSON; partial extraction exits 2 after explicitly reporting failures
- Clipboard piping using a separate OS utility (for example `pbcopy`)

**Usage**:
```bash
# Single DOI
python scripts/doi_to_bibtex.py 10.1038/s41586-021-03819-2

# Multiple DOIs
python scripts/doi_to_bibtex.py \
  10.1038/nature12345 \
  10.1126/science.abc1234 \
  10.1016/j.cell.2023.01.001

# From file (one DOI per line)
python scripts/doi_to_bibtex.py --input dois.txt --output references.bib

# Copy to clipboard (macOS; use xclip on Linux)
python scripts/doi_to_bibtex.py 10.1038/nature12345 | pbcopy
```

---

# File: references/search_strategies.md

# Search Strategies

Google Scholar and PubMed query construction: operators, field tags, MeSH terms,
date and publication-type filters, and worked query examples.

## Search Strategies

### Google Scholar Best Practices

Use [Google Scholar's documented search controls](https://scholar.google.com/intl/en/scholar/help.html):
quoted titles/phrases, `author:`, exclusion terms, and the Advanced Search
publication/title/date fields. Use year controls or script arguments rather
than `2020..2024`; Scholar does not offer a global `sort:citations` operator.
Citation counts reflect age, field, and database coverage; they are discovery
signals, not evidence-quality thresholds.

```bash
# Find recent reviews; examples are illustrative searches.
python scripts/search_google_scholar.py 'CRISPR review' --year-start 2023 --year-end 2024

# Author and topic
python scripts/search_google_scholar.py 'author:Church "synthetic biology"'

# Citation sorting applies only to the retrieved sample.
python scripts/search_google_scholar.py '"deep learning"' \
  --year-start 2012 --year-end 2015 --sort-by citations --limit 50
```

For global citation-count ordering over API search matches, use the bundled
OpenAlex client (`--sort-by citations`); document the different database coverage.

### PubMed Best Practices

**Using MeSH Terms**:
MeSH (Medical Subject Headings) provides controlled vocabulary for precise searching.

1. **Find MeSH terms** at https://meshb.nlm.nih.gov/search
2. **Use in queries**: `"Diabetes Mellitus, Type 2"[MeSH]`
3. **Combine with keywords** for comprehensive coverage

**Field Tags**:
```
[Title]              # Search in title only
[Title/Abstract]     # Search in title or abstract
[Author]             # Search by author name
[Journal]            # Search specific journal
[Publication Date]   # Date range
[Publication Type]   # Article type
[MeSH]              # MeSH term
```

**Building Complex Queries**:
```bash
# Clinical trials on diabetes treatment published recently
"Diabetes Mellitus, Type 2"[MeSH] AND "Drug Therapy"[MeSH] 
AND "Clinical Trial"[Publication Type] AND 2020:2024[Publication Date]

# Reviews on CRISPR in specific journal
"CRISPR-Cas Systems"[MeSH] AND "Nature"[Journal] AND "Review"[Publication Type]

# Specific author's recent work
"Smith AB"[Author] AND cancer[Title/Abstract] AND 2022:2024[Publication Date]
```

**E-utilities for Automation**:
The bundled PubMed script uses ESearch and EFetch. Other E-utilities are documented
manual alternatives:
- **ESearch**: Search and retrieve PMIDs
- **EFetch**: Retrieve full metadata
- **ESummary**: Get summary information
- **ELink**: Find related articles

See `references/pubmed_search.md` for complete API documentation.

---

# File: assets/citation_checklist.md

# Citation Quality Checklist

Use this checklist to ensure your citations are accurate, complete, and properly formatted before final submission.

## Pre-Submission Checklist

### ✓ Metadata Accuracy

- [ ] All author names are correct and properly formatted
- [ ] Article titles match the actual publication
- [ ] Journal/conference names are complete (not abbreviated unless required)
- [ ] Publication years are accurate
- [ ] Volume and issue numbers are correct
- [ ] Page ranges are accurate

### ✓ Required Fields

- [ ] All @article entries have: author, title, journal, year
- [ ] All @book entries have: author/editor, title, publisher, year
- [ ] All @inproceedings entries have: author, title, booktitle, year
- [ ] Modern papers (2000+) include DOI when available
- [ ] All entries have unique citation keys

### ✓ DOI Verification

- [ ] All DOIs are properly formatted (10.XXXX/...)
- [ ] DOIs resolve correctly to the article
- [ ] No DOI prefix in the BibTeX field (no "doi:" or "https://doi.org/")
- [ ] Metadata from CrossRef matches your BibTeX entry
- [ ] Run: `python scripts/validate_citations.py references.bib --check-dois`

### ✓ Formatting Consistency

- [ ] Page ranges use double hyphen (--) not single (-)
- [ ] No "pp." prefix in pages field
- [ ] Author names use "and" separator (not semicolon or ampersand)
- [ ] Capitalization protected in titles ({AlphaFold}, {CRISPR}, etc.)
- [ ] Month names use standard abbreviations if included
- [ ] Citation keys follow consistent format

### ✓ Duplicate Detection

- [ ] No duplicate DOIs in bibliography
- [ ] No duplicate citation keys
- [ ] No near-duplicate titles
- [ ] Preprints updated to published versions when available
- [ ] Run: `python scripts/validate_citations.py references.bib`

### ✓ Special Characters

- [ ] Accented characters properly formatted (e.g., {\"u} for ü)
- [ ] Mathematical symbols use LaTeX commands
- [ ] Chemical formulas properly formatted
- [ ] No unescaped special characters (%, &, $, #, etc.)

### ✓ BibTeX Syntax

- [ ] All entries have balanced braces {}
- [ ] Fields are separated by commas (a trailing comma is valid)
- [ ] Valid entry types (@article, @book, etc.)
- [ ] Run: `python scripts/validate_citations.py references.bib`

### ✓ File Organization

- [ ] Bibliography sorted in logical order (by year, author, or key)
- [ ] Consistent formatting throughout
- [ ] No formatting inconsistencies between entries
- [ ] Run: `python scripts/format_bibtex.py references.bib --sort year`

## Automated Validation

### Step 1: Format and Clean

```bash
python scripts/format_bibtex.py references.bib \
  --deduplicate \
  --sort year \
  --descending \
  --output clean_references.bib
```

**What this does**:
- Removes duplicates
- Standardizes formatting
- Fixes common issues (page ranges, DOI format, etc.)
- Sorts by year (newest first)

### Step 2: Validate

```bash
python scripts/validate_citations.py clean_references.bib \
  --check-dois \
  --report validation_report.json \
  --verbose
```

**What this does**:
- Checks required fields
- Checks DOI registration; investigate `doi_unverified` warnings separately
- Detects duplicates
- Validates syntax
- Generates detailed report

### Step 3: Review Report

```bash
cat validation_report.json
```

**Address any**:
- **Errors**: Must fix (missing fields, broken DOIs, syntax errors)
- **Warnings**: Should fix (missing recommended fields, formatting issues)
- **Duplicates**: Remove or consolidate

### Step 4: Final Check

```bash
python scripts/validate_citations.py clean_references.bib --verbose
```

**Goal**: Zero errors, minimal warnings

## Manual Review Checklist

### Critical Citations (Top 10-20 Most Important)

For your most important citations, manually verify:

- [ ] Visit DOI link and confirm it's the correct article
- [ ] Check author names against the actual publication
- [ ] Verify year matches publication date
- [ ] Confirm journal/conference name is correct
- [ ] Check that volume/pages match

### Common Issues to Watch For

**Missing Information**:
- [ ] No DOI for papers published after 2000
- [ ] Missing volume or page numbers for journal articles
- [ ] Missing publisher for books
- [ ] Missing conference location for proceedings

**Formatting Errors**:
- [ ] Single hyphen in page ranges (123-145 → 123--145)
- [ ] Ampersands in author lists (Smith & Jones → Smith and Jones)
- [ ] Unprotected acronyms in titles (DNA → {DNA})
- [ ] DOI includes URL prefix (https://doi.org/10.xxx → 10.xxx)

**Metadata Mismatches**:
- [ ] Author names differ from publication
- [ ] Year is online-first instead of print publication
- [ ] Journal name abbreviated when it should be full
- [ ] Volume/issue numbers swapped

**Duplicates**:
- [ ] Same paper cited with different citation keys
- [ ] Preprint and published version both cited
- [ ] Conference paper and journal version both cited

## Field-Specific Checks

### Biomedical Sciences

- [ ] PubMed Central ID (PMCID) included when available
- [ ] MeSH terms appropriate (if using)
- [ ] Clinical trial registration number included (if applicable)
- [ ] All references to treatments/drugs accurately cited

### Computer Science

- [ ] arXiv ID included for preprints
- [ ] Conference proceedings properly cited (not just "NeurIPS")
- [ ] Software/dataset citations include version numbers
- [ ] GitHub links stable and permanent

### General Sciences

- [ ] Data availability statements properly cited
- [ ] Retracted papers identified and removed
- [ ] Preprints checked for published versions
- [ ] Supplementary materials referenced if critical

## Final Pre-Submission Steps

### 1 Week Before Submission

- [ ] Run full validation with DOI checking
- [ ] Fix all errors and critical warnings
- [ ] Manually verify top 10-20 most important citations
- [ ] Check for any retracted papers

### 3 Days Before Submission

- [ ] Re-run validation after any manual edits
- [ ] Ensure all in-text citations have corresponding bibliography entries
- [ ] Ensure all bibliography entries are cited in text
- [ ] Check citation style matches journal requirements

### 1 Day Before Submission

- [ ] Final validation check
- [ ] LaTeX compilation successful with no warnings
- [ ] PDF renders all citations correctly
- [ ] Bibliography appears in correct format
- [ ] No placeholder citations (Smith et al. XXXX)

### Submission Day

- [ ] One final validation run
- [ ] No last-minute edits without re-validation
- [ ] Bibliography file included in submission package
- [ ] Figures/tables referenced in text match bibliography

## Quality Metrics

### Excellent Bibliography

- ✓ Assigned DOIs included; DOI-less publications explicitly verified
- ✓ Zero validation errors
- ✓ Zero missing required fields
- ✓ Zero broken DOIs
- ✓ Zero duplicates
- ✓ Consistent formatting throughout
- ✓ All citations manually spot-checked

### Acceptable Bibliography

- ✓ Available DOI metadata checked against authoritative records
- ✓ Zero high-severity errors
- ✓ Minor warnings only (e.g., missing recommended fields)
- ✓ Key citations manually verified
- ✓ Compilation succeeds without errors

### Needs Improvement

- ✗ Missing DOIs for recent papers
- ✗ High-severity validation errors
- ✗ Broken or incorrect DOIs
- ✗ Duplicate entries
- ✗ Inconsistent formatting
- ✗ Compilation warnings or errors

## Emergency Fixes

If you discover issues at the last minute:

### Broken DOI

```bash
# Find correct DOI
# Option 1: Search CrossRef
# https://www.crossref.org/

# Option 2: Search on publisher website
# Option 3: Google Scholar

# Re-extract metadata
python scripts/extract_metadata.py --doi CORRECT_DOI
```

### Missing Information

```bash
# Extract from DOI
python scripts/extract_metadata.py --doi 10.xxxx/yyyy

# Or from PMID (biomedical)
python scripts/extract_metadata.py --pmid 12345678

# Or from arXiv
python scripts/extract_metadata.py --arxiv 2103.12345
```

### Duplicate Entries

```bash
# Auto-remove duplicates
python scripts/format_bibtex.py references.bib \
  --deduplicate \
  --output fixed_references.bib
```

### Formatting Errors

```bash
# Auto-fix common issues
python scripts/format_bibtex.py references.bib \
  --output fixed_references.bib

# Then validate
python scripts/validate_citations.py fixed_references.bib
```

## Long-Term Best Practices

### During Research

- [ ] Add citations to bibliography file as you find them
- [ ] Extract metadata immediately using DOI
- [ ] Validate after every 10-20 additions
- [ ] Keep bibliography file under version control

### During Writing

- [ ] Cite as you write
- [ ] Use consistent citation keys
- [ ] Don't delay adding references
- [ ] Validate weekly

### Before Submission

- [ ] Allow 2-3 days for citation cleanup
- [ ] Don't wait until the last day
- [ ] Automate what you can
- [ ] Manually verify critical citations

## Tool Quick Reference

### Extract Metadata

```bash
# From DOI
python scripts/doi_to_bibtex.py 10.1038/nature12345

# From multiple sources
python scripts/extract_metadata.py \
  --doi 10.1038/nature12345 \
  --pmid 12345678 \
  --arxiv 2103.12345 \
  --output references.bib
```

### Validate

```bash
# Basic validation
python scripts/validate_citations.py references.bib

# With DOI checking (slow but thorough)
python scripts/validate_citations.py references.bib --check-dois

# Generate report
python scripts/validate_citations.py references.bib \
  --report validation.json \
  --verbose
```

### Format and Clean

```bash
# Format and fix issues
python scripts/format_bibtex.py references.bib

# Remove duplicates and sort
python scripts/format_bibtex.py references.bib \
  --deduplicate \
  --sort year \
  --descending \
  --output clean_refs.bib
```

## Summary

**Minimum Requirements**:
1. Run `format_bibtex.py --deduplicate`
2. Run `validate_citations.py`
3. Fix all errors
4. Compile successfully

**Recommended**:
1. Format, deduplicate, and sort
2. Validate with `--check-dois`
3. Fix all errors and warnings
4. Manually verify top citations
5. Re-validate after fixes

**Best Practice**:
1. Validate throughout research process
2. Use automated tools consistently
3. Keep bibliography clean and organized
4. Document any special cases
5. Final validation 1-3 days before submission

**Remember**: Citation errors reflect poorly on your scholarship. Taking time to ensure accuracy is worthwhile!

---

## Source and license

From https://github.com/K-Dense-AI/scientific-agent-skills (commit cf1d86a15103), path `skills/citation-management/SKILL.md`. The text is upstream's. Changes: references appended to this file; split into parts to fit the size limit ; a note added at the top.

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
