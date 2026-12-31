---
name: deck-page-design
description: "How each slide is laid out and checked: hierarchy, spacing, type, charts and tables. Use while making or re-laying out slides."
---

> Files the text links to are included below or in the other parts, under "File: <path>"; read that section instead of opening a path.

# Executor Flat and Shared Core

Quick Mode takes constraints from the request and active context. Guided Mode uses `design_spec.md` and its compiled `spec_lock.md`. Executor owns canvas decisions and every unrestricted dimension (§2).

## Executor Reference Bundle

Before P01, load the resident bundle in **one parallel batch**. Reuse files already in active context.

| Scope | Read |
|---|---|
| Page contract | `executor-base.md`, [`shared-standards-core.md`](./shared-standards-core.md), [`semantic-svg.md`](./semantic-svg.md), [`image-layout-patterns.md`](./image-layout-patterns.md) |
| Native vocabulary | [`preset-shape-vocabulary.md`](./preset-shape-vocabulary.md), [`chart-vocabulary.md`](../templates/charts/chart-vocabulary.md), [`table-vocabulary.md`](../templates/tables/table-vocabulary.md), [`icons/README.md`](../templates/icons/README.md) |
| Selected leaves | Confirmed or selected `modes/<id>.md` and `visual-styles/<id>.md`, including exact custom references. Apply [open exploration](./visual-styles/_index.md) §3 when style is free. |

Add [`executor-structured.md`](./executor-structured.md) and [`pptx-structure-interface.md`](./pptx-structure-interface.md) for structured pages. Load [`surface-archetypes.md`](./surface-archetypes.md) on non-slide, custom, or cross-format runs (including fresh-session resume). Load [`executor-notes.md`](./executor-notes.md) when authoring or validating enabled notes. Consult specialists under §1.3 on demand.

**Calibration** — Run `python3 "${SKILL_DIR}/scripts/text_measure.py" calibrate "<project_path>" --role "NAME:FAMILY:SIZE" [...]` once before P01, repeating `--role` for the active type scale. Use `--outline` instead when Guided Mode locks both families and sizes. Estimate by role thereafter. Never measure per page or phrase or trim wording to satisfy an estimate.

---

## 1. Page Expression Core

### 1.1 Direct Native SVG

**Serial main-agent authoring** — Author every slide serially in presentation order into `<project_path>/svg_output/` (`01_*.svg` … `NN_*.svg`), starting from its own [`Composition`](./plan-core.md) §4.1, comparing it with the preceding slide and adapting it to the actual evidence. Hand-write raw native SVG for typographic, diagram and simple-frame pages. Never delegate slide authoring to parallel subagents or generate pages with a generic template loop. Structured templates and Image to PPTX retain their own fidelity contracts.

**Recalled studies & shaped photo spreads (`svg_slide.py`)** — Whenever a cover, section divider or photo-led page adopts a recalled composition study (`s.study()`) or a shaped/curved/multi-window photo arrangement (`s.photo_groups(...)`: `wall`, `fan`, `bow`, `seam`, `slant`, `poster`, shared-curve clips), or needs scripted multi-node connector snapping, materialize it directly via a short per-page `svg_slide.py` script rather than simplifying the chosen silhouette back into hand-drawn rectangles (or copy exact `clips` paths from `composition_recall.py --catalog ... --page N --frame ...`). Run `python3 "${SKILL_DIR}/scripts/svg_slide.py" describe` and `describe photo` once before the first scripted slide, keep one bespoke function per scripted page, and preserve any existing script structure:

```python
study = s.study("<handle>")  # accepts preview handles ("studio:<page>", "C<NNN>", "B<NNN>") or (catalog, page=N, frame=box)
study.photos("hero.jpg", group="views", focal=(0.5, 0.5))  # or files, ids=[...], focals=[...], morph_staging=True
# study.texts / study.pictures expose the study's reading-order boxes for placing native copy
# Overview -> zoom callout on one source: view = g.photo_view(box, "hero.jpg"); view.detail(g2, inset, region, max_upscale=2.5)
# Device mockup & bindable connectors: g.device_frame(x, y, w, h, "ui.png", kind="laptop|browser|phone|tablet"); g.connect("src", "dst", style="elbow")
```

### 1.2 Visual Craft & Editorial Discipline

