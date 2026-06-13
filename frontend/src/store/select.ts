import { create } from "zustand";

// Oyuncu seçimi birleşik onay kuyruğu: satır/kısayol/rastgele/ID — hepsi önce buraya bir
// "bekleyen seçim" yazar, SelectConfirm modalı onaylanınca play-as tetiklenir. Kazara yanlış
// oyuncuya bürünmeyi önler (tek, tutarlı onay noktası).
export interface PendingSelect {
  label: string; // modalda gösterilecek ad/etiket
  playerId?: string; // tanımsız = rastgele oyuncu
}

interface SelectState {
  pending: PendingSelect | null;
  request: (p: PendingSelect) => void;
  clear: () => void;
}

export const useSelectStore = create<SelectState>((set) => ({
  pending: null,
  request: (pending) => set({ pending }),
  clear: () => set({ pending: null }),
}));
