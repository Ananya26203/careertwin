import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CareerState } from "../shared/careerTypes";
import type { User } from "../drizzle/schema";

vi.mock("./db", () => ({
  createCareerShare: vi.fn(async () => undefined),
  getCareerPublicSnapshot: vi.fn(async () => null),
  getCareerStateJson: vi.fn(async () => null),
  saveCareerStateJson: vi.fn(async () => undefined),
}));
vi.mock("./_core/llm", () => ({ invokeLLM: vi.fn(async () => { throw new Error("LLM unavailable"); }) }));

import * as db from "./db";
import { invokeLLM } from "./_core/llm";
import { resetAIControlsForTests } from "./aiControls";
import { careerRouter } from "./careerRouter";

const testState: CareerState = {
  version: 1,
  profile: {
    name: "Ananya Ray",
    college: "Private College",
    degree: "B.Tech",
    year: "First year",
    branch: "Computer Science",
    target: "AI/ML Engineer",
    careers: ["AI/ML Engineer"],
    interests: ["Machine Learning"],
    dailyHours: 2,
    learningStyle: "Hands-on",
    environment: "Collaborative",
    location: "Private location",
    internship: "Looking",
  },
  skills: [{ id: "python", name: "Python", score: 78, level: "Intermediate", lastPracticed: "2026-12-01" }],
  projects: [{
    id: "project-1", name: "Data Analysis", description: "A small analysis project.", technologies: ["Python"], role: "Developer",
    githubUrl: "", demoUrl: "", type: "Coursework", date: "2026-11-01", skills: ["Python"],
  }],
  evidence: [{ id: "evidence-1", title: "Project reflection", skills: ["Python"], status: "Self-reported", date: "2026-11-01", sourceId: "private-source" }],
  factors: { skills: 60, projects: 40, problemSolving: 55, simulation: 20, consistency: 30, communication: 50 },
  xp: 120,
  streak: 3,
  completed: ["private-task"],
  simulationResults: [{ stage: 1, choice: 0, quality: 70, completedAt: "2026-11-01" }],
  history: [{ id: "history-1", previous: 50, current: 52, reason: "private reason", date: "2026-11-01" }],
  savedOpportunities: ["private-opportunity"],
  rescue: { reason: "private rescue", completed: [1] },
  onboardingComplete: true,
};

function context(userId = 41, ip = "career-router-test") {
  return {
    user: { id: userId, openId: `user-${userId}`, role: "user" } as User,
    req: { ip, socket: { remoteAddress: ip } } as never,
    res: {} as never,
  };
}

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  resetAIControlsForTests();
});

beforeEach(() => {
  vi.mocked(invokeLLM).mockRejectedValue(new Error("LLM unavailable"));
});