- **Composition** — Give balanced and presentation pages one primary claim. Show mechanisms for explanations, options and trade-offs for decisions, worked examples for teaching. What can viewers infer at first glance? Follow the subject, sight line or comparison axis with type, texture and labels. Where geometry clarifies `order`, `link`, `parent`, `membership`, `contrast` or `overlap`, consult [`executor-structure.md`](./executor-structure.md) and [`topology-assembly.md`](./topology-assembly.md). Otherwise use alignment, sequence or prose.
- **Titles and rhythm** — Place the title where the eye needs it, including within headerless spreads. Keep running headers, footers and page numbers for navigation or attribution. Give covers and section dividers unmistakable visual impact through full-bleed imagery, multi-window panoramas, oversized numerals or glyph cutouts (`#M1-05`), sweeping photo walls or tactile carriers rather than falling back to repetitive side-by-side splits. Reset the scene at chapter changes, connect cases with synthesis and keep meaningful comparison axes. Derive contours and layers from the visual identity. Use shared rules, proximity or a boundary to clarify grouping.
- **Narrative pivots** — A reversal, turning point or reveal can earn a dark, tonal or atmospheric content page mid-deck. Carry the identity through type, accents and recurring motifs. Pair every ink with its actual ground and recheck labels, rules and secondary copy after the shift.
- **Photo and type** — Let strong photography carry primary scale through edge bleed, shaped contours (`clip-path`), shared curves or recalled study silhouettes instead of shrinking every spread into boxed rectangular cards beside dense copy. When a study or metaphor uses a tangible `object` carrier (such as a perforated filmstrip, ring binding or print mount), draw its defining carrier geometry (e.g. dark film ribbon and evenly spaced sprocket holes moving with the frames) alongside the photos rather than leaving bare tiles. Set concise prose on a quiet ground; keep decisive figures, dates, comparisons and caveats visible on screen while moving extended spoken narrative to enabled speaker notes. Place any reusable static backdrop `<image data-pptx-role="background" …/>` directly above the solid fallback `<rect>` and behind all slide content, verifying contrast against the rendered composite ground. On full bleeds, keep the picture replaceable and place a short native claim in a quiet region. Tune a broad translucent gradient scrim to the crop, protecting every label while keeping the subject visible. Pixel `--edge-fade` and `--canvas-extend` remain opt-in.
- **Reading mode** — Make `text` pages self-contained. Pair claims with evidence on `balanced` pages. Let visuals lead in `presentation`, moving spoken detail to enabled notes. Keep essential qualifications visible. Use prose for connected reasoning and bullets for parallel or ordered items.
- **Scale and fit** — Size the hierarchy from [`canvas-formats.md`](./canvas-formats.md) § Typography Scale Start, [`surface-archetypes.md`](./surface-archetypes.md) §2 (non-slide viewing distances), [`plan-core.md`](./plan-core.md) §6.2 and [`shared-standards-core.md`](./shared-standards-core.md) §6; prefer `presentation`-scale legibility on visual talks and showcase decks with speaker notes. When a rich multi-slide spread crowds readable type, split across slides or move extended detail into enabled speaker notes rather than shrinking body copy toward warning floors; on fixed single-frame or static surfaces, condense and rebalance hierarchy on canvas. Reflow at phrase boundaries to avoid stranded words. Preserve fixed copy and page counts.
- **Spacing** — Reuse margins and gutters, align peer baselines and keep related items closer together. Adapt the spacing to dense layouts, joined structures and deliberate bleed.
- **Leading** — Apply [`shared-standards-core.md`](./shared-standards-core.md) §4.2. Fit geometry to readable type. Check the fullest and shortest peers for clipping or wasted height.
- **Editorial space** — Match alignment to the surface and subject (`surface-archetypes.md` §3): preserve asymmetry that frames a silhouette, follows a gaze or isolates a claim, and actively use a centered optical axis and top/bottom symmetry on single-subject vertical/square cards, invitations, and standees. Repair accidental crowding, missed baselines or an oversized empty container by moving the affected objects or resizing the container. Leave deliberate voids open.
- **Text stacks and rules** — Allow for descenders and separate paragraphs more than wrapped lines. Align dividers to the deepest peer and accent bars to the full text stack. Leave room above and below ledger rows and tall figures.
- **Display type** — Default to solid text. Reserve picture fills for explicit requests with uniform-luminance textures.

### 1.3 Native Capabilities

Choose from the resident vocabularies by the relationship viewers need to see. Match measured objects to the deck's font stacks, sizes and palette.

**Reference** — Before P01, revisit the roster with these vocabularies and treat each capability (presets, diagrams, charts, tables, maps, icons, backdrops, spot illustrations) as active by default wherever facts or relationships fit; omit one only for a concrete subject, fidelity or reading-mode reason, never because plain rectangles or prose feel faster. Where does the lead visual leave a comparison or mechanism implicit? Consider giving decisive evidence buried in prose or notes its own visual role. Preserve deliberate pauses and fidelity constraints.

| Communication job | Editable construction |
|---|---|
| Standard structures | Run `diagram_fragment_svg.py recall --tag <concept>` then `describe <kind>` across `sequence`, `hierarchy`, `swimlane`, `cycle`, `quadrant`, `pyramid`, `compare`, `relation`, `grid`, `columns` and `wordcloud`. Pick a matching variant and item style. Word clouds retain term weights and plot area. |
| Branches, messages or transitions | `mermaid_to_svg.py describe` for supported flowcharts, sequence diagrams and state machines. Use a swimlane for explicit lanes. |
| Custom topology or shapes | Give primary diagram spines, flows, cycles and directional structures real visual mass using solid Office presets (block/circular arrows, thick arcs, interlocking stages, tapered tiers) or `diagram_fragment_svg.py` rather than propping up a whole diagram with bare thin lines. When a contour matches one of the 187 Office presets, declare it inline with `<g data-pptx-preset="…" data-pptx-frame="…" …/>` (`quick-verify` expands it automatically) instead of hand-writing `<polygon>` or a stroked `<path>` plus triangle — hand-drawn substitutes degrade into handle-less `custGeom` or split pieces in PowerPoint. Reserve `<g data-pptx-connect="a -> b" data-pptx-style="straight\|elbow\|curved" stroke="…" marker-end="arrow"/>` (or `g.connect("a", "b")`) and fine strokes for secondary edges and leader callouts. Use `preset_shape_svg.py describe <preset> --compact` and [`native-shape-authoring.md`](./native-shape-authoring.md) §1 for adjustment guides, text insets and bound endpoints. |
| Overlaps, shared contours or glyph cutouts | [Boolean operands](./native-shape-authoring.md) §2 support `union`, `subtract`, `intersect`, `combine` (XOR), `fragment` and `partition`. Subtract text outlines for a true aperture. |
| Isometric cutaways, silhouettes, technical or radial drawings | Draw layered native vector paths — or use `svg_draft.py describe` for repeated projections, shared geometric parameters or multi-part precision under `fragments/` (register in `svg_components.json`). Never substitute a crude few-stroke outline for a depicted object: defining parts, proportions and connections must remain legible at presentation size, or acquire prepared imagery per `plan-core.md` §5.1 instead. |
| Values determining geometry | Choose by relationship from the resident chart vocabulary. Use a waterfall for variance, dumbbells for gaps, a bubble plot for three variables a Sankey for flow, or stacked, grouped or horizontal bars and radar charts for comparisons. Follow [`executor-chart.md`](./executor-chart.md) §1. |
| Row and column lookup | Choose among six table references per [`executor-table.md`](./executor-table.md) §2. Use `ppt-master.semantic-table.v2` for merges, diagonal rules or multi-paragraph rich runs. |
| Real places, editorial scenes or cutouts | Place prepared photos, illustrations, transparent slices or registered plates per [`executor-image.md`](./executor-image.md) §1. Follow [file status](./svg-image-embedding.md) and [web credits](./executor-web-image.md). |

