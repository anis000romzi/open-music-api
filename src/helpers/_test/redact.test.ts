import { Readable } from 'stream';
import redact, { REDACTED } from '../redact';

describe('redact', () => {
  it('should redact auth and cookie headers', () => {
    const headers = {
      authorization: 'Bearer eyJhbGciOi...',
      cookie: 'refresh-token=eyJhbGciOi...',
      'content-type': 'application/json',
    };

    expect(redact(headers)).toStrictEqual({
      authorization: REDACTED,
      cookie: REDACTED,
      'content-type': 'application/json',
    });
  });

  it('should redact credentials and OTP codes in payloads', () => {
    const payload = {
      usernameOrEmail: 'testing',
      password: 'secret',
      otp: '123456',
    };

    expect(redact(payload)).toStrictEqual({
      usernameOrEmail: 'testing',
      password: REDACTED,
      otp: REDACTED,
    });
  });

  it('should match keys regardless of case and separators', () => {
    const result = redact({
      accessToken: 'a',
      'Refresh-Token': 'b',
      refresh_token: 'c',
      newPassword: 'd',
      PASSWORD: 'e',
      'Set-Cookie': 'f',
      clientSecret: 'g',
    });

    expect(Object.values(result as object).every((v) => v === REDACTED)).toBe(true);
  });

  it('should redact nested objects and arrays', () => {
    const body = {
      status: 'success',
      data: {
        accessToken: 'eyJhbGciOi...',
        users: [{ id: 'user-1', password: 'x' }],
      },
    };

    expect(redact(body)).toStrictEqual({
      status: 'success',
      data: {
        accessToken: REDACTED,
        users: [{ id: 'user-1', password: REDACTED }],
      },
    });
  });

  it('should not mutate the input', () => {
    const payload = { password: 'secret', nested: { token: 't' } };

    redact(payload);

    expect(payload).toStrictEqual({ password: 'secret', nested: { token: 't' } });
  });

  it('should return primitives, null and undefined unchanged', () => {
    expect(redact('text')).toBe('text');
    expect(redact(42)).toBe(42);
    expect(redact(null)).toBeNull();
    expect(redact(undefined)).toBeUndefined();
  });

  it('should leave non-plain objects such as streams untouched', () => {
    const stream = new Readable({ read() {} });

    const result = redact({ cover: stream }) as { cover: unknown };

    expect(result.cover).toBe(stream);
  });

  it('should not loop forever on cyclic objects', () => {
    const cyclic: Record<string, unknown> = { name: 'a' };
    cyclic.self = cyclic;

    expect(() => JSON.stringify(redact(cyclic))).not.toThrow();
  });
});
