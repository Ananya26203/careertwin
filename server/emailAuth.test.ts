import type { Request } from "express";
import { describe, expect, it } from "vitest";
import type { User } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { EMAIL_SESSION_COOKIE, getEmailSessionCookieOptions } from "./_core/emailAuth";
import {
  EmailAuthFailure,
  EmailAuthService,
  hashPassword,
  hashSessionToken,
  verifyPassword,
  type EmailAuthRepository,
  type EmailCredential,
} from "./_core/emailAuth";
import { createAuthRouter } from "./authRouter";

class MemoryEmailAuthRepository implements EmailAuthRepository {
  readonly credentials = new Map<string, EmailCredential>();
  readonly sessions = new Map<string, { user: User; expiresAt: Date }>();
  private nextId = 1;

  async findCredentialByEmail(email: string) {
    return this.credentials.get(email) ?? null;
  }

  async createAccount(input: { name: string; email: string; passwordHash: string; sessionHash: string; expiresAt: Date }): Promise<User> {
    if (this.credentials.has(input.email)) {
      throw Object.assign(new Error("duplicate"), { code: "ER_DUP_ENTRY" });
    }
    const now = new Date();
    const user: User = {
      id: this.nextId++,
      openId: `email:test-${this.nextId}`,
      name: input.name,
      email: input.email,
      loginMethod: "email",
      role: "user",
      createdAt: now,
      updatedAt: now,
      lastSignedIn: now,
    };
    this.credentials.set(input.email, { user, passwordHash: input.passwordHash });
    this.sessions.set(input.sessionHash, { user, expiresAt: input.expiresAt });
    return user;
  }

  async createSession(userId: number, sessionHash: string, expiresAt: Date): Promise<void> {
    const credential = [...this.credentials.values()].find(value => value.user.id === userId);
    if (!credential) throw new Error("missing user");
    this.sessions.set(sessionHash, { user: credential.user, expiresAt });
  }

  async findSession(sessionHash: string) {
    return this.sessions.get(sessionHash) ?? null;
  }

  async revokeSession(sessionHash: string): Promise<void> {
    this.sessions.delete(sessionHash);
  }
}

function cookieRequest(cookie?: string, authorization?: string): Request {
  return { headers: { ...(cookie ? { cookie } : {}), ...(authorization ? { authorization } : {}) } } as unknown as Request;
}

