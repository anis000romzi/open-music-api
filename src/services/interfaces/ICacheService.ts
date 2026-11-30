export interface ICacheService {
  set(key: string, value: string, expirationInSecond?: number): Promise<void>;
  get(key: string): Promise<string>;
  delete(key: string): Promise<number>;
  increment(key: string, expirationInSecond: number): Promise<number>;
}
