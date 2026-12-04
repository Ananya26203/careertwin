import { createHash, randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import { parse as parseCookie } from "cookie";
import { eq } from "drizzle-orm";
import { emailCredentials, emailSessions, users, type User } from "../../drizzle/schema";
import { getDb } from "../db";

export const EMAIL_SESSION_COOKIE = "careertwin_session";
export const EMAIL_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const SCRYPT_N = 16_384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_MAXMEM = 64 * 1024 * 1024;
const PASSWORD_HASH_VERSION = "scrypt";
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export type EmailCredential = { user: User; passwordHash: string };

export interface EmailAuthRepository {
  findCredentialByEmail(email: string): Promise<EmailCredential | null>;
  createAccount(input: {
    name: string;
    email: string;
    passwordHash: string;
    sessionHash: string;
    expiresAt: Date;
  }): Promise<User>;
  createSession(userId: number, sessionHash: string, expiresAt: Date): Promise<void>;
  findSession(sessionHash: string): Promise<{ user: User; expiresAt: Date } | null>;
  revokeSession(sessionHash: string): Promise<void>;
}

function databaseUnavailable(): Error {
  return new Error("Database is not available");
}

async function requiredDb() {
  const db = await getDb();
  if (!db) throw databaseUnavailable();
  return db;
}

const databaseRepository: EmailAuthRepository = {
  async findCredentialByEmail(email) {
    const db = await requiredDb();
    const rows = await db.select({ user: users, passwordHash: emailCredentials.passwordHash })
      .from(emailCredentials)
      .innerJoin(users, eq(emailCredentials.userId, users.id))
      .where(eq(emailCredentials.email, email))
      .limit(1);
    return rows[0] ?? null;
  },

  async createAccount(input) {
    const db = await requiredDb();
    return db.transaction(async tx => {
      const inserted = await tx.insert(users).values({
        openId: `email:${randomUUID()}`,
        name: input.name,
        email: input.email,
        loginMethod: "email",
        role: "user",
        lastSignedIn: new Date(),
      }).$returningId();
      const userId = inserted[0]?.id;
      if (!userId) throw new Error("Failed to create user");
      await tx.insert(emailCredentials).values({
        userId,
        email: input.email,
        passwordHash: input.passwordHash,
      });
      await tx.insert(emailSessions).values({
        sessionHash: input.sessionHash,
        userId,
        expiresAt: input.expiresAt,
      });
      const rows = await tx.select().from(users).where(eq(users.id, userId)).limit(1);
      if (!rows[0]) throw new Error("Failed to load created user");
      return rows[0];
    });
  },

  async createSession(userId, sessionHash, expiresAt) {
    const db = await requiredDb();
    await db.insert(emailSessions).values({ sessionHash, userId, expiresAt });
  },

  async findSession(sessionHash) {
    const db = await requiredDb();
    const rows = await db.select({ user: users, expiresAt: emailSessions.expiresAt })
      .from(emailSessions)
      .innerJoin(users, eq(emailSessions.userId, users.id))
      .where(eq(emailSessions.sessionHash, sessionHash))
      .limit(1);
    return rows[0] ?? null;
  },

  async revokeSession(sessionHash) {
    const db = await requiredDb();
    await db.delete(emailSessions).where(eq(emailSessions.sessionHash, sessionHash));
  },
};

function scrypt(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, SCRYPT_KEY_LENGTH, {
      N: SCRYPT_N,
      r: SCRYPT_R,
      p: SCRYPT_P,
      maxmem: SCRYPT_MAXMEM,
    }, (error, derivedKey) => error ? reject(error) : resolve(derivedKey as Buffer));
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derivedKey = await scrypt(password, salt);
  return [PASSWORD_HASH_VERSION, SCRYPT_N, SCRYPT_R, SCRYPT_P, salt.toString("base64url"), derivedKey.toString("base64url")].join("$");
}

const dummyPasswordHashPromise = hashPassword(randomBytes(32).toString("hex"));

