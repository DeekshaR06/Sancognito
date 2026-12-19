import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getIdToken } from "../auth/cognito";
import { ApiError, createApiClient } from "./client";

export const api = createApiClient(import.meta.env.VITE_API_URL ?? "", getIdToken);
export { ApiError };

/** Turns "not found" into null, for things that may simply not exist yet. */
const orNull = <T,>(p: Promise<T>) =>
  p.catch((err: unknown) => {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  });

// Everything about one event lives under ["event", id], so one refresh updates the whole screen.
export const useEvents = () => useQuery({ queryKey: ["events"], queryFn: async () => (await api.listEvents()).events });
export const useEvent = (id: string) => useQuery({ queryKey: ["event", id, "info"], queryFn: () => api.getEvent(id) });
/** null means you organize this event but do not take part in it. */
export const useProfile = (id: string) => useQuery({ queryKey: ["event", id, "profile"], queryFn: () => orNull(api.getProfile(id)) });
/** live: check again every 15 seconds while the page is open, so new lights come on by themselves. */
export const useMembers = (id: string, live = false) =>
  useQuery({ queryKey: ["event", id, "members"], queryFn: async () => (await api.listMembers(id)).members, refetchInterval: live ? 15_000 : false });
export const useInvitations = (id: string, enabled = true) =>
  useQuery({ queryKey: ["event", id, "invitations"], queryFn: async () => (await api.listInvitations(id)).invitations, enabled });
export const useSummary = (id: string, enabled = true) =>
  useQuery({ queryKey: ["event", id, "summary"], queryFn: () => api.organizerSummary(id), enabled });
export const useAssignment = (id: string, enabled = true) =>
  useQuery({ queryKey: ["event", id, "assignment"], queryFn: () => orNull(api.myAssignment(id)), enabled });
export const useNotifications = (id: string, enabled = true) =>
  useQuery({ queryKey: ["event", id, "notifications"], queryFn: async () => (await api.notifications(id)).notifications, enabled });
export const useSantaView = (id: string, enabled = true) =>
  useQuery({ queryKey: ["event", id, "santa-view"], queryFn: () => api.santaView(id), enabled });
export const useMyReveal = (id: string, enabled = true) =>
  useQuery({ queryKey: ["event", id, "my-reveal"], queryFn: () => orNull(api.myReveal(id)), enabled });

export function useRefresh(id?: string) {
  const qc = useQueryClient();
  return () => Promise.all([
    qc.invalidateQueries({ queryKey: ["events"] }),
    id ? qc.invalidateQueries({ queryKey: ["event", id] }) : undefined,
  ]);
}

/** After deleting: drop everything we remember about the event, so nothing asks for it again. */
export function useForget(id: string) {
  const qc = useQueryClient();
  return () => {
    qc.removeQueries({ queryKey: ["event", id] });
    return qc.invalidateQueries({ queryKey: ["events"] });
  };
}
