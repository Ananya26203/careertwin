import express from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { publicPlatformScript } from "./publicConfig";
import { appRouter } from "../routers";
import { createContext } from "./context";

/** API-only application: no listener, Vite imports, or static server output. */
export function createApiApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use("/api/trpc", (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    if (req.method === "POST" && req.get("X-CareerTwin-Client") !== "web") {
      res.status(403).json({ error: "CSRF check failed" });
      return;
    }
    next();
  });
  app.use(express.json({ limit: "256kb" }));
  app.use(express.urlencoded({ limit: "256kb", extended: true, parameterLimit: 1000 }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/platform/config.js", (_req, res) => {
    res.set("Cache-Control", "no-store").type("application/javascript").send(publicPlatformScript());
  });
  app.use(
    "/api/trpc",
    createExpressMiddleware({ router: appRouter, createContext })
  );
  // Unknown API endpoints must not fall through to the SPA's index.html.
  app.use("/api", (_req, res) => res.status(404).json({ error: "API route not found" }));
  return app;
}
