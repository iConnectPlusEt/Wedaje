// One shared unread count for the whole page: the tab-bar badge, the top-bar badge and the pop-up all read it,
// and only one timer asks the server. Pure state, no React, so it is easy to test.
type Latest = { id: string; from: string; at: string } | null;
type State = { count: number; bookingCount: number; latest: Latest; ready: boolean };

/** Before the first answer from the server, components keep showing the count the page was rendered with. */
export const NOT_READY: State = { count: 0, bookingCount: 0, latest: null, ready: false };
let state: State = NOT_READY;
const listeners = new Set<() => void>();

export const unreadStore = {
  get: (): State => state,
  set(next: { count: number; bookingCount?: number; latest: Latest }) {
    const bookingCount = next.bookingCount ?? state.bookingCount;
    if (state.ready && next.count === state.count && bookingCount === state.bookingCount && next.latest?.at === state.latest?.at) return;
    state = { ...next, bookingCount, ready: true };
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

/** Should a pop-up be shown? Only for a message newer than any seen before, and not while reading that chat. */
export function shouldPopUp(prevAt: string | null, latest: Latest, path: string): boolean {
  if (!latest) return false;
  if (prevAt && latest.at <= prevAt) return false;
  return path !== `/messages/${latest.id}`;
}
