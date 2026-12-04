import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DecisionAnalysis } from "../shared/careerTypes";
import {
  getDecisionFallback,
  getMissionFallback,
} from "../shared/simulationLearning";
import { simulationStages } from "../shared/careerEngine";
import { invokeLLM, type InvokeResult } from "./_core/llm";

vi.mock("./_core/llm", () => ({ invokeLLM: vi.fn() }));

import { analyzeDecision, reviewMission } from "./simulationAI";

const goodDecision: DecisionAnalysis = {
  verdict: "strong",
  explanation:
    "Inspecting and cleaning the customer data first helps expose quality issues before a churn model is built.",
  better_approach:
    "Next define the churn window and label quality, then create a baseline with a held-out evaluation split.",
  skill_impacts: {
    Analytical: 4,
    Technical: 2,
    "Problem Solving": 4,
    Communication: 0,
    "Career Knowledge": 3,
  },
};

function response(content: string): InvokeResult {
  return {
    id: "mock-response",
    created: 0,
    model: "gemini-3.5-flash-lite",
    choices: [
      {
        index: 0,
        message: { role: "assistant", content },
        finish_reason: "stop",
      },
    ],
    usage: { prompt_tokens: 20, completion_tokens: 30, total_tokens: 50 },
  };
}

function decisionPrompt(): string {
  const params = vi.mocked(invokeLLM).mock.calls[0][0];
  const userMessage = params.messages.find(message => message.role === "user");
  return typeof userMessage?.content === "string" ? userMessage.content : "";
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("simulation AI feedback", () => {
  it("returns validated structured decision analysis and includes the selected option rationale in the prompt", async () => {
    vi.mocked(invokeLLM).mockResolvedValueOnce(
      response(`\`\`\`json\n${JSON.stringify(goodDecision)}\n\`\`\``)
    );

    const result = await analyzeDecision(0, 1);

    expect(result).toEqual({
      analysis: goodDecision,
      source: "ai",
      retryable: false,
    });
    const params = vi.mocked(invokeLLM).mock.calls[0][0];
    expect(params.model).toBe("gemini-3.5-flash-lite");
    expect(params.max_tokens).toBeLessThanOrEqual(700);
    const format = params.response_format;
    expect(format?.type).toBe("json_schema");
    if (format?.type !== "json_schema")
      throw new Error("Expected strict JSON schema");
    expect(format.json_schema.strict).toBe(true);
    expect(format.json_schema.schema.additionalProperties).toBe(false);
    expect(format.json_schema.schema.required).toEqual([
      "verdict",
      "explanation",
      "better_approach",
      "skill_impacts",
    ]);
    const impactSchema = (
      format.json_schema.schema.properties as Record<
        string,
        {
          required?: string[];
          additionalProperties?: boolean;
          properties?: Record<
            string,
            { minimum?: number; maximum?: number; type?: string }
          >;
        }
      >
    ).skill_impacts;
    expect(impactSchema.required).toEqual([
      "Analytical",
      "Technical",
      "Problem Solving",
      "Communication",
      "Career Knowledge",
    ]);
    expect(impactSchema.additionalProperties).toBe(false);
    expect(
      Object.values(impactSchema.properties ?? {}).every(
        value =>
          value.minimum === -4 &&
          value.maximum === 8 &&
          value.type === "integer"
      )
    ).toBe(true);

    const prompt = decisionPrompt();
    const stage = simulationStages[0];
    expect(prompt).toContain(stage.scenario);
    expect(prompt).toContain(stage.question);
    expect(prompt).toContain(stage.options[1]);
    expect(prompt).toContain('"choice_index":1');
    expect(prompt).toContain('"formative_impact_guide"');
    expect(prompt).toContain('"Analytical":4');
    const stageWithRationales = stage as typeof stage & {
      rationales?: string[];
      optionRationales?: string[];
    };
    const selectedRationale =
      stageWithRationales.rationales?.[1] ??
      stageWithRationales.optionRationales?.[1] ??
      getDecisionFallback(0, 1).explanation;
    expect(selectedRationale.trim()).not.toBe("");
    expect(prompt).toContain(selectedRationale);
    expect(prompt).toContain("selected_option_rationale");
    expect(prompt).not.toContain("Ananya");
  });

  it("uses a distinct choice-specific local explanation when the LLM rejects the request", async () => {
    vi.mocked(invokeLLM).mockRejectedValue(new Error("service unavailable"));

    const first = await analyzeDecision(0, 0);
    const second = await analyzeDecision(0, 2);

    expect(first).toMatchObject({
      analysis: getDecisionFallback(0, 0),
      source: "fallback",
      retryable: true,
    });
    expect(second).toMatchObject({
      analysis: getDecisionFallback(0, 2),
      source: "fallback",
      retryable: true,
    });
    expect(first.analysis.explanation).not.toBe(second.analysis.explanation);
  });

  it("falls back when impact values are out of range or the response is malformed", async () => {
    const invalidImpacts = {
      ...goodDecision,
      skill_impacts: { ...goodDecision.skill_impacts, Technical: 9 },
    };
    vi.mocked(invokeLLM)
      .mockResolvedValueOnce(response(JSON.stringify(invalidImpacts)))
      .mockResolvedValueOnce(response("not JSON"));

    const invalid = await analyzeDecision(0, 1);
    const malformed = await analyzeDecision(0, 2);

    expect(invalid).toMatchObject({
      analysis: getDecisionFallback(0, 1),
      source: "fallback",
      retryable: true,
    });
    expect(malformed).toMatchObject({
      analysis: getDecisionFallback(0, 2),
      source: "fallback",
      retryable: true,
    });
  });

  it("sends the actual mission answer and returns grounded structured feedback", async () => {
    const answer =
      "I would inspect missing values, define a churn window, and compare recall before picking a threshold.";
    const feedback = {
      good: "You named concrete data checks and connected the churn definition to the prediction task.",
      improvement:
        "Add how you would validate the label window and compare false-positive costs with the business team.",
    };
    vi.mocked(invokeLLM).mockResolvedValueOnce(
      response(JSON.stringify(feedback))
    );

    const result = await reviewMission(answer);

    expect(result).toEqual({ ...feedback, source: "ai", retryable: false });
    const params = vi.mocked(invokeLLM).mock.calls[0][0];
    expect(params.max_tokens).toBeLessThanOrEqual(260);
    const userMessage = params.messages.find(
      message => message.role === "user"
    );
    expect(userMessage?.content).toContain(answer);
    expect(userMessage?.content).toContain("do not invent dataset findings");
    expect(JSON.stringify(params)).not.toContain("Ananya");
  });

  it("falls back for malformed mission output and unavailable service", async () => {
    const answer = "I would compare missing values before training a baseline.";
    vi.mocked(invokeLLM)
      .mockResolvedValueOnce(response("```json\n{ broken\n```"))
      .mockRejectedValueOnce(new Error("service unavailable"));

    const malformed = await reviewMission(answer);
    const rejected = await reviewMission(answer);

    expect(malformed).toEqual({
      ...getMissionFallback(answer),
      source: "fallback",
      retryable: true,
    });
    expect(rejected).toEqual({
      ...getMissionFallback(answer),
      source: "fallback",
      retryable: true,
    });
  });

  it("returns a retryable local fallback when the request exceeds the deadline", async () => {
    vi.useFakeTimers();
    vi.mocked(invokeLLM).mockImplementation(
      () => new Promise<InvokeResult>(() => undefined)
    );

    const pending = analyzeDecision(0, 0);
    await vi.advanceTimersByTimeAsync(18_000);

    await expect(pending).resolves.toMatchObject({
      analysis: getDecisionFallback(0, 0),
      source: "fallback",
      retryable: true,
    });
  });
});
