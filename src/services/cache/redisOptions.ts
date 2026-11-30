import { RedisClientOptions } from 'redis';

export const redisOptions = (
  server: string | undefined = process.env.REDIS_SERVER,
  password: string | undefined = process.env.REDIS_PASSWORD,
): RedisClientOptions => {
  const auth = password ? { password } : {};
  const value = server?.trim() || 'localhost';

  if (/^rediss?:\/\//.test(value)) {
    return { url: value, ...auth };
  }

  const [host, port] = value.split(':');
  return {
    socket: { host, ...(port ? { port: Number(port) } : {}) },
    ...auth,
  };
};
