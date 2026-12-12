import type { MiddlewareHandler } from "hono";
import { createAuth, type AuthEnvironment } from "../composition/auth.factory";
import { D1ControlPlaneRepository, type MembershipRole } from "../adapters/cloudflare/d1/control-plane.repository";

export type WorkerEnvironment = AuthEnvironment & {
  LEDGER: DurableObjectNamespace;
  ATTACHMENTS: R2Bucket;
  ASSETS: { fetch(request: Request): Promise<Response> };
};

export type WorkerVariables = {
  userId: string;
  role: MembershipRole;
  user: { id: string; name: string; email: string };
};

export type WorkerContext = {
  Bindings: WorkerEnvironment;
  Variables: WorkerVariables;
};

export const requireSession: MiddlewareHandler<WorkerContext> = async (context, next) => {
  const session = await createAuth(context.env).api.getSession({
    headers: context.req.raw.headers,
  });
  if (!session) {
    return context.json({ error: { code: "UNAUTHENTICATED", message: "Sign in to continue" } }, 401);
  }
  context.set("userId", session.user.id);
  context.set("user", {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
  });
  await next();
};

export const requireLedgerMembership: MiddlewareHandler<WorkerContext> = async (context, next) => {
  const session = await createAuth(context.env).api.getSession({
    headers: context.req.raw.headers,
  });
  if (!session) {
    return context.json({ error: { code: "UNAUTHENTICATED", message: "Sign in to continue" } }, 401);
  }
  const ledgerId = context.req.param("ledgerId");
  if (!ledgerId) {
    return context.json({ error: { code: "NOT_FOUND", message: "Ledger not found" } }, 404);
  }
  const repository = new D1ControlPlaneRepository(context.env.DB);
  const role = await repository.roleForLedger(session.user.id, ledgerId);
  if (!role) {
    return context.json({ error: { code: "NOT_FOUND", message: "Ledger not found" } }, 404);
  }
  if (context.req.method !== "GET" && role === "viewer") {
    return context.json({ error: { code: "FORBIDDEN", message: "You do not have permission to change this ledger" } }, 403);
  }
  context.set("userId", session.user.id);
  context.set("role", role);
  context.set("user", {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
  });
  await next();
};