export async function verifyPassword(password: string, encodedHash: string): Promise<boolean> {
  const parts = encodedHash.split("$");
  if (parts.length !== 6 || parts[0] !== PASSWORD_HASH_VERSION || Number(parts[1]) !== SCRYPT_N || Number(parts[2]) !== SCRYPT_R || Number(parts[3]) !== SCRYPT_P) {
    // Corrupt/unsupported records still take a scrypt path rather than becoming a fast oracle.
    return verifyPassword(password, await dummyPasswordHashPromise);
  }
  const salt = Buffer.from(parts[4]!, "base64url");
  const expected = Buffer.from(parts[5]!, "base64url");
  if (salt.length !== 16 || expected.length !== SCRYPT_KEY_LENGTH) {
    return verifyPassword(password, await dummyPasswordHashPromise);
  }
  const actual = await scrypt(password, salt);
  return timingSafeEqual(actual, expected);
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function readSessionToken(req: Request): string | null {
  const rawCookie = req.headers.cookie;
  if (!rawCookie) return null;
  try {
    const token = parseCookie(rawCookie)[EMAIL_SESSION_COOKIE];
    return token && TOKEN_PATTERN.test(token) ? token : null;
  } catch {
    return null;
  }
}

export class EmailAuthFailure extends Error {
  constructor(readonly reason: "invalid_credentials" | "duplicate_email" | "rate_limited") {
    super(reason);
    this.name = "EmailAuthFailure";
  }
}

type RateLimitBucket = { startedAt: number; count: number };
const RATE_WINDOW_MS = 15 * 60 * 1000;

function isDuplicateKey(error: unknown): boolean {
  const candidate = error as { code?: unknown; errno?: unknown } | null;
  return candidate?.code === "ER_DUP_ENTRY" || candidate?.errno === 1062;
}

export class EmailAuthService {
  private readonly buckets = new Map<string, RateLimitBucket>();

  constructor(private readonly repository: EmailAuthRepository = databaseRepository, private readonly now: () => number = Date.now) {}

  private checkRateLimit(action: "register" | "login", clientIp: string, email: string): void {
    const now = this.now();
    for (const [key, bucket] of this.buckets) {
      if (now - bucket.startedAt >= RATE_WINDOW_MS) this.buckets.delete(key);
    }
    if (this.buckets.size > 10_000) {
      for (const key of this.buckets.keys()) {
        this.buckets.delete(key);
        if (this.buckets.size <= 8_000) break;
      }
    }

    const limits: Array<[string, number]> = [
      [`${action}:ip:${clientIp || "unknown"}`, action === "login" ? 30 : 20],
      [`${action}:email:${email}`, action === "login" ? 8 : 6],
    ];
    let overLimit = false;
    for (const [key, limit] of limits) {
      const bucket = this.buckets.get(key);
      if (!bucket) this.buckets.set(key, { startedAt: now, count: 1 });
      else {
        bucket.count += 1;
        if (bucket.count > limit) overLimit = true;
      }
    }
    if (overLimit) throw new EmailAuthFailure("rate_limited");
  }

  private async issueSession(userId: number): Promise<{ token: string; sessionHash: string; expiresAt: Date }> {
    const token = randomBytes(32).toString("base64url");
    const sessionHash = hashSessionToken(token);
    const expiresAt = new Date(this.now() + EMAIL_SESSION_TTL_MS);
    await this.repository.createSession(userId, sessionHash, expiresAt);
    return { token, sessionHash, expiresAt };
  }

  async register(input: { name: string; email: string; password: string }, clientIp = "unknown"): Promise<{ user: User; token: string }> {
    const email = normalizeEmail(input.email);
    this.checkRateLimit("register", clientIp, email);
    const passwordHash = await hashPassword(input.password);
    const token = randomBytes(32).toString("base64url");
    const sessionHash = hashSessionToken(token);
    const expiresAt = new Date(this.now() + EMAIL_SESSION_TTL_MS);
    try {
      const user = await this.repository.createAccount({ name: input.name.trim(), email, passwordHash, sessionHash, expiresAt });
      return { user, token };
    } catch (error) {
      if (isDuplicateKey(error)) throw new EmailAuthFailure("duplicate_email");
      throw error;
    }
  }

  async login(input: { email: string; password: string }, clientIp = "unknown"): Promise<{ user: User; token: string }> {
    const email = normalizeEmail(input.email);
    this.checkRateLimit("login", clientIp, email);
    const credential = await this.repository.findCredentialByEmail(email);
    const hash = credential?.passwordHash ?? await dummyPasswordHashPromise;
    const validPassword = await verifyPassword(input.password, hash);
    if (!credential || !validPassword) throw new EmailAuthFailure("invalid_credentials");
    const session = await this.issueSession(credential.user.id);
    return { user: credential.user, token: session.token };
  }

  async authenticateRequest(req: Request): Promise<User | null> {
    const token = readSessionToken(req);
    if (!token) return null;
    const session = await this.repository.findSession(hashSessionToken(token));
    if (!session) return null;
    if (session.expiresAt.getTime() <= this.now()) {
      await this.repository.revokeSession(hashSessionToken(token));
      return null;
    }
    return session.user;
  }

  async logout(req: Request): Promise<void> {
    const token = readSessionToken(req);
    if (token) await this.repository.revokeSession(hashSessionToken(token));
  }
}

export const emailAuthService = new EmailAuthService();

export function getEmailSessionCookieOptions(): {
  httpOnly: true;
  secure: true;
  sameSite: "none";
  path: "/";
  maxAge: number;
} {
  return { httpOnly: true, secure: true, sameSite: "none", path: "/", maxAge: EMAIL_SESSION_TTL_MS };
}

export function setEmailSessionCookie(res: Response, token: string): void {
  res.cookie(EMAIL_SESSION_COOKIE, token, getEmailSessionCookieOptions());
}