**Inline declarations** — Use unique IDs, XML-escape JSON and reserve the actual frame. `quick-verify` auto-expands `data-pptx-component`, `data-pptx-boolean`, `data-pptx-preset`, `data-pptx-connect`, `data-pptx-mermaid`, `data-pptx-diagram` and `data-pptx-visual-spec` in §3 order (`seal` needs a registered component; `data-pptx-connect` binds two existing targets such as `stage` and `next-box`). Formula and `data-icon` elements resolve directly during export.

```xml
<g id="mark" data-pptx-bounds="0 0 80 80" data-pptx-component="seal"/>
<g id="cut" data-pptx-bounds="80 80 240 180" data-pptx-boolean='{"operation":"subtract","fill":"#2166A0","operands":[{"type":"rect","frame":[80,80,240,180]},{"type":"circle","cx":200,"cy":170,"r":60}]}'/>
<g id="stage" data-pptx-preset="homePlate" data-pptx-frame="80 200 240 72" data-pptx-adj="adj=28%" fill="#2166A0"/>
<g id="wire" data-pptx-connect="stage -> next-box" data-pptx-style="elbow" stroke="#2166A0" stroke-width="2" marker-end="arrow"/>
<g id="pipe" data-pptx-mermaid="1"><metadata type="application/json">{"frame":[80,180,800,240],"code":"flowchart LR\nA --> B"}</metadata></g>
<g id="flow" data-pptx-diagram="1"><metadata type="application/json">{"kind":"sequence","frame":[80,180,800,240],"theme":{"font_family":"Arial","title_size":24,"body_size":18,"accent":"#2166A0","bg":"#FFFFFF","text":"#112233","secondary_text":"#445566","border":"#8899AA"},"item_style":"pill","nodes":[{"id":"a","title":"Test"},{"id":"b","title":"Ship"}]}</metadata></g>
<g id="sales" data-pptx-visual-spec="1"><metadata type="application/json">{"type":"line_chart","frame":{"x":80,"y":180,"width":800,"height":400},"categories":["Q1","Q2"],"series":[{"name":"Sales","values":[1,2]}]}</metadata></g>
<g id="ratio" data-pptx-replace-with="formula" data-pptx-x="100" data-pptx-y="100" data-pptx-width="200" data-pptx-height="100" data-pptx-bounds="100 100 200 100"><metadata type="application/json">{"latex":"\\frac{a}{b}","display":"block","font_size":28,"color":"#112233","align":"left"}</metadata><text x="100" y="160" font-size="28" fill="#112233">a/b</text></g>
<g id="home" data-pptx-bounds="100 200 48 48"><use data-icon="chunk-filled/home" x="100" y="200" width="48" height="48" fill="#0076A8"/></g>
```

- **Charts and tables** — Use `data_visual_svg.py describe <type>` for 22 chart generators (17 native-ready and 5 measured SVG-only) and three table generators (`record_table`, `comparison_matrix`, `hierarchical_table`). Add data-coordinate `reference_lines`, `highlight_bands` and `callouts` on cartesian specs (exported natively alongside `<p:graphicFrame>`) when thresholds, target zones or inflection points carry the takeaway. Resolve specialist references with `visualization_recall.py validate` per [`executor-visualization.md`](./executor-visualization.md), read the selected template once and adapt it to the data. Keep series colors stable across plots, legends and commentary.
- **Native replacements** — Follow [`native-data-interface.md`](./native-data-interface.md) §2 for all 22 Excel chart types and native tables. Pair custom inline payloads with matching visible SVG fallbacks and stamp SVG-first baselines as specified there. Honor `<key>=no`. Activate eligible replacements with `--native-charts-and-tables`.
- **Math and links** — Use [`native-formula.md`](./native-formula.md) §2 for editable OMML blocks and inline `<tspan data-pptx-inline-formula="…">`. Link whole groups or individual runs with `<a href="…">` per [`native-hyperlinks.md`](./native-hyperlinks.md). Check absolute URIs and `#slide-N` jumps after reordering. Keep `dx` outside linked and formula runs.
- **Photo framing** — Inspect the subject before cropping. For `no-crop` keep a complete `meet` placement on the slide and zoom only in an additional picture. When focus is uncertain keep the original intact. Transcribe small evidence into native text or tables. Use [`image-layout-patterns.md`](./image-layout-patterns.md) §§2, 7 for relationships and shared contours, [`image-layout-spec.md`](./image-layout-spec.md) §4 for arrays and [`svg-effects.md`](./svg-effects.md) §6.5 for nested crops and registered windows.
- **Paint, geometry and type** — Use solid, gradient or pattern backgrounds, independent channel opacity, custom dashes, line-end markers, rotation, shadow and glow. See [`native-data-interface.md`](./native-data-interface.md) §1 for 54 patterns and [`svg-effects.md`](./svg-effects.md) for rich runs, editable bullets, gradient and picture fills, text outlines, transforms and static reuse. Check flat preview fidelity before removing native camera, reflection, bevel, soft-edge or warp effects.
- **Offline maps** — Assess `geo_map.py` for multi-city, country or route stories even without a source map. Use `--source natural-earth --svg-out images/world_map.svg --coords-out analysis/world_coords.json` for an offline base and `geo_map.py project --coords analysis/world_coords.json --frame X,Y,W,H` for exact slide coordinates. Place native pins, arcs, leaders and labels at verified coordinates. Trace each label to its pin, use insets for clusters and keep aggregates in the key. For individually editable regions register `--fragment-out` as a component with `china-admin`, `geojson`, `gbopen` or `ne-admin`, without `--bounds`.
- **Icons** — Use the selected icon pool for small semantic cues (never improvise crude few-stroke pictograms). Confirm bundled names via `icon_sync.py search-batch` and sync the selected pool into project `icons/`. Use case-sensitive `library/name`, explicit monochrome fill and the selected outline stroke width per [`icons/README.md`](../templates/icons/README.md). Prepared `custom/` icons can preserve original color. Export resolves project-local icons including those inside diagrams. No manual embedding pass.
- **Continuity** — Group independent reveals separately, reserve click targets and travel bounds, and author compatible direct-root `<g id>` Morph endpoints for meaningful shared subjects through clear state changes even with motion disabled. Record partner IDs via `workflow_log.py`. Bind effects only in [`customize-animations`](../workflows/stages/customize-animations.md) per [`animations.md`](./animations.md) and validate `animations.json` with `animation_config.py validate`.

