import "server-only";

// A namespace separates temporary app records within one Redis database.
// Leave it unset on existing deployments to preserve their original keys.
export function redisKey(suffix: string, legacyNamespace = "tombstone"): string {
  const namespace = process.env.REDIS_NAMESPACE?.trim() || legacyNamespace;
  if (!/^[a-zA-Z0-9:_-]{1,64}$/.test(namespace)) {
    throw new Error("REDIS_NAMESPACE must contain 1–64 letters, numbers, colons, underscores or hyphens.");
  }
  return `${namespace}:${suffix}`;
}
