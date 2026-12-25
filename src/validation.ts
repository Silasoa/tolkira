export const ACCENT_PATTERN =
  /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

export function positiveInteger(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
    ? value
    : undefined;
}

/** Inclusive record guard; callers that reject arrays check Array.isArray. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function isValidAccent(value: string | undefined): value is string {
  return value !== undefined && ACCENT_PATTERN.test(value);
}

export function isLogoDataUri(value: string | undefined): value is string {
  return (
    value !== undefined &&
    value.length <= 3 * 1024 * 1024 &&
    /^data:image\/(?:png|jpeg|gif|webp|svg\+xml);base64,[a-z0-9+/=]+$/i.test(
      value,
    )
  );
}
