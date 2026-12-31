// Generated from src/i18n/locales by scripts/build-i18n.mjs. Do not edit.
export type MessageKey =
  | "attachment.attachmentName"
  | "attachment.copyLog"
  | "attachment.copyLogLabel"
  | "attachment.screenshotFor"
  | "attachment.viewFullSize"
  | "baseline.ambiguous"
  | "baseline.badgeFixed"
  | "baseline.badgeNewFailure"
  | "baseline.filterAll"
  | "baseline.filterChanged"
  | "baseline.filterFixed"
  | "baseline.filterLabel"
  | "baseline.filterNewFailures"
  | "baseline.fixed"
  | "baseline.fixedList"
  | "baseline.heading"
  | "baseline.more"
  | "baseline.moreCapped"
  | "baseline.newFailures"
  | "baseline.newFailuresList"
  | "baseline.notInThisRun"
  | "baseline.status"
  | "baseline.stillFailing"
  | "ci.branch"
  | "ci.label"
  | "ci.revision"
  | "ci.tag"
  | "client.clipboardError"
  | "client.clipboardExample"
  | "client.clipboardFeature"
  | "client.clipboardHook"
  | "client.clipboardScenario"
  | "client.clipboardStep"
  | "client.clipboardUri"
  | "client.copied"
  | "client.copyFailed"
  | "client.copyFailure"
  | "client.copyFailureDone"
  | "client.copyFailureFailed"
  | "client.copyLog"
  | "client.empty"
  | "client.emptyPreset"
  | "client.incidentToggleCollapse"
  | "client.incidentToggleExpand"
  | "client.logCopied"
  | "client.logCopyFailed"
  | "client.searchNote"
  | "client.visibleCount"
  | "details.agentSummary"
  | "details.agentSummaryJson"
  | "details.agentSummaryNote"
  | "details.attachmentSize"
  | "details.attachments"
  | "details.cpu"
  | "details.customMetadata"
  | "details.durationNote"
  | "details.featureSpend"
  | "details.features"
  | "details.fullSummary"
  | "details.hooks"
  | "details.inputData"
  | "details.inputFiles"
  | "details.largestAttachments"
  | "details.matrixHint"
  | "details.matrixLabel"
  | "details.os"
  | "details.passRateNote"
  | "details.path"
  | "details.producer"
  | "details.protocol"
  | "details.reportHtml"
  | "details.run"
  | "details.runAttachments"
  | "details.runEnvironment"
  | "details.runtime"
  | "details.scenarios"
  | "details.sizeNote"
  | "details.source"
  | "details.statusDistribution"
  | "details.steps"
  | "details.tab"
  | "details.tagFailed"
  | "details.tagScenarios"
  | "details.tagSkipped"
  | "details.tags"
  | "details.tagsLabel"
  | "details.tagsNote"
  | "details.tagsRemaining"
  | "details.testTime"
  | "details.title"
  | "email.attachments"
  | "email.duration"
  | "email.empty"
  | "email.errorLabel"
  | "email.failedTitle"
  | "email.features"
  | "email.footer"
  | "email.generated"
  | "email.metadataLabel"
  | "email.moreFailures"
  | "email.noFailures"
  | "email.noFailuresStatus"
  | "email.passRate"
  | "email.passRateNote"
  | "email.reportMissing"
  | "email.reportNote"
  | "email.steps"
  | "email.title"
  | "email.unexecuted"
  | "format.attemptedRatio"
  | "format.bytes"
  | "format.emptyRatio"
  | "format.megabytes"
  | "format.noAttempts"
  | "format.passedOfAttempted"
  | "format.skippedNotAttempts"
  | "format.specFiles"
  | "lightbox.close"
  | "lightbox.label"
  | "markdown.descriptionTable"
  | "matrix.feature"
  | "matrix.scenarioTime"
  | "matrix.total"
  | "report.allTags"
  | "report.attachmentCount"
  | "report.attachmentSkipMissing"
  | "report.attachmentSkipMore"
  | "report.attachmentSkipNonLocal"
  | "report.attachmentSkipNotRegular"
  | "report.attachmentSkipNotice"
  | "report.attachmentSkipOutside"
  | "report.attachmentSkipUnreadable"
  | "report.attachmentSkipWhere"
  | "report.attachmentSkipWhereStatic"
  | "report.attachments"
  | "report.attemptMeta"
  | "report.collapseAll"
  | "report.copyFailure"
  | "report.dataTable"
  | "report.diagnostic.ambiguous"
  | "report.diagnostic.ambiguousSummary"
  | "report.diagnostic.undefined"
  | "report.diagnostic.undefinedSuggestions"
  | "report.earlierAttempt"
  | "report.earlierAttemptImage"
  | "report.earlierAttempts"
  | "report.exampleLabel"
  | "report.examplesLabel"
  | "report.expandAll"
  | "report.failedOnly"
  | "report.featureCount"
  | "report.featureCounts"
  | "report.featureCountsAttention"
  | "report.featureCountsZero"
  | "report.featureCountsZeroAttention"
  | "report.featureMeta"
  | "report.finalAttemptMeta"
  | "report.flakyBadge"
  | "report.flakySummary"
  | "report.footer"
  | "report.hookCount"
  | "report.incidentHeading"
  | "report.incidentMore"
  | "report.incidentNoEvidence"
  | "report.incidentRunFailed"
  | "report.incidentShownAbove"
  | "report.noMatches"
  | "report.noScenarios"
  | "report.notExecuted"
  | "report.outlineLabel"
  | "report.passedHooks"
  | "report.ruleMeta"
  | "report.run"
  | "report.runHooks"
  | "report.scenarioCount"
  | "report.scenarioMeta"
  | "report.scenarioWithResults"
  | "report.searchLabel"
  | "report.searchPlaceholder"
  | "report.slowestHeading"
  | "report.slowestList"
  | "report.slowestNote"
  | "report.sourceFrom"
  | "report.startedMeta"
  | "report.stepCount"
  | "report.steps"
  | "report.stepsAndHooks"
  | "report.tab"
  | "report.tag"
  | "report.testTime"
  | "report.testTimeTitle"
  | "report.unexecuted"
  | "report.unnamedScenario"
  | "report.views"
  | "status.ambiguous"
  | "status.failed"
  | "status.passed"
  | "status.pending"
  | "status.skipped"
  | "status.undefined"
  | "status.unknown"
  | "trends.current"
  | "trends.duration"
  | "trends.flaky"
  | "trends.flakyNote"
  | "trends.flakyShare"
  | "trends.flakyShareBelow"
  | "trends.newestFirst"
  | "trends.passRate"
  | "trends.passRateNote"
  | "trends.path"
  | "trends.recorded"
  | "trends.recordedRuns"
  | "trends.runs"
  | "trends.sparkLead"
  | "trends.status"
  | "trends.tab"
  | "trends.tableHint"
  | "trends.tableLabel"
  | "trends.title"
  | "trends.titleColumn"
  | "trends.total"
  | "triage.featureCount"
  | "triage.firstFailure"
  | "triage.lead"
  | "triage.moreBelow"
  | "triage.moreInReport"
  | "triage.moreInputs"
  | "triage.needsAttention"
  | "triage.scenarioCount"
  | "triage.showMore"
  | "triage.sources";

