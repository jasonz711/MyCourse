import { useSyncExternalStore } from "react";
import { fetchMe, signOut as apiSignOut, type Me } from "@/lib/api";

export type SessionStatus = "loading" | "anonymous" | "authenticated";

export interface SessionState {
  status: SessionStatus;
  me: Me | null;
}

/**
 * Client-side mirror of the session (design doc §5). The API is the only
 * gate — this store only decides what the header offers. Any probe failure
 * (401, network, API down) settles to `anonymous`, never `loading` forever.
 */
let state: SessionState = { status: "loading", me: null };
let loadPromise: Promise<void> | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function setState(next: SessionState): void {
  state = next;
  emit();
}

export function getSessionState(): SessionState {
  return state;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Probe `/api/v1/me` at most once per page load; idempotent. */
export function loadSession(): Promise<void> {
  if (loadPromise) return loadPromise;
  loadPromise = fetchMe()
    .then((me) => setState({ status: "authenticated", me }))
    .catch(() => setState({ status: "anonymous", me: null }))
    .finally(() => {
      loadPromise = null;
    });
  return loadPromise;
}

/** Revoke the session cookie server-side, then mirror it locally. */
export async function signOutAndClear(): Promise<void> {
  await apiSignOut();
  setState({ status: "anonymous", me: null });
}

export function useSession(): SessionState {
  return useSyncExternalStore(subscribe, getSessionState, getSessionState);
}