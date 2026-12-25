import { lstat, open, realpath } from 'node:fs/promises';
import path from 'node:path';
import { AttachmentContentEncoding } from '@cucumber/messages';
import {
  MAX_ATTACHMENT_BYTES,
  MAX_RETRY_EVIDENCE_BYTES,
  MAX_TOTAL_ATTACHMENT_BYTES,
  attachmentBytes,
  retryEvidenceFits,
} from '../../attachment.js';
import { isContained } from '../../path-identity.js';
import { stripAnsi, stripBidiControls } from '../../text.js';
import type {
  AttachmentSkipReason,
  SkippedAttachment,
} from '../../report/attempt-diagnostics.js';
import { FAILED } from './paths.js';
import type {
  PlanContext,
  PlannedAttachment,
  PlaywrightAttachment,
  PlaywrightResult,
} from './types.js';

const NON_LOCAL_PATH = /^[a-z][a-z0-9+.-]+:/i;
const MAX_SKIP_ENTRIES = 3;
const MAX_SKIP_NAME_LENGTH = 120;
const MAX_EARLIER_ATTEMPTS = 3;

// Only the sanitized name is persisted, so a report or CLI warning cannot leak
// a directory. Escape stripping runs before the split: an OSC-8 payload may
// carry its own visible path after the terminator.
function displayAttachmentName(name: string): string {
  const stripped = stripBidiControls(stripAnsi(name));
  const base = stripped.replaceAll('\\', '/').split('/').at(-1) ?? '';
  const collapsed = base.replaceAll(/\s+/g, ' ').trim();
  let displayed = '';
  let length = 0;
  for (const character of collapsed) {
    if (length >= MAX_SKIP_NAME_LENGTH) break;
    displayed += character;
    length += 1;
  }
  return displayed || 'attachment';
}

// A 2+ character scheme keeps Windows drive letters (`C:\`) local. Reject URL
// schemes and UNC/device paths before any lstat, so a crafted JSON report cannot
// make the adapter touch an SMB or device path.
function isNonLocalPath(file: string): boolean {
  return (
    NON_LOCAL_PATH.test(file) ||
    file.startsWith('\\\\') ||
    file.startsWith('//')
  );
}

async function readAttachment(
  candidate: string,
  context: PlanContext,
  maxBytes?: number,
): Promise<PlannedAttachment | undefined> {
  const info = await lstat(candidate).catch(() => undefined);
  if (!info || info.isSymbolicLink() || !info.isFile()) return undefined;

  const target = await realpath(candidate).catch(() => undefined);
  if (!target || !context.roots.some((root) => isContained(root, target))) {
    return undefined;
  }

  // Stat and read through the opened handle; the path could change after
  // realpath. Size caps are enforced on the descriptor, not the earlier lstat.
  const handle = await open(target, 'r').catch(() => undefined);
  if (!handle) return undefined;
  try {
    const stats = await handle.stat().catch(() => undefined);
    if (!stats || !stats.isFile()) return undefined;
    // An earlier-attempt probe has its own cap and must not spend the final
    // attachment budget on a read it will discard.
    if (maxBytes !== undefined && stats.size > maxBytes) return undefined;
    if (stats.size > MAX_ATTACHMENT_BYTES) {
      throw new Error('Attachment is larger than 50 MB. Use a smaller asset.');
    }
    if (
      context.totalAttachmentBytes + stats.size >
      MAX_TOTAL_ATTACHMENT_BYTES
    ) {
      throw new Error(
        'Attachments exceed 100 MB in total. Split the report or use smaller assets.',
      );
    }
    const data = await handle.readFile().catch(() => undefined);
    if (!data) return undefined;
    context.totalAttachmentBytes += stats.size;
    return {
      fileName: path.basename(candidate),
      mediaType: 'application/octet-stream',
      body: data.toString('base64'),
      contentEncoding: AttachmentContentEncoding.BASE64,
    };
  } finally {
    await handle.close().catch(() => undefined);
  }
}

