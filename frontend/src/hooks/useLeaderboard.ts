import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { earn, fetchLastRewards, fetchMe, fetchPool, fetchTop100, playAs } from "../lib/api";
import { useAuthStore } from "../store/auth";
import { useRealtimeStore } from "../store/realtime";

// Socket bağlıyken güncellemeler push ile gelir → polling kapalı. Kopuksa 5sn polling
// fallback devreye girer (plan D7/D8: önce polling, üstüne socket; socket düşerse polling).
const LIVE_REFETCH_MS = 5000;
function useLiveInterval(): number | false {
  return useRealtimeStore((s) => s.connected) ? false : LIVE_REFETCH_MS;
}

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
  const refetchInterval = useLiveInterval();
  return useQuery({
    queryKey: ["top100"],
    queryFn: () => fetchTop100(token!),
    enabled: !!token,
    refetchInterval,
  });
}

export function useMe() {
  const token = useAuthStore((s) => s.token);
  // Oyuncu kimliğini anahtara koy: play-as ile geçişte queryKey değişir → eski token
  // closure'ıyla yarışmadan, yeni token'la anında taze çeker ("senin bölgen" gecikmesi biter).
  const playerId = useAuthStore((s) => s.player?.id);
  const refetchInterval = useLiveInterval();
  return useQuery({
    queryKey: ["me", playerId],
    queryFn: () => fetchMe(token!),
    enabled: !!token,
    refetchInterval,
  });
}

export function usePool() {
  const token = useAuthStore((s) => s.token);
  const refetchInterval = useLiveInterval();
  return useQuery({
    queryKey: ["pool"],
    queryFn: () => fetchPool(token!),
    enabled: !!token,
    refetchInterval,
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
