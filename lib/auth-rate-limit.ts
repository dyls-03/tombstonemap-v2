import "server-only";

import { createHash } from "node:crypto";
import { Redis } from "@upstash/redis";
import { redisKey } from "./redis-keys";

// Shared, atomic counters work across server instances. Raw emails are never stored.
export async function allowAuthAttempt(action: string, identifier: string): Promise<boolean> {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
    return process.env.NODE_ENV !== "production";
  }
  const digest = createHash("sha256").update(identifier.toLowerCase()).digest("hex");
  const key = redisKey(`auth:${action}:${digest}`);
  try {
    const attempts = await Redis.fromEnv().eval<[number], number>(
      "local n = redis.call('INCR', KEYS[1]); if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end; return n",
      [key], [900],
    );
    return attempts <= 10;
  } catch {
    // An unavailable abuse-control store cannot silently disable production limits.
    return process.env.NODE_ENV !== "production";
  }
}
