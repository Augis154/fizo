import { hc } from "hono/client";
import type { PickResponseByStatusCode } from "hono/client";
import { untrack } from "svelte";
import type { ApiType } from "backend";

import { session, type Session } from "./session.svelte";

const BACKEND_URL = import.meta.env.BACKEND_URL ?? "http://localhost:3000";

/** Access tokens last 15 minutes, so an expired one is the normal case, not an error. */
const REFRESH_PATH = "/auth/refresh";

const refreshTokens = async (refreshToken: string) => {
  const res = await fetch(`${BACKEND_URL}${REFRESH_PATH}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });
  if (!res.ok) return null;
  return (await res.json()) as { accessToken: string; refreshToken: string };
};

// Refresh tokens are single-use, so concurrent 401s must share one refresh instead of racing and
// invalidating each other's token.
let inFlightRefresh: Promise<boolean> | null = null;

const refreshOnce = () => {
  inFlightRefresh ??= (async () => {
    const current = session.current;
    if (!current) return false;
    const tokens = await refreshTokens(current.refreshToken);
    // A logout or a new sign-in, here or in another tab, may have happened while waiting. The
    // answer then belongs to a session that is gone and must not touch the new one.
    if (session.current?.refreshToken !== current.refreshToken) return false;
    if (!tokens) {
      session.clear();
      return false;
    }
    session.setTokens(tokens);
    return true;
  })().finally(() => {
    inFlightRefresh = null;
  });
  return inFlightRefresh;
};

// Pages start requests from inside `$derived`. Reading the session untracked keeps a token refresh
// from re-running those loaders, which would reload the page and wipe a half-filled form.
const currentSession = () => untrack(() => session.current);

const withAuth = (init: RequestInit | undefined): RequestInit => {
  const accessToken = currentSession()?.accessToken;
  const headers = new Headers(init?.headers);
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  return { ...init, headers };
};

/** Attaches the session's bearer token and retries once through a token refresh on 401. */
const authFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  // The auth endpoints take no bearer token, and a 401 from login means wrong credentials, not an
  // expired session.
  if (url.startsWith(`${BACKEND_URL}/auth/`)) {
    return fetch(input, init);
  }

  const res = await fetch(input, withAuth(init));
  if (res.status !== 401 || !currentSession()) {
    return res;
  }

  if (!(await refreshOnce())) {
    return res;
  }
  return fetch(input, withAuth(init));
};

/**
 * Error statuses are handled centrally by `unwrap`, so the client only exposes success response
 * types — otherwise every call site would have to narrow an `{ error: string }` member out first.
 */
type SuccessApi = PickResponseByStatusCode<ApiType, 200 | 201 | 204>;

// `authFetch` takes the DOM `fetch` signature; the cast bridges Bun's wider `typeof fetch`, which
// leaks in through the workspace's @types/bun.
export const api = hc<SuccessApi>(BACKEND_URL, { fetch: authFetch as typeof fetch });

type JsonResponse = { ok: boolean; status: number; json: () => Promise<unknown> };

/**
 * The body type of a response. Written as a distributive conditional so that a route answering
 * several statuses — the join route returns 200 when rejoining and 201 when joining fresh — yields
 * the union of their bodies rather than failing to infer.
 */
type JsonOf<R> = R extends { json: () => Promise<infer T> } ? T : never;

/** What to say when an error response carries no message of its own. */
const FALLBACK_MESSAGES: Record<number, string> = {
  400: "Check what you entered and try again",
  401: "Please log in again",
  403: "You do not have access to this",
  404: "Not found",
  409: "This clashes with something that already exists",
};

/** Unwraps a Hono client response, turning an error status into a thrown `Error`. */
export const unwrap = async <R extends JsonResponse>(res: R): Promise<JsonOf<R>> => {
  // `res.ok` narrows the status but not the body, which the signature already pins down.
  if (res.ok) return res.json() as Promise<JsonOf<R>>;

  let message = FALLBACK_MESSAGES[res.status] ?? "Something went wrong. Please try again";
  try {
    const body = (await res.json()) as unknown;
    if (body && typeof body === "object" && "error" in body && typeof body.error === "string") {
      message = body.error;
    }
  } catch {
    // Keep the fallback.
  }
  throw new Error(message);
};

/** Revokes a session's refresh token on the server. */
const revoke = async ({ refreshToken }: Session) => {
  try {
    await api.auth.logout.$post({ json: { refreshToken } });
  } catch {
    // Offline or server down: signing out locally still has to work.
  }
};

/** Signs in, revoking whatever session this replaces so it does not stay valid on the server. */
export const signIn = (next: Session) => {
  const previous = session.current;
  session.set(next);
  if (previous) void revoke(previous);
};

export const signOut = async () => {
  const previous = session.current;
  session.clear();
  if (previous) await revoke(previous);
};