export const en: Record<MessageKey, string> = {
  "attachment.attachmentName": "Attachment {name}",
  "attachment.copyLog": "Copy log",
  "attachment.copyLogLabel": "Copy log {name}",
  "attachment.screenshotFor": "Screenshot for {context}: {name}",
  "attachment.viewFullSize": "View full size: {label}",
  "baseline.ambiguous": "{count, plural, one {Ambiguous group} other {Ambiguous groups}}",
  "baseline.badgeFixed": "Fixed",
  "baseline.badgeNewFailure": "New failure",
  "baseline.filterAll": "All",
  "baseline.filterChanged": "Changed",
  "baseline.filterFixed": "Fixed",
  "baseline.filterLabel": "Baseline change",
  "baseline.filterNewFailures": "New failures",
  "baseline.fixed": "Fixed",
  "baseline.fixedList": "Fixed",
  "baseline.heading": "Compared with baseline",
  "baseline.more": "{count, plural, one {# more scenario is in the JSON summary; use --json.} other {# more scenarios are in the JSON summary; use --json.}}",
  "baseline.moreCapped": "{count, plural, one {# more scenario is in the JSON summary of {total} (up to {cap});} other {# more scenarios are in the JSON summary of {total} (up to {cap});}} {missing, plural, one {# is only counted. Use --json.} other {# are only counted. Use --json.}}",
  "baseline.newFailures": "{count, plural, one {New failure} other {New failures}}",
  "baseline.newFailuresList": "New failures",
  "baseline.notInThisRun": "Not in this run",
  "baseline.status": "Baseline status: {status}",
  "baseline.stillFailing": "Still failing",
  "ci.branch": "Branch",
  "ci.label": "CI",
  "ci.revision": "Revision",
  "ci.tag": "Tag",
  "client.clipboardError": "Error:",
  "client.clipboardExample": "Example:",
  "client.clipboardFeature": "Feature:",
  "client.clipboardHook": "Hook:",
  "client.clipboardScenario": "Scenario:",
  "client.clipboardStep": "Step:",
  "client.clipboardUri": "URI:",
  "client.copied": "Copied",
  "client.copyFailed": "Copy failed",
  "client.copyFailure": "Copy failure",
  "client.copyFailureDone": "Failure details copied to clipboard.",
  "client.copyFailureFailed": "Could not copy failure details.",
  "client.copyLog": "Copy log",
  "client.empty": "No scenarios in the list match the current search or filters.",
  "client.emptyPreset": "No failed scenarios in the list match the current search or filters. Unexecuted rows are hidden by Failed only.",
  "client.incidentToggleCollapse": "Hide details",
  "client.incidentToggleExpand": "Show details",
  "client.logCopied": "Log copied to clipboard.",
  "client.logCopyFailed": "Could not copy the log.",
  "client.searchNote": "{expanded} of {visible, plural, one {# match} other {# matches}} expanded. Use Expand all scenarios to open the rest.",
  "client.visibleCount": "{visible} of {total, plural, one {# scenario} other {# scenarios}} visible",
  "details.agentSummary": "Agent summary",
  "details.agentSummaryJson": "Agent summary JSON",
  "details.agentSummaryNote": "The same run as stable JSON for CI tools and agents. Its step counts include hook entries; the HTML counts above exclude them.",
  "details.attachmentSize": "Attachment size",
  "details.attachments": "Attachments",
  "details.cpu": "CPU",
  "details.customMetadata": "Custom metadata",
  "details.durationNote": "Test time sums the final attempt per scenario and test-run hooks; Scenario time sums the final attempt per scenario. Neither is wall-clock time.",
  "details.featureSpend": "Where the run spent its scenarios and steps.",
  "details.features": "Features",
  "details.fullSummary": "Full summary:",
  "details.hooks": "Hooks",
  "details.inputData": "Input data",
  "details.inputFiles": "{count, plural, one {# file} other {# files}}",
  "details.largestAttachments": "Largest attachments",
  "details.matrixHint": "Only scenarios with results. Scroll for all status columns.",
  "details.matrixLabel": "Feature status matrix",
  "details.os": "OS",
  "details.passRateNote": "Pass rate counts attempted (non-skipped) scenarios; counts and bars include skipped.",
  "details.path": "details",
  "details.producer": "Producer",
  "details.protocol": "Protocol",
  "details.reportHtml": "Report HTML",
  "details.run": "Run",
  "details.runAttachments": "Run attachments",
  "details.runEnvironment": "Run environment",
  "details.runtime": "Runtime",
  "details.scenarios": "Scenarios",
  "details.sizeNote": "Input bytes are the report file sizes; attachment bytes are decoded payloads from inline or external files. The rows are contributions and do not add up.",
  "details.source": "Source",
  "details.statusDistribution": "Status distribution",
  "details.steps": "Steps (excl. hooks)",
  "details.tab": "Details",
  "details.tagFailed": "Failed",
  "details.tagScenarios": "Executed",
  "details.tagSkipped": "Skipped",
  "details.tags": "Tags",
  "details.tagsLabel": "Tag overview",
  "details.tagsNote": "Executed counts every executed scenario, including pending, undefined and ambiguous; Failed and Skipped count only those statuses. A tag that appears only on unexecuted rows shows 0, failing tags come first, and the overview ignores the toolbar filter.",
  "details.tagsRemaining": "Showing {shown} of {total} tags",
  "details.testTime": "Test time",
  "details.title": "Run details",
  "email.attachments": "Attachments in the run",
  "email.duration": "Duration",
  "email.empty": "No scenarios in this run.",
  "email.errorLabel": "Error",
  "email.failedTitle": "Failed scenarios",
  "email.features": "Features",
  "email.footer": "Generated by Tolkira. One file. No network requests. No tracking.",
  "email.generated": "Generated: {date}",
  "email.metadataLabel": "Metadata",
  "email.moreFailures": "{count, plural, one {# more failed scenario} other {# more failed scenarios}}",
  "email.noFailures": "No failed scenarios.",
  "email.noFailuresStatus": "No failed scenarios. Run status: {status}.",
  "email.passRate": "Pass rate",
  "email.passRateNote": "The pass rate counts only executed (non-skipped) scenarios.",
  "email.reportMissing": "No full report is attached.",
  "email.reportNote": "Full report: {name}. Attach or share it separately.",
  "email.steps": "Steps",
  "email.title": "{title} — {status}",
  "email.unexecuted": "{count} unexecuted",
  "format.attemptedRatio": "{passed} / {attempted} attempted",
  "format.bytes": "{count} bytes",
  "format.emptyRatio": "0 / 0 passed",
  "format.megabytes": "{count} MiB",
  "format.noAttempts": "No scenarios attempted",
  "format.passedOfAttempted": "{passed} of {attempted, plural, one {# attempted scenario} other {# attempted scenarios}} passed",
  "format.skippedNotAttempts": "Skipped scenarios are results, not pass attempts.",
  "format.specFiles": "{count, plural, one {# spec file} other {# spec files}}",
  "lightbox.close": "Close",
  "lightbox.label": "Full-size attachment",
  "markdown.descriptionTable": "Description table",
  "matrix.feature": "Feature",
  "matrix.scenarioTime": "Scenario time",
  "matrix.total": "Total",
  "report.allTags": "All tags",
  "report.attachmentCount": "{count, plural, one {# attachment} other {# attachments}}",
  "report.attachmentSkipMissing": "missing",
  "report.attachmentSkipMore": "{count, plural, one {# more was skipped.} other {# more were skipped.}}",
  "report.attachmentSkipNonLocal": "non-local",
  "report.attachmentSkipNotRegular": "not a regular file",
  "report.attachmentSkipNotice": "{count, plural, one {# path attachment was skipped.} other {# path attachments were skipped.}}",
  "report.attachmentSkipOutside": "outside the allowed roots",
  "report.attachmentSkipUnreadable": "unreadable",
  "report.attachmentSkipWhere": "See the affected scenarios on the Report tab.",
  "report.attachmentSkipWhereStatic": "See the affected scenarios in the report.",
  "report.attachments": "Attachments",
  "report.attemptMeta": "Attempt: {count}",
  "report.collapseAll": "Collapse all scenarios",
  "report.copyFailure": "Copy failure",
  "report.dataTable": "Data table for: {step}",
  "report.diagnostic.ambiguous": "Multiple matching step definitions found:",
  "report.diagnostic.ambiguousSummary": "Multiple matching step definitions found",
  "report.diagnostic.undefined": "No step definition found.",
  "report.diagnostic.undefinedSuggestions": "No step definition found. Implement with the snippet(s) below:",
  "report.earlierAttempt": "Attempt {count}",
  "report.earlierAttemptImage": "Earlier attempt {count}",
  "report.earlierAttempts": "{count, plural, one {Earlier attempts ({shown})} other {Earlier attempts ({shown} of {total})}}",
  "report.exampleLabel": "example {example}",
  "report.examplesLabel": "Examples {examples}",
  "report.expandAll": "Expand all scenarios",
  "report.failedOnly": "Failed only",
  "report.featureCount": "{count, plural, one {# feature} other {# features}}",
  "report.featureCounts": "{passed} passed of {attempted} attempted",
  "report.featureCountsAttention": "{passed} passed of {attempted} attempted · {attention}",
  "report.featureCountsZero": "{passed} of 0 passed",
  "report.featureCountsZeroAttention": "{passed} of 0 passed · {attention}",
  "report.featureMeta": "Feature: {name}",
  "report.finalAttemptMeta": "Final attempt",
  "report.flakyBadge": "flaky",
  "report.flakySummary": "{count} tagged @flaky",
  "report.footer": "Generated by Tolkira. Single file. No network requests. Attachments are embedded when available.",
  "report.hookCount": "{count, plural, one {# hook} other {# hooks}}",
  "report.incidentHeading": "What happened",
  "report.incidentMore": "{count, plural, one {# more incident in the list} other {# more incidents in the list}}",
  "report.incidentNoEvidence": "No evidence attached.",
  "report.incidentRunFailed": "Run failed",
  "report.incidentShownAbove": "Shown above",
  "report.noMatches": "No scenarios in the list match the current search or filters.",
  "report.noScenarios": "No scenarios in this report.",
  "report.notExecuted": "Not executed",
  "report.outlineLabel": "Scenario Outline {outline}",
  "report.passedHooks": "Passed hooks",
  "report.ruleMeta": "Rule: {name}",
  "report.run": "Run",
  "report.runHooks": "Hooks",
  "report.scenarioCount": "{count, plural, one {# scenario} other {# scenarios}}",
  "report.scenarioMeta": "Scenario: {name}",
  "report.scenarioWithResults": "{count, plural, one {# scenario with results} other {# scenarios with results}}",
  "report.searchLabel": "Search scenarios",
  "report.searchPlaceholder": "Search scenario, feature or tag",
  "report.slowestHeading": "Slowest scenarios",
  "report.slowestList": "Slowest scenarios",
  "report.slowestNote": "Top {count} by scenario duration.",
  "report.sourceFrom": "from {file}",
  "report.startedMeta": "Started: {date}",
  "report.stepCount": "{count, plural, one {# step} other {# steps}}",
  "report.steps": "Steps",
  "report.stepsAndHooks": "Steps and hooks",
  "report.tab": "Report",
  "report.tag": "Tag",
  "report.testTime": "Test time",
  "report.testTimeTitle": "Sum of the final attempt per scenario and run hooks",
  "report.unexecuted": "{count} unexecuted",
  "report.unnamedScenario": "(unnamed)",
  "report.views": "Report views",
  "status.ambiguous": "Ambiguous",
  "status.failed": "Failed",
  "status.passed": "Passed",
  "status.pending": "Pending",
  "status.skipped": "Skipped",
  "status.undefined": "Undefined",
  "status.unknown": "Unknown",
  "trends.current": "Current",
  "trends.duration": "Duration",
  "trends.flaky": "Flaky",
  "trends.flakyNote": "Flaky counts executed, non-skipped scenarios tagged @flaky or passed after a retry. A tagged final failure counts; a retried final failure counts only when tagged. The share is not a flake probability. The run's tagged @flaky count can differ in either direction, runs recorded before this field show —, and legacy JSON has no retry data (attempt 0), so it is tag-only.",
  "trends.flakyShare": "Flaky share",
  "trends.flakyShareBelow": "&lt;{percent}",
  "trends.newestFirst": "Newest first",
  "trends.passRate": "Pass rate",
  "trends.passRateNote": "Pass rate counts attempted (non-skipped) scenarios",
  "trends.path": "History / trends",
  "trends.recorded": "Recorded",
  "trends.recordedRuns": "Recorded runs",
  "trends.runs": "{count, plural, one {# run} other {# runs}}",
  "trends.sparkLead": "Pass rate, oldest to newest. The table is newest first; runs without attempted scenarios are skipped.",
  "trends.status": "Status",
  "trends.tab": "Trends",
  "trends.tableHint": "Scroll for status, counts, pass rate, flaky count, flaky share and duration.",
  "trends.tableLabel": "Recorded runs",
  "trends.title": "Trends",
  "trends.titleColumn": "Title",
  "trends.total": "Total",
  "triage.featureCount": "{count, plural, one {# feature} other {# features}}",
  "triage.firstFailure": "First failure:",
  "triage.lead": "{need} of {total, plural, one {# scenario} other {# scenarios}} {need, plural, one {needs} other {need}} attention.",
  "triage.moreBelow": "{count, plural, one {# more feature below.} other {# more features below.}}",
  "triage.moreInReport": "+{count} more in the report",
  "triage.moreInputs": "{count, plural, one {# more input} other {# more inputs}}",
  "triage.needsAttention": "Needs attention",
  "triage.scenarioCount": "{count, plural, one {# scenario} other {# scenarios}}",
  "triage.showMore": "{count, plural, one {Show # more feature} other {Show # more features}}",
  "triage.sources": "Sources",
};