---

## 2. Binding, Content Fidelity & Asset Pools

Honor canvas, `Primary Language`, `Page Count`, `Required Coverage`, crop policy, prepared assets, template structure and restricted visual anchors. With `Outline Mode: planned`, preserve §IX roster, rhythm, `Audience move`, `Relationships`, `Images (binding)` and `<key>=yes`/`=no` native declarations. Adapt References freely without upstream repair. Follow `(binding)` literally, including §V layout instructions read directly from `design_spec.md` in either outline mode ([`design_spec_reference.md`](../templates/design_spec_reference.md) §3).

- **Content fidelity** — Preserve claims, figures, units, definitions, polarity, attribution and caveats. Never invent facts or add unrequested recommendations. In Quick Mode and unrestricted outlines, build a contiguous `01..N` arc from `sources/` covering all required material. Keep planned content on its assigned slide. Resolve `Fact ID` from `sources/*.facts.json` to human-readable attribution and visibly label `Data class: scenario` as `Scenario data`.
- **After context compaction** — Recover the active brief and Guided specs, inspect `svg_output/` and reconcile outstanding coverage and required assets.
- **Free asset pools**: treat `§VIII` `user` (`Existing`) photos and `icons/` synced icons as **reusable pools** — reuse strong photographs across cover, dividers, case slides, and synthesis, leave redundant `user` pool photos unused if unneeded, and honor `Images (binding)` strictly on its declared slide in `planned` mode. When `## icons` is unrestricted in `spec_lock.md`, pick one primary bundled library (`tabler-outline`, `tabler-filled`, `phosphor-duotone`, or `chunk-filled`) and sync a cohesive thematic pool via `icon_sync.py` before P01. Missing external `ai`/`web`/`Needs-Manual` files still return upstream — never substitute unapproved external assets.
- **Typography & colors** — Honor locked `## colors` and `## typography` in `spec_lock.md`. Apply open palette and type roles consistently in the SVGs. `svg_to_pptx.py` derives the PowerPoint theme from the finished SVGs.
- **Palette** — Define `background`, `secondary_bg`, `primary`, `accent`, `secondary_accent`, `body_text`, `secondary_text` and `divider`. Balance accent weight against each ground. Recheck contrast after crops and scrims per [`shared-standards-core.md`](./shared-standards-core.md) §6.
- **Type roles** — Follow [`shared-standards-core.md`](./shared-standards-core.md) §4.1 for the delivery target. Set concrete `font-family` stacks, Latin first with a CJK face where needed. Use scale, color and spacing alongside PowerPoint's `normal` and `bold`. Keep structural text within ±2 px of its locked role anchor. Size display numerals freely and use lining figures for data.

Choose by tone and target script. Slashes separate alternatives. Check glyph coverage on the delivery target.

| Latin / Cyrl / Grek | Heading | Body and details |
|---|---|---|
| Business / product | Calibri / Segoe UI | Segoe UI / Calibri |
| Swiss minimal / technology | Arial / Segoe UI | Arial / Segoe UI, Consolas for code |
| Editorial / magazine | Cambria / Georgia | Calibri / Arial, Cambria for figures |
| Classical / humanities | Garamond / Times New Roman | Calibri |
| Poster / brutalist | Arial Black | Georgia / Calibri, Consolas for data |

- **zh-CN** — Business/data `Arial, Microsoft YaHei` or `Calibri, Microsoft YaHei` · modern design/architecture `Calibri, DengXian` · editorial headings/lining figures `Cambria, Microsoft YaHei` or `Cambria, DengXian` · engineering/code `Consolas` · literary/heritage quotes `Cambria, SimSun`, FangSong or KaiTi. For mixed Chinese headings, use bold Arial or Cambria with Microsoft YaHei. Keep Arial Black for standalone Latin words or numerals, away from regular SimHei.
- **Modern sans → editorial/classical serif** — ja Yu Gothic / Meiryo → Yu Mincho · ko Malgun Gothic → Batang · zh-TW Microsoft JhengHei → PMingLiU (DFKai-SB for calligraphy).
- **Other scripts** — Arab Segoe UI / Tahoma / Times New Roman · Hebr Segoe UI / Arial / David · Deva Nirmala UI / Mangal · Thai Leelawadee UI / Tahoma. For Thai, Lao, Khmer, Burmese, RTL and stacked diacritics see [`shared-standards-core.md`](./shared-standards-core.md) §6.

---

## 3. Technical Contract & Checkpoints