describe("careerRouter", () => {
  it("loads and saves account state using only the authenticated user ID", async () => {
    vi.mocked(db.getCareerStateJson).mockResolvedValueOnce(JSON.stringify(testState));
    const caller = careerRouter.createCaller(context(41));
    expect(await caller.load()).toEqual(testState);
    expect(db.getCareerStateJson).toHaveBeenCalledWith(41);

    const stateWithAI = {
      ...testState,
      simulationResults: [{ ...testState.simulationResults[0], impacts: { Analytical: 4, Technical: 2, 'Problem Solving': 4, Communication: 0, 'Career Knowledge': 3 }, analysis: { verdict: 'strong' as const, explanation: 'Grounded explanation.', better_approach: 'Concrete next step.', skill_impacts: { Analytical: 4, Technical: 2, 'Problem Solving': 4, Communication: 0, 'Career Knowledge': 3 } }, analysisSource: 'ai' as const }],
      missionFeedback: [{ id: 'mission-2026-12-04', answer: 'Specific submitted analysis notes for a small dataset.', good: 'You described a concrete approach.', improvement: 'Add how you would validate the result.', source: 'ai' as const }],
    };
    expect(await caller.save({ state: stateWithAI })).toEqual({ success: true });
    expect(db.saveCareerStateJson).toHaveBeenCalledWith(41, expect.any(String));
    expect(JSON.parse(vi.mocked(db.saveCareerStateJson).mock.calls[0][1])).toEqual(stateWithAI);
  });

  it('rejects a private load query for a different viewer', async () => {
    await expect(careerRouter.createCaller(context(41)).load({ viewerId: 42 })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(db.getCareerStateJson).not.toHaveBeenCalled();
  });

  it("stores and returns only the explicit allowlisted public snapshot", async () => {
    const ownerCaller = careerRouter.createCaller(context(62));
    const { slug } = await ownerCaller.share({ state: testState });
    expect(slug).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(db.createCareerShare).toHaveBeenCalledWith(62, slug, expect.any(String));

    const serialized = vi.mocked(db.createCareerShare).mock.calls[0][2];
    const stored = JSON.parse(serialized) as Record<string, unknown>;
    expect(stored.profile).toEqual({ name: "Ananya Ray", target: "AI/ML Engineer" });
    expect(stored).not.toHaveProperty("college");
    expect(stored).not.toHaveProperty("completed");
    expect(stored).not.toHaveProperty("history");
    expect(stored).not.toHaveProperty("savedOpportunities");
    expect(stored).not.toHaveProperty("rescue");
    expect(stored).not.toHaveProperty('xp');
    expect(stored).not.toHaveProperty('streak');
    expect(stored).not.toHaveProperty('factors');
    expect(JSON.stringify(stored)).not.toContain('lastPracticed');
    expect(stored).toHaveProperty('readiness');
    expect(JSON.stringify(stored)).not.toContain("Private College");
    expect(JSON.stringify(stored)).not.toContain("private-source");

    vi.mocked(db.getCareerPublicSnapshot).mockResolvedValueOnce(serialized);
    const publicResult = await careerRouter.createCaller(context()).publicProfile({ slug });
    expect(publicResult).toEqual(stored);
    expect(publicResult).not.toHaveProperty("profile.profile");
    expect(db.getCareerPublicSnapshot).toHaveBeenCalledWith(slug);
  });

  it("rejects malformed or oversized state before persistence", async () => {
    await expect(careerRouter.createCaller(context(73)).save({ state: { ...testState, version: 2 } as never })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(db.saveCareerStateJson).not.toHaveBeenCalled();
  });

  it("provides deterministic anonymous demo fallbacks without paid AI calls", async () => {
    const caller = careerRouter.createCaller(context(0, "mentor-test-ip"));
    const first = await caller.mentor({ state: testState, question: "What should I learn next?" });
    expect(first).toMatchObject({ source: "fallback", cached: false, retryable: false });
    expect(first.notice).toContain("no AI call was made");
    expect(first.text).toContain("AI/ML Engineer");
    expect(first.text).toContain("Python");
    expect(await caller.analyzeProject({ description: "Built a small Python data report.", technologies: ["Python"] }))
      .toMatchObject({ skills: ["Python"], source: "fallback", retryable: false, cached: false, notice: expect.stringContaining("no AI call") });
    expect(await caller.simulationAnalysis({ stage: 0, choice: 0 }))
      .toMatchObject({ source: "fallback", retryable: false, cached: false, notice: expect.stringContaining("no AI call") });
    expect(await caller.missionFeedback({ answer: "I would inspect missing values, define a label window, and compare recall before choosing a threshold." }))
      .toMatchObject({ source: "fallback", retryable: false, cached: false, notice: expect.stringContaining("no AI call") });
    expect(invokeLLM).not.toHaveBeenCalled();
  });

  it('keeps explicitly selected demo guidance non-paid even with a valid account session', async () => {
    const caller = careerRouter.createCaller(context(91));
    expect(await caller.mentor({ state: testState, question: 'What next?', demo: true }))
      .toMatchObject({ source: 'fallback', retryable: false, cached: false });
    expect(await caller.analyzeProject({ description: 'Python report', technologies: ['Python'], demo: true }))
      .toMatchObject({ source: 'fallback', retryable: false });
    expect(await caller.simulationAnalysis({ stage: 0, choice: 0, demo: true }))
      .toMatchObject({ source: 'fallback', retryable: false });
    expect(await caller.missionFeedback({ answer: 'I inspected missing values and reported a clear limitation.', demo: true }))
      .toMatchObject({ source: 'fallback', retryable: false });
    expect(invokeLLM).not.toHaveBeenCalled();
  });

  it("sends only compact, redacted context and follows bounded mentor history; successful answers are user-scoped cached", async () => {
    vi.mocked(invokeLLM).mockResolvedValueOnce({
      choices: [{ message: { role: "assistant", content: "**Next step:** Spend 20 minutes comparing baseline metrics; this fits your study time." } }],
    } as never);
    const caller = careerRouter.createCaller(context(41, "mentor-user-ip-one"));
    const input = {
      state: testState,
      question: "What should I learn next?",
      history: [{ role: "user" as const, text: "I prefer practical work." }, { role: "assistant" as const, text: "Let's focus on your next small step." }],
    };
    const first = await caller.mentor(input);
    const second = await careerRouter.createCaller(context(41, "mentor-user-ip-two")).mentor(input);
    const otherAccount = await careerRouter.createCaller(context(42, "mentor-user-ip-three")).mentor(input);
    expect(first).toMatchObject({ source: "ai", cached: false, retryable: false });
    expect(second).toMatchObject({ source: "ai", cached: true });
    expect(otherAccount).toMatchObject({ source: "fallback", cached: false, retryable: true });
    expect(invokeLLM).toHaveBeenCalledTimes(2);
    const params = vi.mocked(invokeLLM).mock.calls[0][0];
    const serialized = JSON.stringify(params);
    expect(serialized).not.toContain("Ananya Ray");
    expect(serialized).not.toContain("Private College");
    expect(serialized).not.toContain("Private location");
    expect(serialized).not.toContain("private-source");
    expect(serialized).not.toContain("private-opportunity");
    const contextMessage = params.messages[1];
    expect(contextMessage.content).toContain('"dailyHours":2');
    expect(contextMessage.content).toContain("topRelevantGaps");
    expect(serialized).toContain("I prefer practical work.");
    expect(params.messages.slice(-2).map(message => message.role)).toEqual(["assistant", "user"]);
  });

  it("does not cache fallback responses so identical requests can recover on retry", async () => {
    const caller = careerRouter.createCaller(context(54, "retryable-fallback-ip"));
    const input = { state: testState, question: "How should I practice statistics?" };
    const first = await caller.mentor(input);
    const retry = await caller.mentor(input);
    expect(first).toMatchObject({ source: "fallback", cached: false, retryable: true });
    expect(retry).toMatchObject({ source: "fallback", cached: false, retryable: true });
    expect(invokeLLM).toHaveBeenCalledTimes(2);
  });

  it("shares canonical simulation feedback only across authenticated requests", async () => {
    const validAnalysis = {
      verdict: "mixed",
      explanation: "Inspecting data quality first can reveal missing values and label issues.",
      better_approach: "Next define the churn window and build a measured baseline.",
      skill_impacts: { Analytical: 1, Technical: 1, "Problem Solving": 1, Communication: 0, "Career Knowledge": 0 },
    };
    vi.mocked(invokeLLM).mockResolvedValueOnce({
      choices: [{ message: { role: "assistant", content: JSON.stringify(validAnalysis) } }],
    } as never);
    const first = await careerRouter.createCaller(context(301)).simulationAnalysis({ stage: 0, choice: 0 });
    const second = await careerRouter.createCaller(context(302)).simulationAnalysis({ stage: 0, choice: 0 });
    const anonymous = await careerRouter.createCaller(context(0)).simulationAnalysis({ stage: 0, choice: 0 });
    expect(first).toMatchObject({ source: "ai", cached: false });
    expect(second).toMatchObject({ source: "ai", cached: true });
    expect(anonymous).toMatchObject({ source: "fallback", cached: false, retryable: false });
    expect(invokeLLM).toHaveBeenCalledTimes(1);
  });

  it('offers retryable AI fallback for authenticated decision and mission calls', async () => {
    const caller = careerRouter.createCaller(context(77, 'hackathon-feedback-test'));
    const decision = await caller.simulationAnalysis({ stage: 0, choice: 0 });
    expect(decision).toMatchObject({ source: 'fallback', retryable: true, cached: false, analysis: { verdict: 'mixed' } });
    expect(decision.analysis.explanation).toContain('baseline');
    const missionAnswer = 'I would inspect missing values, define the label window, and compare recall before picking a threshold.';
    const feedback = await caller.missionFeedback({ answer: missionAnswer });
    expect(feedback).toMatchObject({ source: 'fallback', retryable: true, cached: false });
    expect(feedback.good).toContain('I would inspect missing values');
    expect(invokeLLM).toHaveBeenCalledTimes(2);
    await expect(caller.simulationAnalysis({ stage: 3, choice: 1 })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    await expect(caller.missionFeedback({ answer: 'short' })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    expect(invokeLLM).toHaveBeenCalledTimes(2);
  });

  it("uses per-account limits across changing proxy IPs and includes retry timing", async () => {
    const firstIp = careerRouter.createCaller(context(181, "first-proxy-ip"));
    const secondIp = careerRouter.createCaller(context(181, "second-proxy-ip"));
    for (let attempt = 0; attempt < 12; attempt += 1) {
      await (attempt % 2 === 0 ? firstIp : secondIp).mentor({ state: testState, question: `Question ${attempt}` });
    }
    await expect(secondIp.mentor({ state: testState, question: "One too many" }))
      .rejects.toMatchObject({ code: "TOO_MANY_REQUESTS", message: expect.stringMatching(/Retry in \d+ seconds/) });
    expect(invokeLLM).toHaveBeenCalledTimes(12);
  });

  it("rejects non-GitHub URLs before making any outbound request", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    await expect(careerRouter.createCaller(context(0, "ssrf-test-ip")).repository({ url: "https://127.0.0.1/admin" }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(careerRouter.createCaller(context(0, "ssrf-test-ip-2")).repository({ url: "https://github.com.evil.example/alice/repo" }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('marks GitHub lookup failure as manual URL-only evidence', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('GitHub unavailable')));
    const result = await careerRouter.createCaller(context(0, 'github-fallback-test')).repository({ url: 'https://github.com/example/student-project' });
    expect(result.source).toBe('manual');
    expect(result.languages).toEqual([]);
  });
});
