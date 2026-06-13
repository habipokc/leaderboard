import { usePlayAs } from "../hooks/useLeaderboard";
import { useSelectStore } from "../store/select";

// Birleşik oyuncu-değiştirme onayı: herhangi bir seçim (satır/kısayol/rastgele/ID) anında değil,
// bu modaldan geçtikten sonra uygulanır.
export function SelectConfirm() {
  const pending = useSelectStore((s) => s.pending);
  const clear = useSelectStore((s) => s.clear);
  const playAs = usePlayAs();

  if (!pending) return null;

  const confirm = () => {
    playAs.mutate(pending.playerId, { onSettled: () => clear() });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-sm rounded-2xl bg-slate-900 p-6 shadow-xl ring-1 ring-slate-700">
        <h3 className="text-base font-semibold text-slate-100">Oyuncu değiştir</h3>
        <p className="mt-2 text-sm text-slate-400">
          <span className="font-medium text-slate-200">{pending.label}</span> oyuncusuna geçilsin
          mi? Oturumun bu oyuncuyla devam edecek.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={clear}
            disabled={playAs.isPending}
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-40"
          >
            Vazgeç
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={playAs.isPending}
            className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
          >
            {playAs.isPending ? "…" : "Geç"}
          </button>
        </div>
      </div>
    </div>
  );
}
