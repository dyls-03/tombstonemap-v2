import { Redis } from "@upstash/redis";
import { NextRequest, NextResponse } from "next/server";
import { redisKey } from "@/lib/redis-keys";

const redis = Redis.fromEnv();

export async function POST(req: NextRequest) {
  const { viewerId } = await req.json();

  if (!viewerId) {
    return NextResponse.json({ error: "Missing viewerId" }, { status: 400 });
  }

  const key = redisKey("live-viewers", "tombstone-v2");
  const viewerKey = `${key}:${viewerId}`;

  await redis.set(viewerKey, "1", { ex: 30 });

  const keys = await redis.keys(`${key}:*`);

  return NextResponse.json({
    count: keys.length,
  });
}
