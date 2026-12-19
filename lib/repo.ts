import type { TrackerState } from "./types";

const STORAGE_KEY = "meeting-action-tracker:v1";

/**
 * The only boundary through which the app reads or writes persisted state.
 * The deployed build uses localStorage so the product needs zero
 * provisioning. Swapping to Postgres/Neon means implementing this same
 * interface with API calls; no component changes.
 */
export interface TrackerRepository {
  load(): Promise<TrackerState | null>;
  save(state: TrackerState): Promise<void>;
  clear(): Promise<void>;
}

export const EMPTY_STATE: TrackerState = { meetings: [], tasks: [] };

function readLocal(): TrackerState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !Array.isArray((parsed as TrackerState).meetings) ||
      !Array.isArray((parsed as TrackerState).tasks)
    ) {
      return null;
    }
    const state = parsed as TrackerState;
    return { meetings: state.meetings, tasks: state.tasks };
  } catch {
    return null;
  }
}

export const localRepository: TrackerRepository = {
  async load() {
    return readLocal();
  },
  async save(state) {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage full or blocked (private mode). In-memory state still works.
    }
  },
  async clear() {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  },
};