async function resolveAttachmentPath(
  file: string,
  context: PlanContext,
  onSkip?: (reason: AttachmentSkipReason) => void,
  maxBytes?: number,
): Promise<PlannedAttachment | undefined> {
  if (isNonLocalPath(file)) {
    if (onSkip) {
      context.skippedAttachments += 1;
      onSkip('non-local');
    }
    return undefined;
  }
  // Relative paths use the input directory first, then cwd for CI layouts where
  // reports/results.json and test-results/ are siblings.
  const candidates = path.isAbsolute(file)
    ? [file]
    : [path.resolve(context.inputDir, file), path.resolve(process.cwd(), file)];
  // Classify before reading: only a file that exists and resolves outside every
  // root is an outside skip. readAttachment repeats the type and root checks on
  // its own realpath before opening; a swap after that point is a TOCTOU the
  // adapter does not claim to close.
  let outside = 0;
  let unreadable = 0;
  let notRegular = 0;
  let missing = 0;
  for (const candidate of candidates) {
    const info = await lstat(candidate).catch(() => undefined);
    if (!info) {
      missing += 1;
      continue;
    }
    if (info.isSymbolicLink() || !info.isFile()) {
      notRegular += 1;
      continue;
    }
    const target = await realpath(candidate).catch(() => undefined);
    if (!target) {
      unreadable += 1;
      continue;
    }
    if (!context.roots.some((root) => isContained(root, target))) {
      outside += 1;
      continue;
    }
    const attachment = await readAttachment(candidate, context, maxBytes);
    if (attachment) return attachment;
    unreadable += 1;
  }
  // One attachment is skipped at most once; the first reason that explains a
  // lost read wins over a candidate that is merely absent. A probe without a
  // callback stays out of the run-level skip diagnostics.
  let reason: AttachmentSkipReason | undefined;
  if (unreadable > 0) reason = 'unreadable';
  else if (outside > 0) reason = 'outside';
  else if (notRegular > 0) reason = 'not-regular';
  else if (missing > 0) reason = 'missing';
  if (reason && onSkip) {
    context.skippedAttachments += 1;
    onSkip(reason);
  }
  return undefined;
}

// Only folds Playwright's documented markdown case here; the shared
// `src/attachment` module normalises and allow-lists media types.
function playwrightMediaType(mediaType: string): string {
  return mediaType.split(';', 1)[0]?.trim().toLowerCase() === 'text/markdown'
    ? 'text/plain'
    : mediaType;
}

// Inline final bodies spend the total attachment budget exactly like path reads,
// so the retry-evidence reserve sees the real remaining room.
function addInlineAttachmentBytes(context: PlanContext, body: string): void {
  context.totalAttachmentBytes += attachmentBytes({
    body,
    contentEncoding: AttachmentContentEncoding.BASE64,
  });
}

export async function attachmentsForResult(
  result: PlaywrightResult,
  context: PlanContext,
): Promise<{
  attachments: PlannedAttachment[];
  skipped: number;
  skippedEntries: SkippedAttachment[];
}> {
  const planned: PlannedAttachment[] = [];
  const skippedEntries: SkippedAttachment[] = [];
  const skipped = { count: 0 };
  const noteSkip = (name: string, reason: AttachmentSkipReason): void => {
    skipped.count += 1;
    if (skippedEntries.length < MAX_SKIP_ENTRIES) {
      skippedEntries.push({ name: displayAttachmentName(name), reason });
    }
  };

  for (const attachment of result.attachments) {
    if (
      attachment.name.toLowerCase() === 'trace' &&
      attachment.contentType.toLowerCase().startsWith('application/zip')
    ) {
      // Trace zips are not readable in a report; keep them out of the budget.
      continue;
    }
    if (attachment.body !== undefined && attachment.body !== '') {
      addInlineAttachmentBytes(context, attachment.body);
      planned.push({
        fileName: attachment.name,
        mediaType: playwrightMediaType(attachment.contentType),
        body: attachment.body,
        contentEncoding: AttachmentContentEncoding.BASE64,
      });
      continue;
    }
    if (attachment.path === undefined) continue;
    const file = await resolveAttachmentPath(
      attachment.path,
      context,
      (reason) => noteSkip(attachment.name, reason),
    );
    if (!file) continue;
    planned.push({
      ...file,
      fileName: attachment.name || file.fileName,
      mediaType: playwrightMediaType(attachment.contentType),
    });
  }

  for (const field of ['stdout', 'stderr'] as const) {
    for (const [index, output] of result[field].entries()) {
      if (output.text !== undefined) {
        const body = Buffer.from(output.text, 'utf8').toString('base64');
        addInlineAttachmentBytes(context, body);
        planned.push({
          fileName: `${field} ${index + 1}`,
          mediaType: 'text/plain',
          body,
          contentEncoding: AttachmentContentEncoding.BASE64,
        });
      } else if (output.buffer !== undefined) {
        addInlineAttachmentBytes(context, output.buffer);
        planned.push({
          fileName: `${field} ${index + 1} buffer`,
          mediaType: 'application/octet-stream',
          body: output.buffer,
          contentEncoding: AttachmentContentEncoding.BASE64,
        });
      }
    }
  }

  return { attachments: planned, skipped: skipped.count, skippedEntries };
}