export const de: Record<MessageKey, string> = {
  "attachment.attachmentName": "Anhang {name}",
  "attachment.copyLog": "Protokoll kopieren",
  "attachment.copyLogLabel": "Protokoll {name} kopieren",
  "attachment.screenshotFor": "Screenshot für {context}: {name}",
  "attachment.viewFullSize": "In voller Größe anzeigen: {label}",
  "baseline.ambiguous": "{count, plural, one {Mehrdeutige Gruppe} other {Mehrdeutige Gruppen}}",
  "baseline.badgeFixed": "Behoben",
  "baseline.badgeNewFailure": "Neuer Fehler",
  "baseline.filterAll": "Alle",
  "baseline.filterChanged": "Geändert",
  "baseline.filterFixed": "Behoben",
  "baseline.filterLabel": "Baseline-Änderung",
  "baseline.filterNewFailures": "Neue Fehler",
  "baseline.fixed": "Behoben",
  "baseline.fixedList": "Behoben",
  "baseline.heading": "Vergleich mit Baseline",
  "baseline.more": "{count, plural, one {# weiteres Szenario steht in der JSON-Zusammenfassung; siehe --json.} other {# weitere Szenarien stehen in der JSON-Zusammenfassung; siehe --json.}}",
  "baseline.moreCapped": "{count, plural, one {# weiteres Szenario steht in der JSON-Zusammenfassung von {total} (bis zu {cap});} other {# weitere Szenarien stehen in der JSON-Zusammenfassung von {total} (bis zu {cap});}} {missing, plural, one {# wird nur gezählt. Siehe --json.} other {# werden nur gezählt. Siehe --json.}}",
  "baseline.newFailures": "{count, plural, one {Neuer Fehler} other {Neue Fehler}}",
  "baseline.newFailuresList": "Neue Fehler",
  "baseline.notInThisRun": "Nicht in diesem Lauf",
  "baseline.status": "Baseline-Status: {status}",
  "baseline.stillFailing": "Weiterhin fehlgeschlagen",
  "ci.branch": "Branch",
  "ci.label": "CI",
  "ci.revision": "Revision",
  "ci.tag": "Tag",
  "client.clipboardError": "Fehler:",
  "client.clipboardExample": "Beispiel:",
  "client.clipboardFeature": "Feature:",
  "client.clipboardHook": "Hook:",
  "client.clipboardScenario": "Szenario:",
  "client.clipboardStep": "Schritt:",
  "client.clipboardUri": "URI:",
  "client.copied": "Kopiert",
  "client.copyFailed": "Kopieren fehlgeschlagen",
  "client.copyFailure": "Fehlerdetails kopieren",
  "client.copyFailureDone": "Fehlerdetails in die Zwischenablage kopiert.",
  "client.copyFailureFailed": "Fehlerdetails konnten nicht kopiert werden.",
  "client.copyLog": "Protokoll kopieren",
  "client.empty": "Keine Szenarien in der Liste entsprechen der aktuellen Suche oder den Filtern.",
  "client.emptyPreset": "Keine fehlgeschlagenen Szenarien in der Liste entsprechen der aktuellen Suche oder den Filtern. Nicht ausgeführte Zeilen werden durch den Filter „Nur fehlgeschlagene“ ausgeblendet.",
  "client.incidentToggleCollapse": "Details ausblenden",
  "client.incidentToggleExpand": "Details einblenden",
  "client.logCopied": "Protokoll in die Zwischenablage kopiert.",
  "client.logCopyFailed": "Das Protokoll konnte nicht kopiert werden.",
  "client.searchNote": "{expanded} von {visible, plural, one {# Treffer} other {# Treffern}} erweitert. Alle Szenarien ausklappen, um die übrigen zu öffnen.",
  "client.visibleCount": "{visible} von {total, plural, one {# Szenario} other {# Szenarien}} sichtbar",
  "details.agentSummary": "Agenten-Zusammenfassung",
  "details.agentSummaryJson": "Agenten-Zusammenfassung JSON",
  "details.agentSummaryNote": "Derselbe Lauf als stabiles JSON für CI-Werkzeuge und Agenten. Die Schrittzahlen enthalten Hook-Einträge; die oben angezeigten Zahlen schließen sie nicht ein.",
  "details.attachmentSize": "Anhangsgröße",
  "details.attachments": "Anhänge",
  "details.cpu": "CPU",
  "details.customMetadata": "Benutzerdefinierte Metadaten",
  "details.durationNote": "Die Testzeit summiert den letzten Versuch je Szenario und die Lauf-Hooks; die Szenariozeit summiert den letzten Versuch je Szenario. Beides ist keine Wanduhrzeit.",
  "details.featureSpend": "Wie sich Szenarien und Schritte auf die Features verteilen.",
  "details.features": "Features",
  "details.fullSummary": "Vollständige Zusammenfassung:",
  "details.hooks": "Hooks",
  "details.inputData": "Eingabedaten",
  "details.inputFiles": "{count, plural, one {# Datei} other {# Dateien}}",
  "details.largestAttachments": "Größte Anhänge",
  "details.matrixHint": "Nur Szenarien mit Ergebnissen. Für alle Statusspalten scrollen.",
  "details.matrixLabel": "Feature-Statusmatrix",
  "details.os": "Betriebssystem",
  "details.passRateNote": "Die Erfolgsquote zählt ausgeführte (nicht übersprungene) Szenarien; Anzahlen und Balken enthalten übersprungene Szenarien.",
  "details.path": "Details",
  "details.producer": "Erzeuger",
  "details.protocol": "Protokoll",
  "details.reportHtml": "Bericht-HTML",
  "details.run": "Lauf",
  "details.runAttachments": "Laufanhänge",
  "details.runEnvironment": "Laufumgebung",
  "details.runtime": "Laufzeit",
  "details.scenarios": "Szenarien",
  "details.sizeNote": "Eingabe-Bytes sind die Größen der Berichtsdateien; Anhangs-Bytes sind dekodierte Nutzlasten aus eingebetteten oder externen Dateien. Die Zeilen sind Anteile und ergeben keine Summe.",
  "details.source": "Quelle",
  "details.statusDistribution": "Statusverteilung",
  "details.steps": "Schritte (ohne Hooks)",
  "details.tab": "Details",
  "details.tagFailed": "Fehlgeschlagen",
  "details.tagScenarios": "Ausgeführt",
  "details.tagSkipped": "Übersprungen",
  "details.tags": "Tags",
  "details.tagsLabel": "Tag-Übersicht",
  "details.tagsNote": "„Ausgeführt“ zählt jedes ausgeführte Szenario, einschließlich ausstehender, undefinierter und mehrdeutiger Szenarien; „Fehlgeschlagen“ und „Übersprungen“ zählen nur Szenarien mit diesem Status. Tags, die nur auf nicht ausgeführten Szenarien vorkommen, zeigen 0; Tags mit Fehlern stehen oben, und die Übersicht bleibt vom Filter unberührt.",
  "details.tagsRemaining": "{shown} von {total, plural, one {# Tag} other {# Tags}} angezeigt",
  "details.testTime": "Testzeit",
  "details.title": "Laufdetails",
  "email.attachments": "Anhänge im Lauf",
  "email.duration": "Dauer",
  "email.empty": "Keine Szenarien in diesem Lauf.",
  "email.errorLabel": "Fehler",
  "email.failedTitle": "Fehlgeschlagene Szenarien",
  "email.features": "Features",
  "email.footer": "Erstellt von Tolkira. Eine Datei. Keine Netzwerkanfragen. Kein Tracking.",
  "email.generated": "Erstellt: {date}",
  "email.metadataLabel": "Metadaten",
  "email.moreFailures": "{count, plural, one {# weiteres fehlgeschlagenes Szenario} other {# weitere fehlgeschlagene Szenarien}}",
  "email.noFailures": "Keine fehlgeschlagenen Szenarien.",
  "email.noFailuresStatus": "Keine fehlgeschlagenen Szenarien. Laufstatus: {status}.",
  "email.passRate": "Erfolgsquote",
  "email.passRateNote": "Die Erfolgsquote zählt nur ausgeführte (nicht übersprungene) Szenarien.",
  "email.reportMissing": "Es ist kein vollständiger Bericht angehängt.",
  "email.reportNote": "Vollständiger Bericht: {name}. Bitte separat anhängen oder teilen.",
  "email.steps": "Schritte",
  "email.title": "{title} — {status}",
  "email.unexecuted": "{count} nicht ausgeführt",
  "format.attemptedRatio": "{passed} / {attempted} ausgeführt",
  "format.bytes": "{count} Byte",
  "format.emptyRatio": "0 / 0 bestanden",
  "format.megabytes": "{count} MiB",
  "format.noAttempts": "Keine Szenarien ausgeführt",
  "format.passedOfAttempted": "{passed} von {attempted, plural, one {# ausgeführten Szenario} other {# ausgeführten Szenarien}} bestanden",
  "format.skippedNotAttempts": "Übersprungene Szenarien sind Ergebnisse, keine Ausführungsversuche.",
  "format.specFiles": "{count, plural, one {# Spezifikationsdatei} other {# Spezifikationsdateien}}",
  "lightbox.close": "Schließen",
  "lightbox.label": "Anhang in voller Größe",
  "markdown.descriptionTable": "Beschreibungstabelle",
  "matrix.feature": "Feature",
  "matrix.scenarioTime": "Szenariozeit",
  "matrix.total": "Gesamt",
  "report.allTags": "Alle Tags",
  "report.attachmentCount": "{count, plural, one {# Anhang} other {# Anhänge}}",
  "report.attachmentSkipMissing": "fehlt",
  "report.attachmentSkipMore": "{count, plural, one {# weiterer wurde übersprungen.} other {# weitere wurden übersprungen.}}",
  "report.attachmentSkipNonLocal": "nicht lokal",
  "report.attachmentSkipNotRegular": "keine reguläre Datei",
  "report.attachmentSkipNotice": "{count, plural, one {# Pfad-Anhang wurde übersprungen.} other {# Pfad-Anhänge wurden übersprungen.}}",
  "report.attachmentSkipOutside": "außerhalb der erlaubten Basisverzeichnisse",
  "report.attachmentSkipUnreadable": "nicht lesbar",
  "report.attachmentSkipWhere": "Siehe die betroffenen Szenarien im Tab „Bericht“.",
  "report.attachmentSkipWhereStatic": "Siehe die betroffenen Szenarien im Bericht.",
  "report.attachments": "Anhänge",
  "report.attemptMeta": "Versuch: {count}",
  "report.collapseAll": "Alle Szenarien einklappen",
  "report.copyFailure": "Fehlerdetails kopieren",
  "report.dataTable": "Datentabelle für: {step}",
  "report.diagnostic.ambiguous": "Mehrere passende Schrittdefinitionen gefunden:",
  "report.diagnostic.ambiguousSummary": "Mehrere passende Schrittdefinitionen gefunden",
  "report.diagnostic.undefined": "Keine Schrittdefinition gefunden.",
  "report.diagnostic.undefinedSuggestions": "Keine Schrittdefinition gefunden. Mit den folgenden Ausschnitten implementieren:",
  "report.earlierAttempt": "Versuch {count}",
  "report.earlierAttemptImage": "Früherer Versuch {count}",
  "report.earlierAttempts": "{count, plural, one {Frühere Versuche ({shown})} other {Frühere Versuche ({shown} von {total})}}",
  "report.exampleLabel": "Beispiel {example}",
  "report.examplesLabel": "Beispiele {examples}",
  "report.expandAll": "Alle Szenarien ausklappen",
  "report.failedOnly": "Nur fehlgeschlagene",
  "report.featureCount": "{count, plural, one {# Feature} other {# Features}}",
  "report.featureCounts": "{passed} von {attempted} bestanden",
  "report.featureCountsAttention": "{passed} von {attempted} bestanden · {attention}",
  "report.featureCountsZero": "{passed} von 0 bestanden",
  "report.featureCountsZeroAttention": "{passed} von 0 bestanden · {attention}",
  "report.featureMeta": "Feature: {name}",
  "report.finalAttemptMeta": "Letzter Versuch",
  "report.flakyBadge": "flaky",
  "report.flakySummary": "{count} mit @flaky markiert",
  "report.footer": "Erstellt von Tolkira. Eine Datei. Keine Netzwerkanfragen. Anhänge sind eingebettet, wenn verfügbar.",
  "report.hookCount": "{count, plural, one {# Hook} other {# Hooks}}",
  "report.incidentHeading": "Was passiert ist",
  "report.incidentMore": "{count, plural, one {# weiterer Zwischenfall in der Liste} other {# weitere Zwischenfälle in der Liste}}",
  "report.incidentNoEvidence": "Kein Nachweis angehängt.",
  "report.incidentRunFailed": "Lauf fehlgeschlagen",
  "report.incidentShownAbove": "Oben angezeigt",
  "report.noMatches": "Keine Szenarien in der Liste entsprechen der aktuellen Suche oder den Filtern.",
  "report.noScenarios": "Keine Szenarien in diesem Bericht.",
  "report.notExecuted": "Nicht ausgeführt",
  "report.outlineLabel": "Szenariogrundriss {outline}",
  "report.passedHooks": "Bestandene Hooks",
  "report.ruleMeta": "Rule: {name}",
  "report.run": "Lauf",
  "report.runHooks": "Hooks",
  "report.scenarioCount": "{count, plural, one {# Szenario} other {# Szenarien}}",
  "report.scenarioMeta": "Szenario: {name}",
  "report.scenarioWithResults": "{count, plural, one {# Szenario mit Ergebnissen} other {# Szenarien mit Ergebnissen}}",
  "report.searchLabel": "Szenarien durchsuchen",
  "report.searchPlaceholder": "Szenario, Feature oder Tag suchen",
  "report.slowestHeading": "Langsamste Szenarien",
  "report.slowestList": "Langsamste Szenarien",
  "report.slowestNote": "{count, plural, one {Das # langsamste Szenario nach Szenariodauer.} other {Die # langsamsten nach Szenariodauer.}}",
  "report.sourceFrom": "aus {file}",
  "report.startedMeta": "Gestartet: {date}",
  "report.stepCount": "{count, plural, one {# Schritt} other {# Schritte}}",
  "report.steps": "Schritte",
  "report.stepsAndHooks": "Schritte und Hooks",
  "report.tab": "Bericht",
  "report.tag": "Tag",
  "report.testTime": "Testzeit",
  "report.testTimeTitle": "Summe des letzten Versuchs je Szenario und der Lauf-Hooks",
  "report.unexecuted": "{count} nicht ausgeführt",
  "report.unnamedScenario": "(unbenannt)",
  "report.views": "Berichtsansichten",
  "status.ambiguous": "Mehrdeutig",
  "status.failed": "Fehlgeschlagen",
  "status.passed": "Bestanden",
  "status.pending": "Ausstehend",
  "status.skipped": "Übersprungen",
  "status.undefined": "Undefiniert",
  "status.unknown": "Unbekannt",
  "trends.current": "Aktuell",
  "trends.duration": "Dauer",
  "trends.flaky": "Flaky",
  "trends.flakyNote": "Flaky zählt ausgeführte, nicht übersprungene Szenarien mit @flaky oder Szenarien, die nach einem Wiederholungslauf bestanden wurden. Ein markierter endgültiger Fehlschlag zählt; ein wiederholter endgültiger Fehlschlag zählt nur mit Tag. Der Anteil ist keine Flake-Wahrscheinlichkeit. Die Anzahl der mit @flaky markierten Szenarien im Lauf kann in beide Richtungen abweichen, vor diesem Feld aufgezeichnete Läufe zeigen —, und Legacy-JSON hat keine Wiederholungsdaten (Versuch 0) und zählt nur Tags.",
  "trends.flakyShare": "Flaky-Anteil",
  "trends.flakyShareBelow": "&lt;{percent}",
  "trends.newestFirst": "Neueste zuerst",
  "trends.passRate": "Erfolgsquote",
  "trends.passRateNote": "Die Erfolgsquote zählt ausgeführte (nicht übersprungene) Szenarien",
  "trends.path": "Verlauf / Trends",
  "trends.recorded": "Aufgezeichnet am",
  "trends.recordedRuns": "Aufgezeichnete Läufe",
  "trends.runs": "{count, plural, one {# Lauf} other {# Läufe}}",
  "trends.sparkLead": "Erfolgsquote, älteste zuerst. Die Tabelle zeigt die neuesten zuerst; Läufe ohne ausgeführte Szenarien werden übersprungen.",
  "trends.status": "Status",
  "trends.tab": "Trends",
  "trends.tableHint": "Für Status, Anzahlen, Erfolgsquote, Flaky-Anzahl, Flaky-Anteil und Dauer scrollen.",
  "trends.tableLabel": "Aufgezeichnete Läufe",
  "trends.title": "Trends",
  "trends.titleColumn": "Titel",
  "trends.total": "Gesamt",
  "triage.featureCount": "{count, plural, one {# Feature} other {# Features}}",
  "triage.firstFailure": "Erster Fehler:",
  "triage.lead": "{need} von {total, plural, one {# Szenario} other {# Szenarien}} {need, plural, one {braucht} other {brauchen}} Aufmerksamkeit.",
  "triage.moreBelow": "{count, plural, one {# weiteres Feature unten.} other {# weitere Features unten.}}",
  "triage.moreInReport": "{count, plural, one {+# weiteres im Bericht} other {+# weitere im Bericht}}",
  "triage.moreInputs": "{count, plural, one {# weitere Eingabe} other {# weitere Eingaben}}",
  "triage.needsAttention": "Aufmerksamkeit erforderlich",
  "triage.scenarioCount": "{count, plural, one {# Szenario} other {# Szenarien}}",
  "triage.showMore": "{count, plural, one {Noch # weiteres Feature anzeigen} other {Noch # weitere Features anzeigen}}",
  "triage.sources": "Quellen",
};

export const catalogs = {
  en,
  de,
} as const;
