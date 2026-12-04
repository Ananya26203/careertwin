import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { EMAIL_SESSION_COOKIE, EmailAuthFailure, EmailAuthService, emailAuthService, getEmailSessionCookieOptions, setEmailSessionCookie } from "./_core/emailAuth";
import { publicProcedure, router } from "./_core/trpc";

const emailSchema = z.string().trim().min(1).max(254).email().transform(value => value.toLowerCase());
const registerInput = z.object({
  name: z.string().trim().min(1).max(120),
  email: emailSchema,
  // Do not trim passwords: leading and trailing characters are significant.
  password: z.string().min(10).max(128),
});
const loginInput = z.object({
  email: emailSchema,
  password: z.string().min(10).max(128),
});

function mapAuthFailure(error: unknown): never {
  if (!(error instanceof EmailAuthFailure)) throw error;
  if (error.reason === "invalid_credentials") {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid email or password." });
  }
  if (error.reason === "duplicate_email") {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Unable to create account with those details." });
  }
  throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Too many attempts. Try again later." });
}

export function createAuthRouter(service: EmailAuthService = emailAuthService) {
  return router({
    register: publicProcedure.input(registerInput).mutation(async ({ ctx, input }) => {
      try {
        const result = await service.register(input, ctx.req.ip ?? "unknown");
        setEmailSessionCookie(ctx.res, result.token);
        return { user: result.user };
      } catch (error) {
        return mapAuthFailure(error);
      }
    }),
    login: publicProcedure.input(loginInput).mutation(async ({ ctx, input }) => {
      try {
        const result = await service.login(input, ctx.req.ip ?? "unknown");
        setEmailSessionCookie(ctx.res, result.token);
        return { user: result.user };
      } catch (error) {
        return mapAuthFailure(error);
      }
    }),
    me: publicProcedure.query(({ ctx }) => ctx.user),
    logout: publicProcedure.mutation(async ({ ctx }) => {
      await service.logout(ctx.req);
      const { maxAge: _maxAge, ...clearOptions } = getEmailSessionCookieOptions();
      ctx.res.clearCookie(EMAIL_SESSION_COOKIE, { ...clearOptions, maxAge: 0 });
      return { success: true } as const;
    }),
  });
}

export const authRouter = createAuthRouter();
