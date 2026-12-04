import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  enforceSignedInAIRateLimit,
  resetAIControlsForTests,
  runAuthenticatedCanonicalAICache,
  runUserScopedAICache,
} from "./aiControls";

beforeEach(() => resetAIControlsForTests());
afterEach(() => resetAIControlsForTests());

describe("process-local AI controls", () => {
  it("limits by account independently of proxy address and enforces both per-minute and hourly budgets", () => {
    const userId = 17;
    for (let i = 0; i < 12; i += 1) enforceSignedInAIRateLimit(userId, 10_000);
    expect(() => enforceSignedInAIRateLimit(userId, 10_001)).toThrow(/this account \(per minute\).*Retry in/);

    for (let i = 0; i < 12; i += 1) enforceSignedInAIRateLimit(userId, 71_000);
    for (let i = 0; i < 6; i += 1) enforceSignedInAIRateLimit(userId, 132_000);
    expect(() => enforceSignedInAIRateLimit(userId, 132_001)).toThrow(/this account \(per hour\).*Retry in/);
  });

  it("limits global process volume across otherwise distinct accounts", () => {
    for (let i = 0; i < 36; i += 1) enforceSignedInAIRateLimit(1_000 + i, 50_000);
    expect(() => enforceSignedInAIRateLimit(9_999, 50_001)).toThrow(/service \(per minute\).*Retry in/);
  });

  it("deduplicates and caches only successful results within an account scope", async () => {
    let calls = 0;
    const produce = async () => {
      calls += 1;
      return { value: "private answer", source: "ai" as const };
    };
    const first = await runUserScopedAICache({
      userId: 101,
      namespace: "mentor",
      input: { question: "next" },
      produce,
      shouldCache: result => result.source === "ai",
    });
    const sameUser = await runUserScopedAICache({
      userId: 101,
      namespace: "mentor",
      input: { question: "next" },
      produce,
      shouldCache: result => result.source === "ai",
    });
    const otherUser = await runUserScopedAICache({
      userId: 102,
      namespace: "mentor",
      input: { question: "next" },
      produce,
      shouldCache: result => result.source === "ai",
    });
    expect(first.cached).toBe(false);
    expect(sameUser.cached).toBe(true);
    expect(otherUser.cached).toBe(false);
    expect(calls).toBe(2);
  });

  it("does not persist fallback responses and only shares canonical results when authenticated", async () => {
    let fallbackCalls = 0;
    const fallbackProducer = async (): Promise<{ source: "ai" | "fallback" }> => {
      fallbackCalls += 1;
      return { source: "fallback" as const };
    };
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await runUserScopedAICache({
        userId: 103,
        namespace: "project",
        input: { description: "retry me" },
        produce: fallbackProducer,
        shouldCache: result => result.source === "ai",
      });
      expect(response.cached).toBe(false);
    }
    expect(fallbackCalls).toBe(2);

    let canonicalCalls = 0;
    const canonicalProducer = async () => ({ source: "ai" as const, analysis: ++canonicalCalls });
    await runAuthenticatedCanonicalAICache({
      authenticated: false,
      namespace: "simulation",
      input: { stage: 1, choice: 2 },
      produce: canonicalProducer,
      shouldCache: result => result.source === "ai",
    });
    const authenticated = await runAuthenticatedCanonicalAICache({
      authenticated: true,
      namespace: "simulation",
      input: { stage: 1, choice: 2 },
      produce: canonicalProducer,
      shouldCache: result => result.source === "ai",
    });
    const secondAuthenticated = await runAuthenticatedCanonicalAICache({
      authenticated: true,
      namespace: "simulation",
      input: { stage: 1, choice: 2 },
      produce: canonicalProducer,
      shouldCache: result => result.source === "ai",
    });
    expect(authenticated.cached).toBe(false);
    expect(secondAuthenticated.cached).toBe(true);
    expect(canonicalCalls).toBe(2);
  });
});
