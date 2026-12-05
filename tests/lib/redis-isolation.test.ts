import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { evalMock } = vi.hoisted(() => ({ evalMock: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@upstash/redis", () => ({ Redis: { fromEnv: () => ({ eval: evalMock }) } }));
import { allowAuthAttempt } from "../../lib/auth-rate-limit";
import { redisKey } from "../../lib/redis-keys";

beforeEach(() => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test");
  vi.stubEnv("REDIS_NAMESPACE", "");
});
afterEach(() => { vi.resetAllMocks(); vi.unstubAllEnvs(); });

describe("shared Redis isolation", () => {
  it("does not let test login attempts exhaust the live account's allowance", async () => {
    const counts = new Map<string, number>();
    evalMock.mockImplementation(async (_script, keys: string[]) => {
      const count = (counts.get(keys[0]) ?? 0) + 1;
      counts.set(keys[0], count);
      return count;
    });
    vi.stubEnv("REDIS_NAMESPACE", "tombstonemap:test");
    for (let i = 0; i < 10; i++) expect(await allowAuthAttempt("sign-in", "person@example.com")).toBe(true);
    expect(await allowAuthAttempt("sign-in", "person@example.com")).toBe(false);

    vi.stubEnv("REDIS_NAMESPACE", "tombstonemap:production");
    expect(await allowAuthAttempt("sign-in", "person@example.com")).toBe(true);
    expect(evalMock.mock.lastCall![1][0]).not.toContain("person@example.com");
  });

  it("preserves existing deployment keys when no namespace is configured", () => {
    expect(redisKey("live-viewers", "tombstone-v2")).toBe("tombstone-v2:live-viewers");
    expect(redisKey("auth:sign-in:hash")).toBe("tombstone:auth:sign-in:hash");
    expect(redisKey("recovery:hash")).toBe("tombstone:recovery:hash");
  });

  it("prevents a configured namespace from broadening the viewer key search", () => {
    vi.stubEnv("REDIS_NAMESPACE", "other-app*");
    expect(() => redisKey("live-viewers", "tombstone-v2")).toThrow("REDIS_NAMESPACE");
  });
});
