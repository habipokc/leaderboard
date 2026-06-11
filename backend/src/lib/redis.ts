import { Redis } from "ioredis";

let client: Redis | undefined;

export function getRedis(): Redis {
  client ??= new Redis(process.env.REDIS_URL ?? "redis://localhost:6379");
  return client;
}
