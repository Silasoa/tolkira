# message-format-leaf

Extract one server/catalog ICU message parser and formatter into
`src/i18n/message-format.ts`, make the catalog check validate with that same
parser (removing its duplicated scanner and the documented stray-`}` drift),
and pin the browser formatter against the server formatter for every shipped
catalog message. The compact browser formatter, its pinned invalid-parameter
behavior and the 17,500-byte client budget stay untouched; report, CLI,
summary, CI, email, history and client bytes remain identical.
