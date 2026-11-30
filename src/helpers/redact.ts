export const REDACTED = '****';

// Keys whose values must never reach the logs. Keys are compared lowercased
// with '-' and '_' removed, so `Refresh-Token`, `refreshToken` and
// `refresh_token` all match.
const SENSITIVE_KEYS = new Set(['authorization', 'cookie', 'setcookie', 'otp']);
const SENSITIVE_KEY_PARTS = ['password', 'token', 'secret'];

// Request payloads are parsed JSON, so they are never this deep; the limit only
// guards against an unexpected cyclic object.
const MAX_DEPTH = 10;

const isSensitiveKey = (key: string): boolean => {
  const normalized = key.toLowerCase().replace(/[-_]/g, '');
  return SENSITIVE_KEYS.has(normalized)
    || SENSITIVE_KEY_PARTS.some((part) => normalized.includes(part));
};

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};

// Returns a copy of `value` with every sensitive key's value replaced, at any
// depth. Only plain objects and arrays are walked; anything else (strings,
// streams, buffers, class instances) is returned as is. The input is never
// mutated.
const redact = (value: unknown, depth = 0): unknown => {
  if (depth > MAX_DEPTH) return '[truncated]';

  if (Array.isArray(value)) {
    return value.map((item) => redact(item, depth + 1));
  }

  if (!isPlainObject(value)) return value;

  return Object.fromEntries(
    Object.entries(value).map(([key, val]) => [
      key,
      isSensitiveKey(key) ? REDACTED : redact(val, depth + 1),
    ]),
  );
};

export default redact;
