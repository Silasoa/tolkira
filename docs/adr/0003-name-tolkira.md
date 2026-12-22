# ADR 0003 — Name: Tolkira

- Status: accepted
- Date: 2026-11-02

## Context

The name should be easy to pronounce for international users, not tied to
Cucumber/Gherkin, and not already a software product or company. Earlier
candidates (`Silta`, `Hokoku`, `Annai`, `Tulkki`, `Klarspur`, `Wegspur`,
`Guidra` and others) were rejected because they are existing companies or
software products.

## Decision

Use **Tolkira** as the product and package name. It is a coined name from the
Scandinavian word **“tolk”** (interpreter): a report interprets what happened
and bridges raw test events and the people who need to understand them.

## Consequences

- The name is easy to say (approx. TOL-kee-rah) and not framework-specific.
- We do not build a brand moat; the goal is to avoid confusion.
- The README records the name origin and the non-affiliation with Cucumber.
- Before a public release, confirm the pre-publication name-availability check
  recorded in the local gitignored `research-internal/` workspace; if a conflict
  appears, rename before release.
