import { Readable } from 'stream';

// Longest string value written to the logs; longer ones are cut.
export const MAX_LOGGED_STRING_LENGTH = 1000;

const MAX_DEPTH = 10;

// hapi multipart file parts (`output: 'stream'`) are Readables that keep the
// whole file in memory and carry the part's filename and headers.
interface HapiFilePart extends Readable {
  hapi?: { filename?: string; headers?: Record<string, string> };
  _data?: Buffer;
}

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};

const describeStream = (stream: HapiFilePart) => {
  const size = Buffer.isBuffer(stream._data) ? stream._data.length : undefined;

  if (stream.hapi) {
    return {
      file: stream.hapi.filename,
      contentType: stream.hapi.headers?.['content-type'],
      ...(size !== undefined ? { bytes: size } : {}),
    };
  }

  return size !== undefined ? `[stream ${size} bytes]` : '[stream]';
};

// Returns a copy of a request payload that is safe and cheap to
// JSON.stringify into the logs: uploaded files become a short description
// (name, type, size) instead of their bytes, buffers become their size, and
// long strings are truncated. Plain objects and arrays are walked; the input
// is never mutated. Redaction of secrets is done separately by `redact`.
const toLoggable = (value: unknown, depth = 0): unknown => {
  if (depth > MAX_DEPTH) return '[truncated]';

  if (value instanceof Readable) return describeStream(value as HapiFilePart);

  if (Buffer.isBuffer(value)) return `[buffer ${value.length} bytes]`;

  if (typeof value === 'string' && value.length > MAX_LOGGED_STRING_LENGTH) {
    return `${value.slice(0, MAX_LOGGED_STRING_LENGTH)}... [${value.length} chars]`;
  }

  if (Array.isArray(value)) return value.map((item) => toLoggable(item, depth + 1));

  if (isPlainObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, val]) => [key, toLoggable(val, depth + 1)]),
    );
  }

  return value;
};

export default toLoggable;