describe("email authentication", () => {
  it("uses salted scrypt hashes and verifies passwords without trimming them", async () => {
    const password = "  intentionally spaced password  ";
    const first = await hashPassword(password);
    const second = await hashPassword(password);
    expect(first).not.toBe(second);
    expect(first.split("$")[0]).toBe("scrypt");
    await expect(verifyPassword(password, first)).resolves.toBe(true);
    await expect(verifyPassword(password.trim(), first)).resolves.toBe(false);
    await expect(verifyPassword("a different password", first)).resolves.toBe(false);
  });

  it("normalizes signup fields while keeping credentials out of the returned User", async () => {
    const repository = new MemoryEmailAuthRepository();
    const service = new EmailAuthService(repository);
    const result = await service.register({ name: "  Ada Example  ", email: " Ada@EXAMPLE.COM ", password: "  password with spaces  " }, "127.0.0.1");
    expect(result.user).toMatchObject({ name: "Ada Example", email: "ada@example.com", loginMethod: "email", role: "user" });
    expect(result.user).not.toHaveProperty("passwordHash");
    expect(result.user).not.toHaveProperty("password");
    const credential = repository.credentials.get("ada@example.com");
    expect(credential).toBeDefined();
    expect(await verifyPassword("  password with spaces  ", credential!.passwordHash)).toBe(true);
    const tokenHash = hashSessionToken(result.token);
    expect(repository.sessions.has(tokenHash)).toBe(true);
    expect(repository.sessions.has(result.token)).toBe(false);
    expect(tokenHash).not.toBe(result.token);
  });

  it("returns only the public User while issuing the opaque token in a secure cookie", async () => {
    const repository = new MemoryEmailAuthRepository();
    const service = new EmailAuthService(repository);
    const cookies: Array<{ name: string; value: string; options: Record<string, unknown> }> = [];
    const ctx = {
      req: { ip: "127.0.0.1", headers: {} },
      res: { cookie: (name: string, value: string, options: Record<string, unknown>) => cookies.push({ name, value, options }) },
      user: null,
    } as unknown as TrpcContext;
    const caller = createAuthRouter(service).createCaller(ctx);
    const result = await caller.register({
      name: "Ada",
      email: "ADA@example.com",
      password: "correct horse battery",
    });
    expect(result).toEqual({ user: expect.objectContaining({ email: "ada@example.com", loginMethod: "email" }) });
    expect(JSON.stringify(result)).not.toContain("password");
    expect(JSON.stringify(result)).not.toContain("session");
    expect(JSON.stringify(result)).not.toContain(cookies[0]?.value);
    expect(cookies).toHaveLength(1);
    expect(cookies[0]?.name).toBe(EMAIL_SESSION_COOKIE);
    expect(cookies[0]?.options).toEqual(getEmailSessionCookieOptions());
    expect(cookies[0]?.options).toMatchObject({ httpOnly: true, secure: true, sameSite: "none", path: "/" });

    const loginResult = await caller.login({ email: "ada@example.com", password: "correct horse battery" });
    expect(loginResult).toEqual({ user: result.user });
    expect(JSON.stringify(loginResult)).not.toContain(cookies[1]?.value);
    expect(cookies).toHaveLength(2);
    expect(cookies[1]?.name).toBe(EMAIL_SESSION_COOKIE);
    expect(cookies[1]?.options).toEqual(getEmailSessionCookieOptions());
  });

  it("returns the same login failure for an unknown address and a wrong password", async () => {
    const repository = new MemoryEmailAuthRepository();
    const service = new EmailAuthService(repository);
    await service.register({ name: "Ada", email: "ada@example.com", password: "correct horse battery" }, "signup-ip");
    const first = await service.login({ email: "ada@example.com", password: "incorrect horse battery" }, "login-ip-1").catch(error => error);
    const second = await service.login({ email: "absent@example.com", password: "incorrect horse battery" }, "login-ip-2").catch(error => error);
    expect(first).toBeInstanceOf(EmailAuthFailure);
    expect(second).toBeInstanceOf(EmailAuthFailure);
    expect((first as EmailAuthFailure).reason).toBe("invalid_credentials");
    expect((second as EmailAuthFailure).reason).toBe("invalid_credentials");
  });

  it("handles duplicate signup safely and applies bounded attempt limits", async () => {
    const repository = new MemoryEmailAuthRepository();
    let now = 1000;
    const service = new EmailAuthService(repository, () => now);
    await service.register({ name: "Ada", email: "ada@example.com", password: "correct horse battery" }, "signup-ip");
    await expect(service.register({ name: "Other", email: " ADA@example.com ", password: "another safe password" }, "signup-ip-2"))
      .rejects.toMatchObject({ reason: "duplicate_email" });

    for (let attempt = 0; attempt < 8; attempt += 1) {
      try { await service.login({ email: "missing@example.com", password: "incorrect horse battery" }, "limited-ip"); } catch { /* expected */ }
    }
    await expect(service.login({ email: "missing@example.com", password: "incorrect horse battery" }, "limited-ip"))
      .rejects.toMatchObject({ reason: "rate_limited" });
    now += 15 * 60 * 1000;
    await expect(service.login({ email: "missing@example.com", password: "incorrect horse battery" }, "limited-ip"))
      .rejects.toMatchObject({ reason: "invalid_credentials" });
  });

  it("resolves only a valid, unexpired cookie session and revokes it on logout", async () => {
    const repository = new MemoryEmailAuthRepository();
    let now = Date.now();
    const service = new EmailAuthService(repository, () => now);
    const { user, token } = await service.register({ name: "Ada", email: "ada@example.com", password: "correct horse battery" }, "signup-ip");
    expect(await service.authenticateRequest(cookieRequest())).toBeNull();
    expect(await service.authenticateRequest(cookieRequest(undefined, `Bearer ${token}`))).toBeNull();
    expect(await service.authenticateRequest(cookieRequest(`careertwin_session=not-a-valid-token`))).toBeNull();
    expect(await service.authenticateRequest(cookieRequest(`careertwin_session=${"A".repeat(43)}`))).toBeNull();
    expect(await service.authenticateRequest(cookieRequest(`careertwin_session=${token}`))).toEqual(user);

    await service.logout(cookieRequest(`careertwin_session=${token}`));
    expect(repository.sessions.has(hashSessionToken(token))).toBe(false);
    expect(await service.authenticateRequest(cookieRequest(`careertwin_session=${token}`))).toBeNull();

    const second = await service.login({ email: "ada@example.com", password: "correct horse battery" }, "login-ip");
    const session = repository.sessions.get(hashSessionToken(second.token))!;
    session.expiresAt = new Date(now - 1);
    expect(await service.authenticateRequest(cookieRequest(`careertwin_session=${second.token}`))).toBeNull();
    expect(repository.sessions.has(hashSessionToken(second.token))).toBe(false);
    now += 1;
  });
});
