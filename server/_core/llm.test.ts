import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { invokeLLM } from "./llm";

const validCompletion = {
  id: "mock",
  created: 0,
  model: "gemini-3.5-flash-lite",
  choices: [{ index: 0, message: { role: "assistant", content: "A concise response." }, finish_reason: "stop" }],
};

beforeEach(() => {
  vi.stubEnv("MANUS_API_URL", "https://platform.test");
  vi.stubEnv("MANUS_API_KEY", "unit-test-key");
  vi.spyOn(Math, "random").mockReturnValue(0);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("invokeLLM bounded upstream requests", () => {
  it("retries a transient 503 once and sends the model and server credential", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response("temporary", { status: 503, headers: { "retry-after": "0" } }))
      .mockResolvedValueOnce(new Response(JSON.stringify(validCompletion), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await invokeLLM({
      model: "gemini-3.5-flash-lite",
      timeoutMs: 1_000,
      maxRetries: 5,
      messages: [{ role: "user", content: "Test" }],
    });

    expect(result.choices[0].message.content).toBe("A concise response.");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://platform.test/v1/chat/completions");
    expect(init.headers).toMatchObject({ authorization: "Bearer unit-test-key" });
    expect(JSON.parse(String(init.body))).toMatchObject({ model: "gemini-3.5-flash-lite" });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("retries a network error once and honors a short Retry-After within the deadline", async () => {
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new Error("temporary socket failure"))
      .mockResolvedValueOnce(new Response(JSON.stringify(validCompletion), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(invokeLLM({ timeoutMs: 1_000, messages: [{ role: "user", content: "Network retry" }] }))
      .resolves.toMatchObject({ choices: [{ message: { content: "A concise response." } }] });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const retryAfterFetch = vi.fn()
      .mockResolvedValueOnce(new Response("busy", { status: 429, headers: { "retry-after": "0.05" } }))
      .mockResolvedValueOnce(new Response(JSON.stringify(validCompletion), { status: 200 }));
    vi.stubGlobal("fetch", retryAfterFetch);
    const start = Date.now();
    await invokeLLM({ timeoutMs: 1_000, messages: [{ role: "user", content: "Respect retry time" }] });
    expect(Date.now() - start).toBeGreaterThanOrEqual(40);
    expect(retryAfterFetch).toHaveBeenCalledTimes(2);
  });

  it("does not retry terminal 400 or 412 responses", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("invalid request", { status: 400, statusText: "Bad Request" }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(invokeLLM({ messages: [{ role: "user", content: "Bad input" }] }))
      .rejects.toThrow(/400 Bad Request/);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockClear();
    fetchMock.mockResolvedValue(new Response("usage exhausted", { status: 412, statusText: "Precondition Failed" }));
    await expect(invokeLLM({ messages: [{ role: "user", content: "Stop" }] }))
      .rejects.toThrow(/412 Precondition Failed/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("throws an HTTP-200 error object before examining choices and does not retry", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      error: { message: "unsupported request shape" },
      choices: [{ message: { content: "must not be used" } }],
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(invokeLLM({ messages: [{ role: "user", content: "Test" }] }))
      .rejects.toThrow("unsupported request shape");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("aborts a stalled upstream request at the deadline and launches no background retry", async () => {
    const captured: { signal?: AbortSignal } = {};
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      captured.signal = init?.signal as AbortSignal;
      captured.signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
    }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(invokeLLM({
      timeoutMs: 35,
      maxRetries: 1,
      messages: [{ role: "user", content: "Wait" }],
    })).rejects.toThrow(/timed out/i);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(captured.signal?.aborted).toBe(true);
  });

  it("rejects missing or empty completion text rather than returning a false success", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { role: "assistant", content: "  " }, finish_reason: "stop" }],
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(invokeLLM({ messages: [{ role: "user", content: "Test" }] }))
      .rejects.toThrow(/no usable completion text/);
  });
});
