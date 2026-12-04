import { ENV } from "./env";

export type Role = "system" | "user" | "assistant" | "tool" | "function";

export type TextContent = {
  type: "text";
  text: string;
};

export type ImageContent = {
  type: "image_url";
  image_url: {
    url: string;
    detail?: "auto" | "low" | "high";
  };
};

export type FileContent = {
  type: "file_url";
  file_url: {
    url: string;
    mime_type?: "audio/mpeg" | "audio/wav" | "application/pdf" | "audio/mp4" | "video/mp4" ;
  };
};

export type MessageContent = string | TextContent | ImageContent | FileContent;

export type Message = {
  role: Role;
  content: MessageContent | MessageContent[];
  name?: string;
  tool_call_id?: string;
};

export type Tool = {
  type: "function";
  function: {
    name: string;
    description?: string;
    parameters?: Record<string, unknown>;
  };
};

export type ToolChoicePrimitive = "none" | "auto" | "required";
export type ToolChoiceByName = { name: string };
export type ToolChoiceExplicit = {
  type: "function";
  function: {
    name: string;
  };
};

export type ToolChoice =
  | ToolChoicePrimitive
  | ToolChoiceByName
  | ToolChoiceExplicit;

export type InvokeParams = {
  messages: Message[];
  tools?: Tool[];
  toolChoice?: ToolChoice;
  tool_choice?: ToolChoice;
  maxTokens?: number;
  max_tokens?: number;
  outputSchema?: OutputSchema;
  output_schema?: OutputSchema;
  responseFormat?: ResponseFormat;
  response_format?: ResponseFormat;
  model?: string;
  thinking?: Record<string, unknown>;
  reasoning?: Record<string, unknown>;
  /** Total upstream request budget, including retries and backoff. */
  timeoutMs?: number;
  /** Maximum transient retries; capped at one to keep paid work bounded. */
  maxRetries?: number;
};

export type ToolCall = {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
};

export type InvokeResult = {
  id: string;
  created: number;
  model: string;
  choices: Array<{
    index: number;
    message: {
      role: Role;
      content: string | Array<TextContent | ImageContent | FileContent>;
      tool_calls?: ToolCall[];
    };
    finish_reason: string | null;
  }>;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
};

export type JsonSchema = {
  name: string;
  schema: Record<string, unknown>;
  strict?: boolean;
};

export type OutputSchema = JsonSchema;

export type ResponseFormat =
  | { type: "text" }
  | { type: "json_object" }
  | { type: "json_schema"; json_schema: JsonSchema };

const ensureArray = (
  value: MessageContent | MessageContent[]
): MessageContent[] => (Array.isArray(value) ? value : [value]);

const normalizeContentPart = (
  part: MessageContent
): TextContent | ImageContent | FileContent => {
  if (typeof part === "string") {
    return { type: "text", text: part };
  }

  if (part.type === "text") {
    return part;
  }

  if (part.type === "image_url") {
    return part;
  }

  if (part.type === "file_url") {
    return part;
  }

  throw new Error("Unsupported message content part");
};

const normalizeMessage = (message: Message) => {
  const { role, name, tool_call_id } = message;

  if (role === "tool" || role === "function") {
    const content = ensureArray(message.content)
      .map(part => (typeof part === "string" ? part : JSON.stringify(part)))
      .join("\n");

    return {
      role,
      name,
      tool_call_id,
      content,
    };
  }

  const contentParts = ensureArray(message.content).map(normalizeContentPart);

  // If there's only text content, collapse to a single string for compatibility
  if (contentParts.length === 1 && contentParts[0].type === "text") {
    return {
      role,
      name,
      content: contentParts[0].text,
    };
  }

  return {
    role,
    name,
    content: contentParts,
  };
};

const normalizeToolChoice = (
  toolChoice: ToolChoice | undefined,
  tools: Tool[] | undefined
): "none" | "auto" | ToolChoiceExplicit | undefined => {
  if (!toolChoice) return undefined;

  if (toolChoice === "none" || toolChoice === "auto") {
    return toolChoice;
  }

  if (toolChoice === "required") {
    if (!tools || tools.length === 0) {
      throw new Error(
        "tool_choice 'required' was provided but no tools were configured"
      );
    }

    if (tools.length > 1) {
      throw new Error(
        "tool_choice 'required' needs a single tool or specify the tool name explicitly"
      );
    }

    return {
      type: "function",
      function: { name: tools[0].function.name },
    };
  }

  if ("name" in toolChoice) {
    return {
      type: "function",
      function: { name: toolChoice.name },
    };
  }

  return toolChoice;
};