- **Page source** — Edit `svg_output/` per [`shared-standards-core.md`](./shared-standards-core.md) §4.0. Keep page IDs, visible geometry and playback groups together. Never edit regenerated previews.
- **Local assets** — On-demand `image_treat.py` derivatives and `geo_map.py` basemaps follow [`plan-core.md`](./plan-core.md) §5.1, including during post-preview polish. Preserve originals and provenance. Never use `--crop-aspect` on `no-crop` sources.
- **Expansion order** — `quick-verify` runs only needed expanders automatically. Before an earlier consumer needs materialized geometry (P05 checker, preview, chart verification or motion targeting), run each pending `python3 "${SKILL_DIR}/scripts/<tool>.py" expand "<project_path>"` once in this order. `svg_components` → `shape_boolean_svg` → `preset_shape_svg` → `mermaid_to_svg` → `diagram_fragment_svg` → `data_visual_svg`.
- **Revisions** — When a revision shifts visual style, aesthetic register, or layout constraints, re-run `composition_recall.py` per [`visual-intent.md`](./visual-intent.md) §2 before redrawing pages. Edit the affected SVG in place. Preserve unchanged geometry, curvature and relationships the user did not ask to alter (e.g. upgrade thin curved arrows to native curved/circular block arrows rather than straightening them). Regenerate a changed native atom or replace its group with a revised declaration and expand it. For an opt-in Python page, edit its owning function and rebuild only that page. Trusted expanders and controlled `update_spec.py` edits refresh matching hashes in `validation/svg_slide_hashes.json`. Reconcile external edits before rebuilding and exclude hand-finished pages from regeneration. Treat every user-named visual revision page as flagged during the pre-publish preview check.
- **Gates** — Follow the active route’s early check and final `quick-verify`. Review reported issues, typography (including `readability_body_small_text` warnings) and wrapping. Check page numbers and credits against captions at the slide edges. Consolidate repairs and re-verify once. Never `cat` a passing report.
- **Composition review** — At either gate, glance at `[CARRIERS]` framing when available. As the viewing task changes, does anything change besides the subject or crop? Can viewers locate the evidence for the claim? Counts are informational, with no warnings or quotas.
- **Audience review** — In the same inspection, hide the cover mentally. Can viewers see the decisive contrast or follow the mechanism? Check the ending against the opening and later use. Trace dates, status qualifiers, units, measurement endpoints and legend colors to their evidence. Keep case IDs stable across reordered views. Repair concrete misses (wrong emphasis, lost or crude unrecognized subject per §1.3, visually thin or repetitive open-design pages, label collisions, unclear attribution or unsupported visual implication) within the existing pass. Preserve reference-only and 1:1 boundaries.

---

# File: shared-standards-core.md

# Shared SVG Core Standards

Mandatory PowerPoint-physics and SVG contract for every SVG-authoring route. Machine-enforced grammar, accepted-but-warned spellings, and importer details live in [`svg-contract.md`](../scripts/docs/svg-contract.md); this file keeps the canonical authoring form and boundaries tools cannot enforce.

