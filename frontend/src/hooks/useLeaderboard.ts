import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { earn, fetchLastRewards, fetchMe, fetchPool, fetchTop100, playAs } from "../lib/api";
import { useAuthStore } from "../store/auth";

const LIVE_REFETCH_MS = 5000; // plan 7: React Query 5sn polling — simülatör trafiği canlı görünür

export function usePlayAs() {
  const setAuth = useAuthStore((s) => s.setAuth);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (playerId?: string) => playAs(playerId),
    onSuccess: (data) => {
      setAuth(data.token, data.player);
      // Yeni kimlikle tüm leaderboard verisini tazele
      void queryClient.invalidateQueries();
    },
  });
}

export function useTop100() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["top100"],
    queryFn: () => fetchTop100(token!),
    enabled: !!token,
    refetchInterval: LIVE_REFETCH_MS,
  });
}

export function useMe() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["me"],
    queryFn: () => fetchMe(token!),
    enabled: !!token,
    refetchInterval: LIVE_REFETCH_MS,
  });
}

export function usePool() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["pool"],
    queryFn: () => fetchPool(token!),
    enabled: !!token,
    refetchInterval: LIVE_REFETCH_MS,
  });
}

export function useEarn() {
  const token = useAuthStore((s) => s.token);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => earn(token!),
    onSuccess: () => {
      // Kazanç sonrası liste + havuz + benim rütbem anında tazelenir (canlı etki)
      void queryClient.invalidateQueries({ queryKey: ["top100"] });
      void queryClient.invalidateQueries({ queryKey: ["me"] });
      void queryClient.invalidateQueries({ queryKey: ["pool"] });
    },
  });
}

export function useLastRewards(enabled: boolean) {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["lastRewards"],
    queryFn: () => fetchLastRewards(token!),
    enabled: enabled && !!token,
  });
}
