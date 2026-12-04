import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createServer, type Server } from "node:http";
import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import app from "../api/index";

let server: Server;
let origin: string;

beforeAll(async () => {
  server = createServer(app);
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterEach(() => { vi.unstubAllEnvs(); });
afterAll(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
});

describe("Vercel API and static output contract", () => {
  it("publishes only the frontend directory and routes API requests before SPA pages", () => {
    const config = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
    expect(config.outputDirectory).toBe("dist/public");
    expect(config.buildCommand).toBe("pnpm build:static");
    expect(config.rewrites).toEqual([
      { source: "/api/:path*", destination: "/api/index" },
      { source: "/:path*", destination: "/index.html" },
    ]);
    expect(config.functions["api/index.ts"].maxDuration).toBeGreaterThanOrEqual(30);
    const apiSource = readFileSync(new URL("../api/index.ts", import.meta.url), "utf8");
    expect(apiSource).not.toContain("listen(");
    expect(apiSource).not.toMatch(/(?:from|import)\s*["'][^"']*vite/);
  });

  it("exports an invokable health endpoint without needing a standalone server or credentials", async () => {
    vi.stubEnv("MANUS_API_KEY", "");
    vi.stubEnv("DATABASE_URL", "");
    const response = await fetch(`${origin}/api/health`);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toEqual({ status: "ok" });
  });

  it("serves runtime public configuration while keeping private keys out", async () => {
    vi.stubEnv("MANUS_PROJECT_ID", "vercel-runtime-project");
    vi.stubEnv("MANUS_API_KEY", "private-api-test-only");
    vi.stubEnv("MANUS_JWT_SECRET", "private-signing-test-only");
    vi.stubEnv("DATABASE_URL", "private-db-test-only");
    const response = await fetch(`${origin}/api/platform/config.js`);
    const body = await response.text();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/javascript");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body).toContain("vercel-runtime-project");
    expect(body).not.toContain("private-api-test-only");
    expect(body).not.toContain("private-signing-test-only");
    expect(body).not.toContain("private-db-test-only");
  });

  it("keeps the original API path and query usable by tRPC", async () => {
    const response = await fetch(`${origin}/api/trpc/auth.me?batch=1&input=%7B%7D`);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    const body = await response.json();
    expect(body).toEqual([{ result: { data: { json: null } } }]);
  });

  it("returns JSON 404 for unknown APIs rather than the SPA or raw server source", async () => {
    const response = await fetch(`${origin}/api/not-a-route`);
    expect(response.status).toBe(404);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toEqual({ error: "API route not found" });
  });
});
