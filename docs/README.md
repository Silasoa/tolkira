# Documentation

Start here for product, architecture, compatibility and agent-facing docs.

- [Product](PRODUCT.md) — vision, audience, scope and non-goals.
- [Architecture](ARCHITECTURE.md) — system shape and [ADRs](adr/).
- [Design](../DESIGN.md) — report design system, components and renderer modules.
- [Compatibility](COMPATIBILITY.md) — migration from `cucumber-html-reporter`.
- [Comparison](COMPARISON.md) — dated report-shell comparison with the old
  reporter; later report outputs are out of scope.
- [Localisation](I18N.md) — report locales, catalogs, German glossary and the
  translation checklist.
- [Cucumber compatibility](CUCUMBER-COMPATIBILITY.md) — tested producers and versions.
- [JUnit XML](JUNIT-XML.md) — basic-mode mapping and limits.
- [Playwright JSON](PLAYWRIGHT-JSON.md) — native adapter mapping, path roots and limits.
- [Email summary](EMAIL.md) — opt-in HTML mail body, shared heading wrap and byte notes, CLI/API, privacy and CI mail steps.
- [PDF export](PDF.md) - opt-in Playwright Chromium PDF, install, `--pdf-format`, `--pdf-paper`, `--pdf-footer`, `--pdf-sandbox`, `--pdf-tagged` (off by default, Chromium best-effort structure, no compliance claim), `--pdf-header`, `--pdf-page-numbers`, `--pdf-timeout`, CLI/API, advisory PDF size warning via shared `--max-size` (default 10 MB) and limits.
- [Drop-in host validation](DROP-IN-VALIDATION.md) — real host projects for releases and major adapter/report changes.
- [Agent interface](AGENT-INTERFACE.md) — JSON summary schema, capabilities,
  manifest, artifact index and CLI contract.
- [Agent snippet](AGENT-SNIPPET.md) — copy-paste block for an `AGENTS.md`, a skill or a tool description.
- [Glossary](../GLOSSARY.md) — shared terms for the model, report and agents.
- [Contributing](../CONTRIBUTING.md) — local gate, commit hygiene and the
  release checklist.
- [CI output](CI.md) — GitHub, Azure and `--ci generic` (0.9 or newer)
  annotations, `--details` source locations and Markdown detail lines, the
  Markdown artifact index, Jenkins HTML Publisher, sharded reports, GitLab and
  step-summary output.
- [Limitations](LIMITATIONS.md) — dated known gaps.
- [Research](research/) — background notes; the [archive](research/archive/) is historical.
- [Specs](../openspec/) — change contracts and spec history.
- [Changelog](CHANGELOG.md) — released behaviour and migrations (Keep a Changelog; canonical docs stay authoritative for current contracts).
- [Backlog](BACKLOG.md) — open findings and decisions.
- [Technical writer](agents/technical-writer.md) — release-writing playbook:
  CHANGELOG, README, release notes, budgets and review checklist.
- [Issue and commit workflow](agents/issue-tracker.md) — issue vs backlog,
  labels, templates and commit hygiene.
- [Internal-seam template](agents/internal-seam-template.md) — byte-identical
  internal-seam wording and per-bundle delta rule.
- [Visual history](agents/visual-history.md) — local visual gallery, run
  history and optional Chromium pixel diff.