**Conditional module routing**: Both Generate modes load this core in the [Executor Reference Bundle](./executor-base.md#executor-reference-bundle). Other SVG routes (Create Template, Edit Native PPTX) load [`svg-effects.md`](./svg-effects.md) for advanced paint, effects, crop wrappers, transforms, or curves, [`native-data-interface.md`](./native-data-interface.md) for preset patterns or native chart/table metadata, and [`pptx-structure-interface.md`](./pptx-structure-interface.md) for Master/Layout/slot authoring.

**Fidelity labels**: `Native-stable` (exact DrawingML property/object), `Native-normalized` (editable DrawingML normalized to freeform/runs/simplified effect), `Approximate` (visual approximation; verify output), `Bake-required` (pre-render as PNG or rebuild with supported geometry).

**Hard rule — fail-closed authoring**: `svg_output/` and template SVGs may use only properties and conditional contracts defined here or in a triggered module. `svg_quality_checker.py` and `svg_to_pptx.py` share one validator.

---

## 1. Required Foundation, Forbidden Features, and Conditional Interfaces

### 1.0 Strict XML & Allowed Styling

- **Typography & symbols** (`—`, `–`, `©`, `®`, `→`, `·`, NBSP, CJK punctuation, emoji): write **raw Unicode characters** directly — never HTML named entities (`&mdash;`, `&nbsp;`, `&rarr;`, etc.).
- **XML reserved characters** (`&`, `<`, `>`, `"`, `'`): escape with XML entities only (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&apos;`).
- **Globally forbidden**: `mask`, `<style>`, `class`, external CSS, `<foreignObject>`, `textPath`, `@font-face`, `<animate*>` / `<set>`, `<script>` / event attributes, `<iframe>`.
- **XML attributes first**: write visual properties as direct XML attributes; `filter`, `clip-path`, `marker-start`/`marker-end`, and `<tspan baseline-shift="super|sub">` must always be direct XML attributes (inline `style` allowlist: [`svg-contract.md`](../scripts/docs/svg-contract.md)).
- **Ordinary paint & text**: solid paint uses uppercase `#RRGGBB`; `fill`/`stroke` may use `none` or local `url(#id)`. Text uses non-empty `font-family`, unitless positive `font-size`, `font-weight` (`normal` / `bold` / integer hundred), `font-style` (`normal` / `italic`), and `text-anchor` (`start` / `middle` / `end` on `<svg>`, `<g>`, or `<text>`, never `<tspan>`). Put shared typography on root `<svg>` (never root paint/effects) and shared group styles on the nearest `<g>`.

### 1.1 Line-end Markers (Conditional)

`marker-start` / `marker-end` on `<line>` and `<path>` reference one local `<defs><marker orient="auto|auto-start-reverse">` with a single DrawingML end child: 3-vertex closed triangle, 4-vertex concave stealth polygon, open 3-vertex arrow path (`fill="none"` + matching stroke), 4-vertex convex diamond, or `<circle>`/`<ellipse>`. Details: [`svg-contract.md`](../scripts/docs/svg-contract.md) §1.1.

### 1.2 Image Clipping (Conditional)

`clip-path` maps natively only on `<image>`: one local `<defs><clipPath>` containing one `<circle>`, `<ellipse>`, `<rect>` (optional `rx`/`ry`), `<path>`, or `<polygon>`, with no `clip-rule`/`fill-rule` or child `transform`. Full-frame `circle`/`ellipse`/`rect` clips map to native `ellipse`/`roundRect` presets; partial, offset, or non-uniform primitive clips and all `<path>`/`<polygon>` clips map to native `a:custGeom`. Pair ordinary clipped images with `preserveAspectRatio="xMidYMid slice"` (or match the frame to the image's natural ratio) so PowerPoint never stretches the photo. For nested crop wrappers follow [`svg-effects.md`](./svg-effects.md) §6.5. Never apply `clip-path` to shapes, groups, or text. Details: [`svg-contract.md`](../scripts/docs/svg-contract.md) §1.2.

### 1.3 Static Same-Document `<use>` (Conditional)

Reference local `<symbol>` (finite positive `viewBox`, instance `width`/`height`) or local primitive/`<g>`/`<text>`/`<image>` via `href="#id"`. Export clones referenced primitives into each instance (PowerPoint keeps no symbol graph) and forbids layer, placeholder, or chart/table metadata inside reused subtrees. Details: [`svg-contract.md`](../scripts/docs/svg-contract.md) §1.3.

### 1.4 Imported Native PowerPoint Shapes (Conditional)

`pptx_to_svg.py` emits rendering-neutral metadata (`data-pptx-object`, `data-pptx-prst`, `data-pptx-frame`, `data-pptx-av-*`, etc.) for lossless import, mirror and roundtrip routes. Never hand-write import evidence ([`svg-contract.md`](../scripts/docs/svg-contract.md) §1.4). For new presets see §1.5.

### 1.5 Authored Native PowerPoint Presets (Conditional)

Write the inline `data-pptx-preset` shorthand ([`native-shape-authoring.md`](./native-shape-authoring.md) §1). Generate compact `<g data-pptx-authoring="preset">` atoms only through `preset_shape_svg.py`, `diagram_fragment_svg.py`, `mermaid_to_svg.py`, `Draft.preset()` in `svg_draft.py` or the optional `svg_slide.py` helper. Never hand-write or edit canonical metadata or registry paths, remove duplicate vertices, or add arbitrary attributes. Regenerate the atom for changes. Keep text outside it. For the component metadata allowlist see [`svg-contract.md`](../scripts/docs/svg-contract.md) §1.5.

**Preset paint** — Use `none`, six-digit solid HEX, or local `url(#id)` paint references (gradients/patterns for fill, solid/gradient for stroke), optional opacity, `stroke-width`, strict project `stroke-dasharray`, cap, join, and one local `--filter-id`. See [`svg-contract.md`](../scripts/docs/svg-contract.md) §1.5.

---

## 2. Geometry Lengths & Group Opacity

### 2.1 Literal Geometry Lengths

Write coordinates, dimensions, radii, offsets, and `stroke-width` as finite unitless decimals in `viewBox` units via direct XML attributes (`≥ 0` for sizes/radii). Inline `style` geometry details: [`svg-contract.md`](../scripts/docs/svg-contract.md) §2.1.

### 2.2 Group Opacity Compatibility

Prefer per-element `fill-opacity` / `stroke-opacity` / `opacity`; `<g opacity>` stays accepted (`Approximate`, multiplied into descendants).

---

## 3. Canvas Format Quick Reference

Use the locked `viewBox="0 0 W H"` from [`canvas-formats.md`](canvas-formats.md) (Quick Mode establishes it on P01); all pages share the exact `viewBox`, optional root `width`/`height` never override it, and root `<svg>` transforms are forbidden (`1 SVG px = 9,525 EMU`).

---

## 4. Page Contract, Text Editability & Grouping

### 4.0 Complete Page-Design Contract

Every `svg_output/<slide>.svg` contains every visible element intended for that slide (external image/icon references allowed). Materialize Generate declarations per [`executor-base.md`](./executor-base.md) §3. Templates and locks never inject unseen elements at export. Only `data-pptx-native-authority="json"` treats inline JSON as authoritative over its approximate SVG preview. Notes, animations, transitions, and audio keep separate artifacts.

### 4.1 Semantic Markers & Font Portability

- Flat pages set root `data-pptx-page-role` and omit Master/Layout/layer/placeholder markers; structured pages carry root identity, layer atoms, and slots and omit `data-pptx-page-role` ([`semantic-svg.md`](./semantic-svg.md)).
- **Font portability**: resolve an explicit user/template delivery target first, otherwise Windows Microsoft PowerPoint in the deck's language. Exported Latin/CJK faces must exist on that target — never select PPTX faces from the authoring host (`@font-face` forbidden; choice belongs to [`plan-core.md`](plan-core.md) §6.2).
- **Icons**: `<use data-icon="library/name">` per [`../templates/icons/README.md`](../templates/icons/README.md).

### 4.2 Editable Text Frames, Background Promotion & Leading

- **One editable paragraph frame** — Keep each paragraph in one `<text>`. Continuation lines use direct-child `<tspan>` elements repeating the parent `x` with positive relative `dy`. Keep the first line as direct text, or start it with a same-`x` `<tspan dy="0">` when it contains inline runs. Inline emphasis stays non-positional.
- **Leading** — Use positive relative `dy` for line spacing, never CSS `line-height`. Set titles tighter than prose and allow extra space for stacked marks or a more open reading rhythm.
- **Native background promotion (flat mode)**: make the first visual element a direct full-canvas `<rect>` with solid, gradient, or preset-pattern fill (no transform, filter, clip, rounding, or stroke) → compiles to Slide `p:bg`.

### 4.3 Element Grouping (Mandatory)

- **First pass** — Give each Slide-local playback unit a descriptive, page-unique top-level `<g id>`. Separate the title and independently narrated steps, even when they overlap. Keep each unit’s labels, marks and supporting connectors together. Nested edit groups need no bounds and create no playback step.
- **Bounds** — Every root group, including static framing, requires positive root-coordinate `data-pptx-bounds="x y width height"`. Standalone compact helper presets instead use `data-pptx-frame` without bounds. Static root primitives (background, scrim, decoration) with unique `id` and `data-pptx-role` need no wrapper.
- **Graphic overlap and text safety** — Root group bounds may overlap freely. Avoid cross-module text collisions and severe same-module collisions. Header, footer and page-number text counts. Other structural roles, structured slots, unchanged mirror geometry and staged Morph endpoints retain collision exemptions. Visible text must fit both its module and the root `viewBox`. Only wholly off-canvas Morph endpoints may set `data-pptx-morph-staging="true"`. Their own module bounds still apply. See [`svg-contract.md`](../scripts/docs/svg-contract.md) §4 for tolerances.
- **Forbidden**: one giant `<g>` wrapping the whole slide, ungrouped raw Slide-local atoms, one root `<g>` per individual text line/icon, or anonymous root `<g>` elements.

---

## 5. Workflow Authority

Post-processing and export belong to [`generate-pptx.md`](../workflows/generate-pptx.md) Step 7 and [`quick-generate.md`](../workflows/profiles/quick-generate.md).

---

## 6. Shared Legibility & Localization Baseline

Applies whenever no explicit user, template, or locked visual-style rule overrides it:

- **Contrast & legibility** — Keep body contrast ≥ 4.5:1 on the actual background. Never rely on color alone for critical distinctions. Size text for the viewing distance and reflow crowded content.
- **Natural & multilingual wrapping**: break lines at natural phrase boundaries. Unspaced scripts (Thai, Lao, Khmer, Myanmar) break only at chosen word boundaries (never inserting spaces/ZWSP; keep native table cells single-line) and use extra leading alongside stacked-mark scripts (e.g. Vietnamese). Right-to-left lines keep one direction or start and end with RTL letters so preview and PowerPoint order match.
- **Localization**: match digit grouping, decimals, quotation marks, and unit spacing consistently to the deck's content language.

---

# File: executor-chart.md

> Resolve a Chart reference via [`executor-visualization.md`](./executor-visualization.md). Native readiness and metadata belong to [`native-data-interface.md`](./native-data-interface.md).

# Executor Chart Branch

Executor authority (consult when source values determine visible geometry) for value-driven SVG geometry, plot-area markers, and the [`verify-charts`](../workflows/stages/verify-charts.md) handoff.

**Trigger**: source values determine visible geometry — bar length/height, point position, arc angle, polygon vertex, connector or flow width/path, bubble center/radius, duration position, area, or another quantitative visual variable. Mini charts, sparklines, insets, and small multiples count even without a catalog reference.

| Information model | Route |
|---|---|
| Values, dates, or durations determine geometry or another visual variable | This branch |
| Qualitative order, grouping, containment, causality, or named zones determine topology | [`executor-structure.md`](./executor-structure.md) |
| A row header and column header jointly address each body fact | [`executor-table.md`](./executor-table.md) |

---

## 1. Value-driven Geometry

**Hard rule — data owns the marks**: derive every quantitative mark from the authoritative values and one explicit scale/encoding. Do not eyeball positions, preserve sample values from a catalog preview, or alter data to improve composition. A schedule is a Gantt chart when dates or durations determine each task bar's `x` and `width`, even if the source was a PowerPoint table; a qualitative stage × lane placement belongs to `executor-structure.md`.

Construct in this order: (1) resolve data domain, categories, units, baseline, scale, and any radius/color/bin mapping; (2) establish the plot frame, axes/grid or radial frame, and legend needed to decode them; (3) calculate marks from the values, including cumulative, derived, or hierarchical geometry; (4) add data labels, axis/category labels, annotations, units, source notes, and visible exceptions from the page contract; (5) apply project typography, palette, effects, and container treatment without changing the encoding.

**Reference — schedule progress**

Scale the background bar to the task's duration. Start the foreground at the same point and match its height. Set its width to `background width × completion rate` (60% of 200 px = 120 px). Label the rate separately.

**Perceptual reading**: choose the least ambiguous presentation of the same data. Preserve source or semantic order when it carries meaning; otherwise sort for the page's comparison task; a right-to-left deck sets `axes.category.reverse` so categories read the way the page does. Prefer direct series labels when legible; keep legends, grid lines, and ticks only when they materially reduce lookup effort. Comparable panels share domain, scale, and category order unless a disclosed difference is the message. Magnitude bars and columns start from zero; interval marks keep their authoritative domain; any non-zero baseline or axis break is explicit and never exaggerates. A dual-axis chart is valid only when both series share the exact time/category domain and units and identities stay unambiguous; otherwise separate the views.

**Reference — chart color and annotation conventions**: a monochromatic depth scheme reads cleaner than rainbow — the primary series in the full theme color, a comparison series in a lighter shade (or ~60% alpha on SVG visual charts and native `area` series, since native column/bar/line series carry no `fill_opacity`), baselines as a gray dashed line (solid and lighter on a native-marked chart, whose series carry no dash), the accent color only on the key data points; positive / warning / negative trends use the deck's green / yellow / red polarity roles. Place direct data labels at bar ends or beside points instead of a legend where they stay legible; annotate genuine inflection points in words ("policy change", "product launch"); mark an industry average or target as a gray dashed comparison baseline; keep units and precision consistent within one chart; add a muted source note where attribution or provenance matters.

**Per-object completeness** — Preserve every authoritative series, category, point, label, unit, qualifier, source and scale cue. Use `data_visual_svg.py` for supported bars, lines, areas, dual scales, pie/donut and scatter per [`executor-base.md`](./executor-base.md) §1.3. For custom or edited native-ready charts project the full fallback, including verbatim legends, point colors, axis scales, plot bounds and labels, in the same edit. Resolve missing source facts upstream in Guided Mode or from explicit evidence in Quick Mode.

**Scope** — The same contract covers custom and generated charts. Draw incidental microvisuals accurately. Apply §2 and verification to them only when promoted in Guided Mode §IX or Quick Mode active context.

---

## 2. Plot-area Marker

### 2.1 Chart Plot-Area Marker (Mandatory per verified chart object)

**Hard rule — object-scoped marker**: every chart keyed in §IX `Visualization` or authored for coordinate verification in either mode has one page-local `kebab-case` object key. Wrap it in `<g id="<object-key>">` with exactly one marker inside `id="<object-key>-chartArea"`. Keep the generator's `object=<object-key> x=… y=… width=… height=…` plot bounds. For hand-authored charts place the marker after the axes and before the first mark as below. A legacy unscoped marker with `<g id="chartArea">` is accepted only on a single verified chart page.

```xml
<g id="revenue-trend">
  <g id="revenue-trend-chartArea">
    <!-- axes -->
    <!-- chart-plot-area: object=revenue-trend | x_min,y_min,x_max,y_max -->
    <!-- data marks -->
  </g>
</g>
```

```xml
<!-- chart-plot-area: object=share-pie | pie | center: cx,cy | radius: r -->
<!-- chart-plot-area: object=share-donut | donut | center: cx,cy | outer-radius: r1 | inner-radius: r2 -->
<!-- chart-plot-area: object=capability-radar | radar | center: cx,cy | radius: r -->
```

| Value | Derivation |
|---|---|
| `x_min` / `x_max` | X of the Y-axis line or leftmost data boundary / rightmost axis endpoint or data boundary |
| `y_min` / `y_max` | Y of the topmost grid line or data boundary / X-axis baseline or bottom data boundary |
| `cx, cy` | Absolute center after containing translate transforms |
| `r`, `r1`, `r2` | Visible outer/inner radii of the authored radial geometry |

For `chart/word_cloud`, inline `data-pptx-diagram="1"` expansion with `kind: "wordcloud"` and the optional Python helper supply the keyed plot area and weights automatically. When inserting a raw fragment, wrap it in the keyed chart and plot-area groups, mark its frame and preserve term weights. Numbers alone never trigger markers on qualitative structures or cell-grid tables.

### 2.2 Authoring-time Check

After inline expansion on each chart page, run `rg -n "chart-plot-area" <project_path>/svg_output/<current_page>.svg`. Check the marker count against promoted chart objects and each marker against its object wrapper.

**Native layout handoff**: for a native-ready classic chart whose authored plot rectangle must stay fixed, copy that absolute rectangle into metadata `plot_area`; omit it for PowerPoint automatic layout. The comment alone does not affect export. See [`native-data-interface.md`](./native-data-interface.md) §2 for the chart schema and ChartEx value labels.

## 3. Verification Handoff

Coordinate calibration is a conditional post-generation stage. After all SVG pages exist, run [`verify-charts`](../workflows/stages/verify-charts.md) whenever the active profile declares at least one page with value-driven chart geometry: Guided Mode checks planned and Executor-added charts. Quick Mode cross-checks still-active page decisions one-for-one against plot-area markers. Do not run `svg_position_calculator.py` during the initial draft; the stage calibrates completed geometry against the declared plot area, repairs genuine mismatches, and returns to the profile's checker order.

---

# File: executor-table.md

> See [`executor-base.md`](./executor-base.md) for page authoring and [`executor-visualization.md`](./executor-visualization.md) for Table reference resolution.

# Executor Table Branch

Executor authority for semantic cell grids whose row/column intersections carry the information.

**Trigger**: the page contains an actual cell-grid table or its primary reference uses `table/<key>`.

---

## 1. Cell-grid Boundary

| Information model | Route |
|---|---|
| A row header and column header jointly address each body fact; summaries and optional rectangular spans preserve the same grid | This branch |
| Independent visual zones compare categories without a shared row/column grid | [`executor-structure.md`](./executor-structure.md) |
| Values determine marks, positions, lengths, areas, angles, radii, or color bins | [`executor-chart.md`](./executor-chart.md) |

**Hard rule — physical grid is insufficient**: a PowerPoint table object or rectangular drawing grid does not establish Table semantics. Dates or durations driving task-bar position and length route to `executor-chart.md`; qualitative stage/lane placement routes to `executor-structure.md`. Graphical indicators may sit inside cells while the grid still carries their meaning; a row of metric cards or two prose columns is a qualitative structure, not a table.

For `record_table` (record × field), `comparison_matrix` (criterion × alternative) or `hierarchical_table` (grouped headers or rows), start with `data_visual_svg.py` per [`executor-base.md`](./executor-base.md) Page Expression Core. Adapt freely. KPI grids, feature states, ordinal ratings and custom grids follow the same semantic boundary.

---

## 2. Grid Construction

**Hard rule — grid before decoration**: establish the logical grid from column and row counts, headers, row labels, summaries and rectangular spans. Allocate widths and heights by semantic weight and actual text fit. Avoid equal widths when content lengths differ materially. Place each value, unit, qualifier, status and source note in its intersection. Choose one alignment per body column, including mixed dates, numbers and labels. Headers may differ. Add rules, fills, banding, highlights and in-cell indicators only after the plain grid reads correctly. Keep native-ready cells and styles synchronized in the same edit. Graphical cells (badges, chips, mini bars) require `Native-ready=no` per [`native-data-interface.md`](./native-data-interface.md) §2.

**Per-cell completeness**: never drop a row, column, summary, footnote, unit, or qualifier to imitate a lighter catalog preview; reflow text, widen the column, rebalance neighbors, or increase row height within the page's information contract and [`executor-base.md`](./executor-base.md) typography bounds.

**Spans and chrome**: merge only rectangular regions whose repeated boundaries would obscure an intended shared heading or group, with no competing visible content in covered areas; native merge fields belong exclusively to [`native-data-interface.md`](./native-data-interface.md). Distinguish header/body/summary with the lightest sufficient weight, fill, rule, and whitespace; decorative card treatment must not break row or column continuity. **Reference — table defaults (treatment follows the locked style)**: a header set apart by weight and a rule, or by a fill with reversed text where the style carries fills; zebra rows at `fill-opacity` 0.05, numeric columns right-aligned and mixed or text columns left-aligned with consistent units and precision, one highlighted row in the accent at `fill-opacity` 0.1, and horizontal rules only — avoid a full grid of lines (a native-marked table projects them as per-cell `borders`; a uniform payload border means a full grid).

---

## 3. Object Boundary

Each semantic table is one independently bounded page object even with nested cell groups; captions, source notes, and callouts may sit outside the grid when ownership is visually explicit. Native readiness is decided per table object, not by family or numeric cells: reuse its §IX or active-context semantic object key in the `Native-ready` map; `<object-key>=yes` follows [`native-data-interface.md`](./native-data-interface.md), everything else stays Shape-first SVG.

---

## Source and license

From https://github.com/hugohe3/ppt-master (commit 2dacfc3b08fc), path `skills/ppt-master/references/executor-base.md`. The text is upstream's. Changes: references appended to this file.

```text
MIT License

Copyright (c) 2025-2026 Hugo He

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
