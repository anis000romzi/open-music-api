import Hapi from '@hapi/hapi';
import { Readable } from 'stream';
import toLoggable, { MAX_LOGGED_STRING_LENGTH } from '../toLoggable';

const multipartBody = (boundary: string, fileBytes: Buffer) => Buffer.concat([
  Buffer.from(
    `--${boundary}\r\n`
    + 'Content-Disposition: form-data; name="cover"; filename="cover.png"\r\n'
    + 'Content-Type: image/png\r\n\r\n',
  ),
  fileBytes,
  Buffer.from(
    `\r\n--${boundary}\r\n`
    + 'Content-Disposition: form-data; name="title"\r\n\r\n'
    + 'My cover\r\n'
    + `--${boundary}--\r\n`,
  ),
]);

describe('toLoggable', () => {
  it('should describe a real hapi multipart upload instead of including its bytes', async () => {
    // Arrange: same payload options as the upload routes.
    const server = Hapi.server();
    let logged: unknown;
    server.route({
      method: 'POST',
      path: '/upload',
      options: {
        payload: {
          allow: 'multipart/form-data',
          multipart: true,
          output: 'stream',
          maxBytes: 10 * 1024 * 1024,
        },
      },
      handler: (request) => {
        logged = toLoggable(request.payload);
        return 'ok';
      },
    });
    const fileBytes = Buffer.alloc(256 * 1024, 7);
    const boundary = 'testboundary';

    // Action
    await server.inject({
      method: 'POST',
      url: '/upload',
      headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
      payload: multipartBody(boundary, fileBytes),
    });

    // Assert
    expect(logged).toStrictEqual({
      cover: { file: 'cover.png', contentType: 'image/png', bytes: fileBytes.length },
      title: 'My cover',
    });
    expect(JSON.stringify(logged).length).toBeLessThan(200);
  });

  it('should describe plain streams and buffers by size', () => {
    const stream = new Readable({ read() {} });

    expect(toLoggable({ s: stream, b: Buffer.alloc(10) })).toStrictEqual({
      s: '[stream]',
      b: '[buffer 10 bytes]',
    });
  });

  it('should truncate long strings', () => {
    const long = 'x'.repeat(MAX_LOGGED_STRING_LENGTH + 500);

    const result = toLoggable({ detail: long }) as { detail: string };

    expect(result.detail.startsWith('x'.repeat(MAX_LOGGED_STRING_LENGTH))).toBe(true);
    expect(result.detail).toContain(`[${long.length} chars]`);
    expect(result.detail.length).toBeLessThan(MAX_LOGGED_STRING_LENGTH + 50);
  });

  it('should leave normal JSON payloads unchanged without mutating them', () => {
    const payload = {
      name: 'playlist', isPublic: true, tags: ['a', 'b'], nested: { n: 1 },
    };

    expect(toLoggable(payload)).toStrictEqual(payload);
    expect(toLoggable(payload)).not.toBe(payload);
  });

  it('should pass through primitives, null and undefined', () => {
    expect(toLoggable('short')).toBe('short');
    expect(toLoggable(3)).toBe(3);
    expect(toLoggable(null)).toBeNull();
    expect(toLoggable(undefined)).toBeUndefined();
  });
});
