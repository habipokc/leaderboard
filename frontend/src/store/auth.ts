import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Player } from "../lib/types";

interface AuthState {
  token: string | null;
  player: Player | null;
  setAuth: (token: string, player: Player) => void;
  clear: () => void;
}

// Token + aktif oyuncu localStorage'da kalıcı (sayfa yenilense de oturum sürer).
// JWT 15dk; süresi geçerse korumalı istekler 401 döner, kullanıcı yeniden play-as yapar.
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      player: null,
      setAuth: (token, player) => set({ token, player }),
      clear: () => set({ token: null, player: null }),
    }),
    { name: "lb-auth" },
  ),
);