// A read that races past a cap omits only the optional evidence; the final
// attachments and the run stay valid.
async function readRetryEvidence(
  attachment: PlaywrightAttachment,
  context: PlanContext,
): Promise<PlannedAttachment | undefined> {
  const remaining = MAX_RETRY_EVIDENCE_BYTES - context.retryEvidenceBytes;
  try {
    if (attachment.body !== undefined && attachment.body !== '') {
      const bytes = attachmentBytes({
        body: attachment.body,
        contentEncoding: AttachmentContentEncoding.BASE64,
      });
      if (
        !retryEvidenceFits(
          context.totalAttachmentBytes,
          context.retryEvidenceBytes,
          bytes,
        )
      ) {
        return undefined;
      }
      context.totalAttachmentBytes += bytes;
      context.retryEvidenceBytes += bytes;
      context.retryEvidenceImageUsed = true;
      return {
        fileName: attachment.name || 'retry-evidence',
        mediaType: playwrightMediaType(attachment.contentType),
        body: attachment.body,
        contentEncoding: AttachmentContentEncoding.BASE64,
      };
    }
    if (attachment.path === undefined) return undefined;
    const file = await resolveAttachmentPath(
      attachment.path,
      context,
      undefined,
      remaining,
    );
    if (!file) return undefined;
    const bytes = attachmentBytes(file);
    if (context.retryEvidenceBytes + bytes > MAX_RETRY_EVIDENCE_BYTES) {
      return undefined;
    }
    context.retryEvidenceBytes += bytes;
    context.retryEvidenceImageUsed = true;
    // The path reader intentionally returns the generic type; the declared one
    // is trusted only after the shared allow-list runs in the model.
    return {
      ...file,
      fileName: attachment.name || file.fileName,
      mediaType: playwrightMediaType(attachment.contentType),
    };
  } catch {
    return undefined;
  }
}

// Runs after every final attachment is planned, so final attachments always win
// the 100 MB budget. Only a single-input report reaches here; one image is read
// for the whole run, from the first failed displayed earlier attempt.
export async function planRetryEvidence(context: PlanContext): Promise<void> {
  if (!context.allowRetryImages || context.retryEvidenceImageUsed) return;
  if (
    !retryEvidenceFits(
      context.totalAttachmentBytes,
      0,
      MAX_RETRY_EVIDENCE_BYTES,
    )
  ) {
    return;
  }

  for (const feature of context.featureOrder) {
    for (const rule of feature.order) {
      for (const plan of rule.scenarios) {
        const earlier = plan.attempts.slice(
          0,
          Math.max(0, plan.attempts.length - 1),
        );
        for (const attempt of earlier.slice(0, MAX_EARLIER_ATTEMPTS)) {
          if (!attempt.steps.some((step) => step.status === FAILED)) continue;
          for (const image of attempt.retryImages ?? []) {
            const planned = await readRetryEvidence(image, context);
            if (!planned) continue;
            attempt.attachments.push(planned);
            attempt.retryEvidence = true;
            return;
          }
          // The first failed displayed attempt has no usable image; later
          // attempts do not supply one.
          return;
        }
      }
    }
  }
}
