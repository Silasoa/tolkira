# Security Policy

## Supported versions

Tolkira is pre-1.0. Security fixes are applied to the latest released version.

## Reporting a vulnerability

Please do not open a public issue for a security problem. Use GitHub’s private
vulnerability reporting / Security Advisories for this repository, or contact
the maintainers privately.

Include:

- affected version or commit;
- a minimal reproduction;
- impact and suggested fix, if known.

## Scope

Tolkira processes untrusted test output. Security-relevant areas include:

- HTML/JS injection through test names, metadata, titles and attachment names;
- active HTML/SVG attachments;
- path handling for output and attachments;
- denial of service through very large reports or attachments;
- dependency vulnerabilities.

HTML attachments are always escaped text, and SVG attachments are only used as
`<img>` data-URI sources; neither is injected as markup or a document.

## Owner-only output files

Tolkira creates its report, email, PDF, CI Markdown (`--ci-out`), history
sidecar, run manifest (`--manifest`) and compat sidecar through an atomic
temporary-file rename with mode `0600`. The manifest repeats the summary status
and counts, the first 10 failure names and URIs, and the artifact paths, so it
is as sensitive as the report and inherits the same Windows ACL trade-off. On POSIX the final file is readable and writable only by the account
that ran Tolkira. Windows ignores the POSIX mode; there the inherited
destination ACL decides, so a shared folder that already grants read exposes
the file without any permission change.

Reports can contain tokens, private paths and screenshots, so owner-only is the
safe default. On POSIX, the trade-off is that a shared CI artifact, a service
account or another user cannot read the file until the mode or ACL is changed
explicitly. There is no option to select another mode: copy the file or run
`chmod` after generation when a broader POSIX reader is intended. On Windows,
change the destination ACL before generation if the inherited one is too broad.

### Playwright attachment paths

The report input controls a path attachment. By default the allowed roots come
from the process, never from report data: the input file's folder and
`process.cwd()`. Any regular file under either default root can therefore be
embedded in the report by an input that names it, so keep the input folder and
the working directory, and everything under them, trusted.

For untrusted report inputs, bound the reads with `--attachment-root <dir>`
(repeatable) or `attachmentRoots: [...]` on the file APIs and compat shim.
Supplied roots replace the default roots; an empty API/compat array denies every
path attachment. Each root must be an existing directory and resolves through
`realpath`; relative values resolve from the process working directory.
A path attachment is read only when its OS-resolved regular, non-symlink target
is contained inside a configured root by path segments (so a sibling prefix does
not match). Out-of-root, missing, unreadable, non-regular and non-local
attachments are skipped, not read and not embedded, never fail generation, and
are counted with the existing reasons and notices; the 50 MB per-attachment and
100 MB total attachment caps still abort. Leaf symlinks stay skipped as
non-regular, parent symlinks are followed and their real target checked, and a
configured root that is itself a symlink resolves to its target. Configured root
paths never appear in the report, summary, manifest, history, email, CI output
or capabilities. The option bounds attachment reads only; inputs, logo,
baseline, history and output paths keep their existing validation. A file swap
after classification remains the documented residual, not closed by this
option.

### Logo files

The `--logo <file>` input is read through one opened handle, not a pre-read
`stat` plus path read. The CLI validates the extension, opens the file once
read-only and non-blocking where supported, `fstat`s the opened descriptor,
requires a regular file (`Logo is not a regular file.` for directories, FIFOs,
devices and non-regular symlink targets; on POSIX, a socket fails closed at
open with the OS error), rejects a known size over 2 MB before reading, then
reads at most `MAX_LOGO_BYTES + 1` bytes in a loop and rejects the extra byte
(`Logo is larger than 2 MB.`). That bounds memory and rejects post-open growth;
a post-open path swap cannot change the opened handle, and the handle is closed
on every path. A leaf symlink to a regular file is read through the opened
handle; a symlink to a non-regular target is rejected. PNG, JPEG, GIF and WebP
magic bytes are checked on the bounded buffer; SVG checks the first 1,024 bytes
with a linear, backtracking-free prefix scanner (optional XML declaration,
optional DOCTYPE with quote and internal-subset tracking, repeated comments,
then `<svg` with a word boundary) instead of a regular expression. Invalid or
non-regular logos exit 2 before input content is parsed and leave no output or
temporary file.

### Producer payload is evidence

The display-URI rule shortens and de-homes the URIs Tolkira renders itself. Text
the producer wrote is not redacted: failure messages, stack traces,
`system-out`/`system-err`, log and attachment bodies can contain a local user
name or an absolute path, and Tolkira shows them as the evidence a failure is
debugged from (B-068). The one exception is the native Playwright adapter, which
replaces absolute local paths in Playwright error text with a relative path or
basename (`docs/PLAYWRIGHT-JSON.md`). A Cucumber failure stack reaches the HTML
error block and `data-search`, the `--json` step message, CI Markdown and the
copied failure text; a Spring Boot `system-out` line reaches the HTML attachment
body and its copy button. The attachment body and its copy button are not in
the `--json` summary or CI Markdown, which carry attachment counts only. Review
a report before it leaves the machine or workspace that produced it.

Tolkira does not send telemetry and does not make network requests. A report
should remain fully offline.
