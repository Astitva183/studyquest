import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./client";
import type { CardsResponse, Player, Profile, Providers, QuestMap, Today } from "./types";

const retryUnlessClientError = (n: number, e: unknown) => !(e instanceof ApiError && e.status < 500) && n < 2;

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      try {
        return (await api.get<{ player: Player }>("/auth/me")).player;
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: 10_000,
  });
}

export function useMap(enabled = true) {
  return useQuery({ queryKey: ["map"], queryFn: () => api.get<QuestMap>("/map"), enabled, retry: retryUnlessClientError });
}
export function useToday(enabled = true) {
  return useQuery({ queryKey: ["today"], queryFn: () => api.get<Today>("/today"), enabled, retry: retryUnlessClientError });
}
export function useCards(topicId: number) {
  return useQuery({ queryKey: ["cards", topicId], queryFn: () => api.get<CardsResponse>(`/topics/${topicId}/cards`), retry: retryUnlessClientError });
}
export function useProfile() {
  return useQuery({ queryKey: ["profile"], queryFn: () => api.get<Profile>("/profile") });
}
export function useProviders() {
  return useQuery({ queryKey: ["providers"], queryFn: () => api.get<Providers>("/ai/providers") });
}

/** After anything that changes progress, refresh the player, map and today. */
export function useRefreshProgress() {
  const qc = useQueryClient();
  return () => Promise.all(["me", "map", "today", "profile"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post("/auth/logout"),
    onSuccess: () => { qc.clear(); qc.setQueryData(["me"], null); },
  });
}