const platformApiBase = () => {
  if (!ENV.forgeApiUrl.trim()) throw new Error("MANUS_API_URL is not configured");
  return ENV.forgeApiUrl.replace(/\/$/, "");
};
const resolveApiUrl = () => `${platformApiBase()}/v1/chat/completions`;

const assertApiKey = () => {
  if (!ENV.forgeApiKey) {
    throw new Error("MANUS_API_KEY is not configured");
  }
};

const normalizeResponseFormat = ({
  responseFormat,
  response_format,
  outputSchema,
  output_schema,
}: {
  responseFormat?: ResponseFormat;
  response_format?: ResponseFormat;
  outputSchema?: OutputSchema;
  output_schema?: OutputSchema;
}):
  | { type: "json_schema"; json_schema: JsonSchema }
  | { type: "text" }
  | { type: "json_object" }
  | undefined => {
  const explicitFormat = responseFormat || response_format;
  if (explicitFormat) {
    if (
      explicitFormat.type === "json_schema" &&
      !explicitFormat.json_schema?.schema
    ) {
      throw new Error(
        "responseFormat json_schema requires a defined schema object"
      );
    }
    return explicitFormat;
  }

  const schema = outputSchema || output_schema;
  if (!schema) return undefined;

  if (!schema.name || !schema.schema) {
    throw new Error("outputSchema requires both name and schema");
  }

  return {
    type: "json_schema",
    json_schema: {
      name: schema.name,
      schema: schema.schema,
      ...(typeof schema.strict === "boolean" ? { strict: schema.strict } : {}),
    },
  };
};

const DEFAULT_TIMEOUT_MS = 16_000;
const MAX_RETRIES = 1;
const RETRY_BASE_DELAY_MS = 300;
const RETRY_MAX_DELAY_MS = 30_000;

type FetchInit = NonNullable<Parameters<typeof fetch>[1]>;

const sleep = (ms: number) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));

const parseRetryAfter = (value: string | null): number | undefined => {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const at = Date.parse(value);
  return Number.isNaN(at) ? undefined : Math.max(0, at - Date.now());
};

const computeBackoffDelay = (
  attempt: number,
  retryAfterMs?: number
): number => {
  const cap = Math.min(RETRY_BASE_DELAY_MS * 2 ** attempt, RETRY_MAX_DELAY_MS);
  const jittered = Math.random() * cap;
  return Math.min(Math.max(jittered, retryAfterMs ?? 0), RETRY_MAX_DELAY_MS);
};

function timeoutError() {
  return new Error("LLM request timed out before a usable response was received");
}

function isTransientStatus(status: number) {
  return status === 408 || status === 429 || (status >= 500 && status <= 599);
}

async function waitWithinDeadline(delayMs: number, deadline: number) {
  const remaining = deadline - Date.now();
  if (remaining <= 0) throw timeoutError();
  if (delayMs >= remaining) {
    await sleep(remaining);
    throw timeoutError();
  }
  if (delayMs > 0) await sleep(delayMs);
  if (Date.now() >= deadline) throw timeoutError();
}

// Every attempt receives a real AbortSignal. The total deadline includes body
// transfer and retry delays; expired requests are never launched in background.
const fetchWithBackoff = async (
  url: string,
  init: FetchInit,
  options: { timeoutMs?: number; maxRetries?: number } = {}
): Promise<Response> => {
  const timeoutMs = Number.isFinite(options.timeoutMs) && (options.timeoutMs ?? 0) > 0
    ? Math.min(options.timeoutMs as number, 18_000)
    : DEFAULT_TIMEOUT_MS;
  const maxRetries = Number.isInteger(options.maxRetries)
    ? Math.max(0, Math.min(options.maxRetries as number, MAX_RETRIES))
    : MAX_RETRIES;
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw timeoutError();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), remaining);
    let response: Response | undefined;
    let body = "";
    try {
      response = await fetch(url, { ...init, signal: controller.signal });
      body = await response.text();
    } catch (error) {
      lastError = error;
      clearTimeout(timer);
      if (Date.now() >= deadline || controller.signal.aborted) throw timeoutError();
      if (attempt >= maxRetries) throw error;
      await waitWithinDeadline(computeBackoffDelay(attempt), deadline);
      continue;
    } finally {
      clearTimeout(timer);
    }

    if (Date.now() >= deadline) throw timeoutError();
    if (response.ok) {
      return new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers });
    }

    const responseError = new Error(`LLM invoke failed: ${response.status} ${response.statusText} – ${body}`);
    if (!isTransientStatus(response.status) || attempt >= maxRetries) throw responseError;
    lastError = responseError;
    const retryAfterMs = parseRetryAfter(response.headers.get("retry-after"));
    await waitWithinDeadline(computeBackoffDelay(attempt, retryAfterMs), deadline);
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("LLM request failed after exhausting transient retries");
};

