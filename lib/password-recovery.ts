import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { Redis } from "@upstash/redis";
import { redisKey } from "./redis-keys";

const COOKIE = "tombstone-password-recovery";
const keyFor = (token: string) => redisKey(`recovery:${createHash("sha256").update(token).digest("hex")}`);

function recoveryStore() {
  return process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN ? Redis.fromEnv() : null;
}

export async function createRecoveryGrant(userId: string): Promise<boolean> {
  const redis = recoveryStore();
  if (!redis) return false;
  const token = randomBytes(32).toString("base64url");
  try {
    await redis.set(keyFor(token), userId, { ex: 600 });
    (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600 });
    return true;
  } catch { return false; }
}

export async function hasRecoveryGrant(userId: string): Promise<boolean> {
  const token = (await cookies()).get(COOKIE)?.value;
  const redis = recoveryStore();
  if (!token || token.length > 100 || !redis) return false;
  try { return await redis.get<string>(keyFor(token)) === userId; } catch { return false; }
}

export async function consumeRecoveryGrant(userId: string): Promise<boolean> {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  const redis = recoveryStore();
  if (!token || token.length > 100 || !redis) return false;
  try {
    // Atomic consumption prevents replay from concurrent password-reset requests.
    const owner = await redis.getdel<string>(keyFor(token));
    store.delete(COOKIE);
    return owner === userId;
  } catch { return false; }
}
