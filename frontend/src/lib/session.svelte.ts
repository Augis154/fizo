import type { ParticipantGender } from "shared";

/**
 * Who this browser is signed in as: either an organizer with an account, or a participant who came
 * in through a space's join link. Only one at a time, so every request has one unambiguous token.
 * A participant's tokens are all that identifies them — losing them means joining again.
 */

export type SessionParticipant = {
  id: string;
  spaceId: string;
  name: string;
  age: number | null;
  gender: ParticipantGender | null;
};

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: "organizer" | "admin";
};

export type Tokens = { accessToken: string; refreshToken: string };

export type Session = Tokens &
  ({ kind: "participant"; participant: SessionParticipant } | { kind: "organizer"; user: SessionUser });

export type SessionKind = Session["kind"];

const STORAGE_KEY = "fizo.session";

const load = (): Session | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
};

const store = $state<{ current: Session | null }>({ current: load() });

// Follow sign-ins, refreshes and logouts made in other tabs. Refresh tokens are single-use, so a
// tab holding on to an old one would be signed out by its next refresh.
window.addEventListener("storage", (event) => {
  if (event.key === STORAGE_KEY || event.key === null) store.current = load();
});

export const session = {
  get current() {
    return store.current;
  },

  get participant() {
    return store.current?.kind === "participant" ? store.current.participant : null;
  },

  get user() {
    return store.current?.kind === "organizer" ? store.current.user : null;
  },

  set(next: Session) {
    store.current = next;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  },

  /** Replaces just the tokens, keeping the identity, after a refresh. */
  setTokens(tokens: Tokens) {
    if (!store.current) return;
    session.set({ ...store.current, ...tokens });
  },

  /** Replaces the participant's details, keeping the tokens, after they edit them. */
  setParticipant(participant: SessionParticipant) {
    if (store.current?.kind !== "participant") return;
    session.set({ ...store.current, participant });
  },

  clear() {
    store.current = null;
    localStorage.removeItem(STORAGE_KEY);
  },
};