export async function invokeLLM(params: InvokeParams): Promise<InvokeResult> {
  assertApiKey();

  const {
    messages,
    tools,
    toolChoice,
    tool_choice,
    outputSchema,
    output_schema,
    responseFormat,
    response_format,
    model,
    thinking,
    reasoning,
    maxTokens,
    max_tokens,
    timeoutMs,
    maxRetries,
  } = params;

  const payload: Record<string, unknown> = {
    messages: messages.map(normalizeMessage),
  };

  if (model) {
    payload.model = model;
  }

  if (tools && tools.length > 0) {
    payload.tools = tools;
  }

  const normalizedToolChoice = normalizeToolChoice(
    toolChoice || tool_choice,
    tools
  );
  if (normalizedToolChoice) {
    payload.tool_choice = normalizedToolChoice;
  }

  const resolvedMaxTokens = max_tokens ?? maxTokens;
  if (typeof resolvedMaxTokens === "number") {
    payload.max_tokens = resolvedMaxTokens;
  }

  if (thinking) {
    payload.thinking = thinking;
  }
  if (reasoning) {
    payload.reasoning = reasoning;
  }

  const normalizedResponseFormat = normalizeResponseFormat({
    responseFormat,
    response_format,
    outputSchema,
    output_schema,
  });

  if (normalizedResponseFormat) {
    payload.response_format = normalizedResponseFormat;
  }

  const response = await fetchWithBackoff(resolveApiUrl(), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${ENV.forgeApiKey}`,
    },
    body: JSON.stringify(payload),
  }, { timeoutMs, maxRetries });

  let raw: unknown;
  try {
    raw = await response.json();
  } catch {
    throw new Error("LLM invoke returned an invalid JSON response");
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("LLM invoke returned an invalid response object");
  }
  const responseObject = raw as Record<string, unknown>;
  if (responseObject.error) {
    const upstreamError = responseObject.error;
    const message = upstreamError && typeof upstreamError === "object" && "message" in upstreamError && typeof upstreamError.message === "string"
      ? upstreamError.message
      : typeof upstreamError === "string" ? upstreamError : JSON.stringify(upstreamError);
    throw new Error(`LLM invoke failed: ${message || "upstream returned an error"}`);
  }

  const choices = responseObject.choices;
  if (!Array.isArray(choices) || choices.length === 0) {
    throw new Error("LLM invoke returned no completion choices");
  }
  const firstChoice = choices[0];
  const message = firstChoice && typeof firstChoice === "object"
    ? (firstChoice as Record<string, unknown>).message
    : undefined;
  const content = message && typeof message === "object"
    ? (message as Record<string, unknown>).content
    : undefined;
  const hasText = typeof content === "string"
    ? content.trim().length > 0
    : Array.isArray(content) && content.some(part =>
      !!part && typeof part === "object" && (part as Record<string, unknown>).type === "text" &&
      typeof (part as Record<string, unknown>).text === "string" && ((part as Record<string, unknown>).text as string).trim().length > 0
    );
  if (!hasText) throw new Error("LLM invoke returned no usable completion text");

  return raw as InvokeResult;
}

export type ModelInfo = {
  id: string;
  object: string;
  created: number;
  owned_by: string;
};

export type ModelsResponse = {
  object: string;
  data: ModelInfo[];
};

export async function listLLMModels(): Promise<ModelsResponse> {
  assertApiKey();

  const url = `${platformApiBase()}/v1/models`;

  const response = await fetchWithBackoff(url, {
    headers: { authorization: `Bearer ${ENV.forgeApiKey}` },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `List LLM models failed: ${response.status} ${response.statusText} – ${errorText}`
    );
  }

  const raw: unknown = await response.json();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("List LLM models returned an invalid response object");
  }
  const responseObject = raw as Record<string, unknown>;
  if (responseObject.error) {
    const upstreamError = responseObject.error;
    const message = upstreamError && typeof upstreamError === "object" && "message" in upstreamError && typeof upstreamError.message === "string"
      ? upstreamError.message
      : typeof upstreamError === "string" ? upstreamError : JSON.stringify(upstreamError);
    throw new Error(`List LLM models failed: ${message || "upstream returned an error"}`);
  }
  if (!Array.isArray(responseObject.data)) {
    throw new Error("List LLM models returned no model catalog");
  }
  return raw as ModelsResponse;
}
