import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getSocket } from "../lib/socket";
import { useRealtimeStore } from "../store/realtime";

const THROTTLE_MS = 800; // earn fırtınasında (sim 50/sn) refetch'i en fazla ~1.25/sn'e indir

// App'te bir kez çağrılır: socket'i bağlar, leaderboard:update / week:distributed
// olaylarını dinler ve ilgili React Query cache'lerini throttle'lı tazeler. Bağlantı
// durumunu store'a yazar → sorgu hook'ları polling fallback'i buna göre açıp kapatır.
export function useRealtimeSync(): void {
  const queryClient = useQueryClient();
  const setConnected = useRealtimeStore((s) => s.setConnected);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const socket = getSocket();

    const invalidateBoard = () => {
      void queryClient.invalidateQueries({ queryKey: ["top100"] });
      void queryClient.invalidateQueries({ queryKey: ["me"] });
      void queryClient.invalidateQueries({ queryKey: ["pool"] });
    };

    // Yüksek frekanslı leaderboard:update'leri pencerede topla, en fazla 800ms'de bir uygula.
    const onUpdate = () => {
      if (timerRef.current) return;
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        invalidateBoard();
      }, THROTTLE_MS);
    };

    const onDistributed = () => {
      invalidateBoard();
      void queryClient.invalidateQueries({ queryKey: ["lastRewards"] });
    };

    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("leaderboard:update", onUpdate);
    socket.on("week:distributed", onDistributed);
    if (socket.connected) setConnected(true);

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("leaderboard:update", onUpdate);
      socket.off("week:distributed", onDistributed);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [queryClient, setConnected]);
}
