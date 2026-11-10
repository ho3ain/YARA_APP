/** Session-only, account-scoped UUIDs. No names, medical data or durable browsing history. */
import { create } from "zustand";
import { useAuthStore } from "@/src/app/state/authStore";
type RecentState = {
  owner: string | null;
  ids: string[];
  record: (owner: string, id: string) => void;
  clear: () => void;
};
export const useRecentDoctors = create<RecentState>((set) => ({
  owner: null,
  ids: [],
  record: (owner, id) => {
    if (
      !owner ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        id,
      )
    )
      return;
    set((state) => ({
      owner,
      ids: [
        id,
        ...(state.owner === owner ? state.ids : []).filter(
          (value) => value !== id,
        ),
      ].slice(0, 6),
    }));
  },
  clear: () => set({ owner: null, ids: [] }),
}));
useAuthStore.subscribe((state, previous) => {
  if (
    state.user?.user_id !== previous.user?.user_id ||
    (state.status !== previous.status && state.status === "unauthenticated")
  )
    useRecentDoctors.getState().clear();
});
