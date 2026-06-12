import { create } from "zustand";

interface RealtimeState {
  connected: boolean;
  setConnected: (connected: boolean) => void;
}

// Socket bağlantı durumu. Sorgu hook'ları bunu okuyup polling'i açıp kapatır:
// socket bağlıyken polling kapalı (push yeterli), kopukken 5sn polling fallback.
export const useRealtimeStore = create<RealtimeState>((set) => ({
  connected: false,
  setConnected: (connected) => set({ connected }),
}));
