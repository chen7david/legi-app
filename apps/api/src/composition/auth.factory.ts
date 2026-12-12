import { drizzle } from "drizzle-orm/d1";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { authSchema } from "@legi/db";
import { D1ControlPlaneRepository } from "../adapters/cloudflare/d1/control-plane.repository";

export type AuthEnvironment = {
  DB: D1Database;
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
};

export function createAuth(environment: AuthEnvironment) {
  const controlPlane = new D1ControlPlaneRepository(environment.DB);
  const database = drizzle(environment.DB, { schema: authSchema });
  const googleProvider = environment.GOOGLE_CLIENT_ID && environment.GOOGLE_CLIENT_SECRET
    ? {
        google: {
          clientId: environment.GOOGLE_CLIENT_ID,
          clientSecret: environment.GOOGLE_CLIENT_SECRET,
        },
      }
    : {};

  return betterAuth({
    database: drizzleAdapter(database, {
      provider: "sqlite",
      schema: authSchema,
    }),
    secret: environment.BETTER_AUTH_SECRET,
    baseURL: environment.BETTER_AUTH_URL,
    trustedOrigins: [new URL(environment.BETTER_AUTH_URL).origin],
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
    },
    socialProviders: googleProvider,
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            await controlPlane.provisionPersonalLedger(user.id, user.name);
          },
        },
      },
    },
    advanced: {
      ipAddress: {
        ipAddressHeaders: ["cf-connecting-ip"],
      },
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
        secure: environment.BETTER_AUTH_URL.startsWith("https://"),
      },
    },
  });
}
