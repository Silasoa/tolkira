# Manual reading-order and accessibility spot-check — tagged-pdf (B-027)

Date: 2027-01-01. Change `tagged-pdf` (B-027, issue #52), branch `main`,
HEAD `a8f96f1`; built `dist/cli.js` 517,367 B / SHA-256
`a0796b0e77ce3a1cc636b4a26b9232063d8850ae4b7f6cded3ff6b46738d9832`.
This is the best-effort manual spot-check required by task 5.1 / design D3-D4.
It is **not** an accessibility compliance certification and **not** a
screen-reader validation (see "Screen-reader availability" and "Residual
limits"). Temporary PDFs, reports, screenshots and scripts lived only under
`<TEMP>/tolkira-tagged-audit-20270101` and were removed after the audit; no
generated artifacts were added to the repository. Tasks were not ticked by
this worker; task 5.1 was subsequently accepted and ticked by the coordinator.

## Host, versions and tools

- Host: Microsoft Windows 11 Pro, OS version `10.0.26300`, build
  `26300.10251`, DisplayVersion `26H2` (registry `ProductName` is the legacy
  value `Windows 10 Pro`); interactive console session. x64.
- Node `v26.15.1`, npm `12.2.3`, `playwright-core` `1.66.1`.
- PDF engine: Playwright Chromium `161.0.8219.4` (headless launch from the
  installed `chromium-1260` bundle; PDF producer `Skia/PDF m161`, PDF 1.4).
- Built CLI: `node dist/cli.js` (517,367 B, SHA-256 above).
- Tag-aware PDF readers / inspectable tools actually used:
  - **Foxit PDF Reader 2026.2.2.39862** — installed, tag-aware GUI reader.
    Opened both tagged PDFs in the interactive session; window titles showed
    `Tagged audit EN - Foxit PDF Reader` and `Tagged audit DE - Foxit PDF
    Reader`, both with page indicator `1 / 12`. Its `FoxitDocWnd` exposed no
    UIA patterns/children and its MSAA object exposed a single unnamed
    document client with no text/children, so Foxit was used for
    opening/page-count and visual checks, not for programmatic text/tag
    extraction.
  - **Microsoft Edge 159.0.4402.78** — Chromium PDF viewer (PDFium),
    launched with a temporary profile, `--force-renderer-accessibility` and
    the tagged en PDF. Read its UIA accessibility tree and `TextPattern`;
    used as a second tag-aware reader/accessibility-tree inspection. Edge is
    a PDF viewer, not a screen reader.
  - **Poppler 24.04.0** (`pdfinfo`, `pdfinfo -struct`, `pdfinfo -struct-text`,
    `pdftotext`, `pdfimages`, `pdftoppm`) from the installed MiKTeX
    distribution — tag-aware structure extraction, text/image parity and
    page rendering to temporary PNGs for visual spot-checks.
  - Temporary read-only Node `v26.15.1` scripts (PDF object/Flate-stream
    parsing, catalog/ParentTree/MCID/StructElem/Alt/Lang/link checks; not
    committed) for independent structural evidence.
- **Screen-reader availability:** Windows Narrator
  (`10.0.26100.10075`, German UI "Sprachausgabe") is installed and its
  process could be started in the console session, but it exposed no main
  window and there is no observable/captured speech log or attended audio
  channel in this automation session. NVDA and JAWS are not installed (no
  installed app/command/uninstall entry; Foxit ships a `JAWSScripts` plugin
  but JAWS itself is absent). Narrator was stopped after the probe. **No
  spoken screen-reader traversal was performed or verified; no screen-reader
  validation is claimed.** Screen-reader behavior is a recorded limitation
  and residual risk.

## Fixtures and exact commands

Temporary root: `<TEMP>/tolkira-tagged-audit-20270101` (removed after audit).
All commands ran from the repository root with the built CLI; exit code 0
for every generation. Fresh temp files only; nothing committed.

Representative English composition (headings, steps, examples/markdown
tables, external/internal links, screenshot attachments):

```text
node dist/cli.js test/fixtures/legacy/screenshot.json \
  test/fixtures/messages/markdown-descriptions.ndjson \
  test/fixtures/messages/examples-tables-attachment.ndjson \
  --out <TEMP>/.../en/report.html --pdf <TEMP>/.../en/run.pdf --pdf-tagged \
  --title "Tagged audit EN" --locale en
```

- `screenshot.json` (legacy JSON with PNG screenshot attachment) +
  `markdown-descriptions.ndjson` (GFM headings/lists/tables/links/blockquote)
  + `examples-tables-attachment.ndjson` (Messages outline with examples table
  and JPEG/PNG screenshot attachments).
- Result: `report.html` 150,573 B; `run.pdf` 357,030 B; 12 pages; printed
  structure: 2 h1, 10 h2, 16 h3, 5 h4; 27 lists (11 ul + 16 ol), 52 li;
  5 tables (26 tr, 33 th, 169 td); 11 links; 3 screenshot attachments
  (3 thumbnails with `alt=""` + 3 full-size images with descriptive alt).

Representative German composition (German fixture/steps/UI plus tables,
links and screenshot from the shared fixtures):

```text
node dist/cli.js test/fixtures/i18n/german-testdata.json \
  test/fixtures/messages/markdown-descriptions.ndjson \
  test/fixtures/legacy/screenshot.json \
  --out <TEMP>/.../de/report.html --pdf <TEMP>/.../de/run.pdf --pdf-tagged \
  --title "Tagged audit DE" --locale de
```

- `german-testdata.json` supplies German feature/scenario names, steps,
  failure/doc string and German report UI (`--locale de`); tables/links come
  from `markdown-descriptions.ndjson` and the screenshot from
  `screenshot.json` (their content is English producer text, as noted below).
- Result: `report.html` 146,814 B; `run.pdf` 387,529 B; 12 pages; printed
  structure: 2 h1, 12 h2, 17 h3, 4 h4; 29 lists (12 ul + 17 ol), 59 li;
  5 tables (29 tr, 37 th, 181 td); 10 links; 1 screenshot attachment
  (thumbnail `alt=""` + full-size image with German descriptive alt).

Untagged parity counterparts were also generated with the same commands and
inputs without `--pdf-tagged` (en `run.pdf` 191,528 B; de 213,353 B). They
were only used for parity/default-marker checks and were removed with the
temp directory.

## Structure, marker and parity evidence

Both tagged PDFs (`pdfinfo` / raw objects / Node parser):

- `pdfinfo`: `Tagged: yes`, 12 pages, page size `595.92 x 842.88 pts (A4)`,
  producer `Skia/PDF m161`, PDF 1.4, title metadata equals `--title`
  (`Tagged audit EN` / `Tagged audit DE`).
- Catalog: `/MarkInfo <</Type /MarkInfo /Marked true>>`,
  `/StructTreeRoot`, `/ViewerPreferences <</DisplayDocTitle true>>`, `/Lang`
  `(en)` / `(de)`. `StructTreeRoot` contains `/K`, `/ParentTree`,
  `/ParentTreeNextKey` (23 en / 22 de), `/IDTree`. The `Document` StructElem
  also carries `/Lang` `(en)` / `(de)`. Info `/Title` is present. No
  `/RoleMap` is present.
- Marker counts: en `/StructTreeRoot` 2, `/MarkInfo` 2, `/Marked true` 1,
  `/StructParents` 12, `/ParentTree` 2, `/StructElem` 1273, `/Lang` 2,
  `/Title` 1, `/Alt` 3; de 2, 2, 1, 12, 2, 1332, 2, 1, 1. Untagged
  counterparts had 0 of every structure marker and `Tagged: no`.
- Every page has `/StructParents` and the same MediaBox
  `0 0 595.91998 842.88`. The ParentTree `/Nums` keys are contiguous
  (`0..22` en, `0..21` de) and equal the union of the 12 page
  `/StructParents` keys and 11/10 link-annotation `/StructParent` keys
  (`parentKeysCoverAll` verified in the temp parser). Marked content MCIDs
  are mapped through StructElems (some cross-page page arrays enter via
  `/MCR` dictionaries pointing to another page, e.g. page 12 MCID 4).
- Role inventory (StructElem objects): en 1273 = NonStruct 838, P 43, H1 2,
  H2 10, H3 16, H4 5, L 27, LI 52, Lbl 7, Table 5, TR 26, TH 33, TD 169,
  Link 11, Figure 6, Form 3, Caption 3, Strong 7, Em 3, Code 4, BlockQuote 2,
  Document 1. de 1332 = NonStruct 871, P 48, H1 2, H2 12, H3 17, H4 4,
  L 29, LI 59, Lbl 7, Table 5, TR 29, TH 37, TD 181, Link 10, Figure 2, Form
  1, Caption 1, Strong 7, Em 3, Code 4, BlockQuote 2, Document 1.
- HTML-to-PDF parity on these fixtures: printed HTML `h1..h4` counts equal
  PDF `H1..H4` counts (HTML `h5` elements: 3 en / 1 de; no H5/H6 roles
  appeared in the PDF structure tree); list `ul+ol` and `li` counts equal `L` and `LI`
  counts (27/52 en, 29/59 de); table counts/rows/header cells/data cells
  equal `Table`/`TR`/`TH`/`TD` (5/26/33/169 en, 5/29/37/181 de); HTML
  `a[href]` count equals `Link` StructElem count (11 en, 10 de).
- Tagged-vs-untagged parity for the same HTML/engine: page count (12),
  MediaBox, `pdfimages -list` output (identical; en 8 rows incl. 2 smask
  rows, de 2 image rows), and whitespace-normalized `pdftotext` text (equal;
  en 9,898 chars, de 10,837 chars) all match. Report HTML SHA-256 is
  identical tagged vs untagged (en
  `00ed5ed162ce663f526e94b97c5ddabf1b473bfc9dd2f66ca23ed3830e8e2ba6`;
  de `729573c35b8b683a0e21054747549cb696f945ac5382a74c41ef01ffa80ff202`).
  Tagged files are larger: en +165,502 B (+86.4%), de +174,176 B (+81.6%);
  no size cap involved and the advisory size-warning threshold was not
  reached.

## Reading-order, headings, lists, tables, links and alt observations

Reading order was checked in the PDF structure tree (`pdfinfo -struct-text`,
ordered by `/K`/MCID), in Edge's `TextPattern`/UIA order, and visually on
rendered pages (Poppler `pdftoppm` PNGs for en pages 1-3/6-7 and de pages
1-3; temporary only).

- **Overall traversal is logical and matches visual page order.** For en:
  kicker/P "fake-cucumber 123.45.6 / Tagged audit EN" -> `H1` "Tagged audit
  EN" -> date/counts/summary -> `H2` "Sources" -> `L`/`LI` with the three
  source cards -> `H2` "Happy HTML reporting" -> description -> scenario
  `H3` rows -> steps `L`/`LI` (When/Given/Then, status marker/sr text,
  durations) -> screenshot `Figure`/Caption -> later features -> `H2`
  "Markdown descriptions" -> `H3` "Feature guide" -> `H4` "Formats" -> ...
  -> `H1` "Run details" -> `H2` "Features", "Status distribution", "Run",
  "Run environment", "Tags", "Agent summary". German order is the same
  logical sequence with German chrome/headings (`H1` "Tagged audit DE" ->
  `H2` "Was passiert ist" -> "Aufmerksamkeit erforderlich" -> "Quellen" ->
  `H2` "Kontoeröffnung ..." / `H3` "Überweisung ohne Deckung" etc. ->
  features -> `H1` "Laufdetails" -> "Features"/"Statusverteilung"/"Lauf"/
  "Laufumgebung"/"Tags"/"Agenten-Zusammenfassung"). Two `H1` elements are
  printed per document (report title and the "Run details"/"Laufdetails"
  panel title); existing report markup, noted but not proven a semantic
  defect.
- **Edge UIA spot-check:** page 1 accessible order started with the kicker,
  title, metadata, summary, `Sources` list and feature/scenario text in the
  same order; page 2 exposed the step `ListItem` followed by the screenshot
  `Image` with its alt name, then the remaining steps, hook list and feature
  footer. Edge exposed roles `Text`, `List` (25), `ListItem` (47), `Table`
  (4), `DataItem` (63), `Hyperlink` (11), `Image` (6), `Group` (12),
  `Document` (1). No heading control role was exposed (headings appeared as
  `Text`), and only 4 of the 5 PDF tables appeared as `Table`; the large
  examples data table on page 6 was flattened into one `Text` element in
  Edge even though the PDF structure tree has `Table`/`TR`/`TH`/`TD`. Each
  full screenshot appeared as two adjacent `Image` elements with the same
  alt name (outer Figure wrapper + inner Figure). These are reader/engine
  mapping behaviors, not Tagged-PDF markers missing from the file.
- **Headings/text:** `H1`-`H4` roles match printed HTML heading levels/counts
  (including German headings and escaped hostile feature name in
  `german-testdata` rendered as literal text, not markup). `pdfinfo
  -struct-text` text order matched the visible single-column flow; Edge
  `TextPattern` started with the same header/title/metadata and page text.
  Poppler emitted warnings on Chromium's tags (below).
- **Lists:** structure tree has `L`/`LI`/`Lbl` with HTML list parity;
  sources, steps (`<ol class="steps" aria-label="Steps and hooks">`), hooks,
  feature/tag summaries and markdown bullet/ordered lists traverse in
  expected order. Nested markdown list items appear as nested lists in the
  structure tree and in Poppler/Edge order.
- **Tables:** all 5 tables have `Table` -> `TR` -> `TH`/`TD` with exact
  HTML row/header/cell counts; reading order is row-major (`id`/`name`
  repeated columns, `Name`/`Value` `alpha`/`beta`, examples `n`/`1`,
  feature matrix, tag matrix) in the structure tree and Poppler `-struct-text`.
  No table `Caption` structure tags were observed (the 3/1 `Caption`
  elements belong to screenshot figures); HTML tables use a `role="region"
  aria-label` wrapper instead.
- **Links:** 11/10 `Link` StructElems with `OBJR` link annotations; en 11
  annotations all `/URI` actions (`GitHub Actions` CI/commit links,
  markdown `https://example.com/...`, `http://...`, `mailto:...`, rule link);
  de 7 `/URI` plus 3 internal `/Dest` links (`/feature-1`, `/incident` x2).
  Link text (`GitHub Actions`, `99684bc`, `HTTPS link`, `mail link`, etc.)
  is inside/adjacent to `Link` in structure order. Annotation clicks were not
  exercised.
- **Images / alt / screenshots:** Full-size screenshots are present in both
  documents (visual PNG pages confirm en page 2 and pages 6-7 screenshots
  with captions; de page 3 screenshot and page 2 thumbnail). Structure:
  outer `Figure` (no `/Alt`) -> `Form` (`/A` `/PrintField` with `Role /pb`
  and `Desc` "View full size: ..." / de "In voller Größe anzeigen: ...") ->
  inner `Figure` with `/Alt` (exact HTML alt; en 3 alts such as "Screenshot
  for Fred wants to see passing scenarios ... attachment.png (image/png)";
  de 1 UTF-16BE hex `/Alt` decoding to "Screenshot für Fred wants to see
  passing scenarios ... attachment.png (image/png)") -> `Caption`
  `attachment.png (image/png)`. Edge exposes the exact alt as `Image` name
  (twice per screenshot). Decorative thumbnails (`<img class="thumb"
  alt="">`) are drawn outside any marked-content sequence and have no
  `/Artifact` marker (en X15 page 1, X31 page 6, X35 page 7; de X24 page 2);
  they are not in the structure tree and not exposed as Edge images, but are
  untagged rendered content. Full-size image draws are inside `/Figure`
  `BDC` sequences (en Figure#11/X22, Figure#17/X31, Figure#33/X37; de
  Figure#12/X28).
- **Poppler warnings (tag-aware reader):** `pdfinfo -struct` and
  `-struct-text` reported `Syntax Error: StructElem object is wrong type
  (Strong)` / `(Em)` and `Syntax Warning: Wrong Attribute 'Role' in element
  Form` / `'Desc' in element Form`. The raw PDFs contain `/S /Strong` (7) and
  `/S /Em` (3) and Form `/PrintField` attribute dictionaries, with no
  `/RoleMap`; these come from Chromium's Skia/PDF tagger on standard HTML
  `<strong>`/`<em>`/`<button>` markup. Poppler still produced the full
  structure tree/text; this is an engine/reader compatibility warning, not
  a Tolkira report-markup change.

## Defects and follow-up recommendation

No proven report-markup semantic defect was found in this spot-check; residual
Chromium/reader quirks below are recorded as a trigger-only decision (B-100 in
`docs/BACKLOG.md`), not bundled as a defect. Observations that are
Chromium-tagger or reader-mapping issues, not report-markup defects in this
change:

1. Chromium emits non-standard `Strong`/`Em` structure roles without
   `/RoleMap` and Form `PrintField` attributes that Poppler 24.04.0 warns
   about; other readers/validators may behave differently.
2. Chromium renders the report's decorative `alt=""` thumbnail images outside
   marked content without an `/Artifact` marker (untagged content; ignored by
   Edge's accessibility tree). If accessibility checkers later require
   artifact marking, this would be a separate report-markup/engine follow-up,
   not bundled here.
3. Edge/PDFium exposed duplicate `Image` names for the nested screenshot
   figure wrappers, flattened the large examples data table on page 6 to
   `Text`, and did not expose heading roles.

Per issue-tracker rules, no GitHub issue was filed; the residual quirks above
are recorded as decision row B-100 in `docs/BACKLOG.md` with a concrete revisit
trigger.

## Residual limits and non-certification

- **Best-effort spot-check only; not compliance certification.** No PDF/UA,
  WCAG, Section 508 or other accessibility compliance claim, validator run or
  certification; automated marker/parity tests are necessary but not
  sufficient and this manual check is a subset of fixtures/readers.
- **No screen-reader validation.** Narrator is present and startable on this
  host but its speech output could not be observed in this automation
  session; NVDA/JAWS are absent. Edge UIA/structure inspection is not a
  substitute for a spoken screen-reader pass. Manual reading-order and
  screen-reader validation remains required before relying on the PDF for
  accessibility.
- **Version/engine scope.** Observations apply to Playwright/Chromium
  `1.66.1` / `161.0.8219.4` (Skia/PDF m161) on this Windows 11 host only;
  marker assertions apply to supported Playwright/Chromium versions. An
  engine that accepts but ignores `tagged` is not runtime-detected by
  Tolkira; this audit used the installed engine and verified markers on it.
- **Reader/tool limits.** Foxit was opened and displayed 12 pages for both
  PDFs but exposed no programmatic document text/patterns through UIA/MSAA in
  this probe; Edge is a browser PDF viewer, not a screen reader; Poppler
  24.04.0 emitted warnings on Chromium tags; link annotation clicking and
  form interaction were not exercised; the German report uses German
  fixture/UI/page chrome with English producer markdown/screenshot content.
- **Other limits.** Only two generated documents were inspected (plus
  untagged parity counterparts); no PDF/UA validator, other screen reader,
  macOS/Linux host or Adobe Acrobat reader was available/used. Tagged outputs
  were measured larger than untagged on these larger fixtures; no hard size
  cap/compression was added. Chromium PDF metadata/IDs are non-deterministic.

## Task 5.1 status

Manual reading-order/structure spot-check evidence is complete and recorded
here, including the explicit screen-reader-unavailable/unverifiable
limitation above. No tasks were ticked and no files other than this
`manual-audit.md` were created or edited by this audit worker; task 5.1 was
subsequently accepted and ticked by the coordinator.
