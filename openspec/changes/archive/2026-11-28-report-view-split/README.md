# report-view-split

Split the 1,076-line `src/render/report.ts` into deep view modules — `steps.ts`, `scenarios.ts` and `incident.ts` — keeping `report.ts` as the report-view shell under the recorded ~800-line trigger, with every output byte, golden and characterisation hash identical and no markup, CSS, class-name or client-script change.
