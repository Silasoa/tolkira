# message-format-leaf

Extract one server/catalog ICU message parser and formatter into
`src/i18n/message-format.ts` (~235-245 lines), make the catalog check validate
with that same parser (removing its duplicated scanner and the documented
stray-`}` plus `{name,}`/`{name extra}`/`{name{foo}}`/`{name!}` divergence, with
an inline catalog boundary regression test), and pin the browser formatter
against the server formatter over every shipped `en`/`de` key with valid
numeric boundary and non-plural string/empty/missing/edge probes (excluding the
pinned invalid-plural split). No new i18n fixture is added; render/E2E fixtures
and goldens stay frozen; only the approved `test/fixtures/build/parity.json`
re-record changes. The compact browser formatter, the 17,500-byte client
budget and every report, CLI, summary, CI, email, history, manifest, PDF and
client byte stay unchanged; the approved build-parity re-record updates only
the measured declaration/hash/count pins (and any bundle baseline through the
approved path if a bundle actually shifts), and commit happens only after the
final full gate.
