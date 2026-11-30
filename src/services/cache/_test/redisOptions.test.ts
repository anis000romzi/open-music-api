import { redisOptions } from '../redisOptions';

describe('redisOptions', () => {
  it('should use a bare host as the socket host', () => {
    expect(redisOptions('redis', undefined)).toStrictEqual({ socket: { host: 'redis' } });
  });

  it('should split host:port', () => {
    expect(redisOptions('127.0.0.1:6380', undefined))
      .toStrictEqual({ socket: { host: '127.0.0.1', port: 6380 } });
  });

  it('should pass redis:// and rediss:// URLs through', () => {
    expect(redisOptions('redis://cache:6379/1', undefined)).toStrictEqual({ url: 'redis://cache:6379/1' });
    expect(redisOptions('rediss://cache:6380', undefined)).toStrictEqual({ url: 'rediss://cache:6380' });
  });

  it('should add the password only when it is not empty', () => {
    expect(redisOptions('redis', 's3cret')).toStrictEqual({ socket: { host: 'redis' }, password: 's3cret' });
    expect(redisOptions('redis', '')).toStrictEqual({ socket: { host: 'redis' } });
  });

  it('should default to localhost when the server is empty', () => {
    expect(redisOptions('', '')).toStrictEqual({ socket: { host: 'localhost' } });
    expect(redisOptions('  ', undefined)).toStrictEqual({ socket: { host: 'localhost' } });
  });
});
