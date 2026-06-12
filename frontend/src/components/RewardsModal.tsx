import { useLastRewards } from "../hooks/useLeaderboard";
import { avatarColor, countryFlag, formatKurus, initials } from "../lib/format";

interface RewardsModalProps {
  open: boolean;
  onClose: () => void;
}

const MEDAL: Record<number, string> = { 1: "🥇", 2: "🥈", 3: "🥉" };

// Geçen haftanın kazananları — en son tamamlanmış dağıtımdan (backend last-rewards).
export function RewardsModal({ open, onClose }: RewardsModalProps) {
  const { data, isLoading } = useLastRewards(open);
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center"
      onClick={onClose}
    >
      <div
        className="flex max-h-[80vh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-slate-900 ring-1 ring-slate-700"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-100">Geçen haftanın kazananları</h2>
            {data && (
              <p className="text-xs text-slate-500">
                {data.week} · havuz {formatKurus(data.poolKurus)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-slate-400 hover:bg-slate-800"
          >
            ✕
          </button>
        </div>

        <div className="overflow-y-auto px-3 py-3">
          {isLoading ? (
            <p className="px-2 py-8 text-center text-slate-500">Yükleniyor…</p>
          ) : !data || data.winners.length === 0 ? (
            <p className="px-2 py-8 text-center text-slate-500">
              Henüz tamamlanmış bir hafta yok. Bir hafta bitince kazananlar burada görünür.
            </p>
          ) : (
            <ul className="space-y-1">
              {data.winners.map((w) => (
                <li key={w.playerId} className="flex items-center gap-3 rounded-xl px-2 py-2">
                  <span className="w-7 shrink-0 text-center text-sm font-bold tabular-nums text-slate-400">
                    {MEDAL[w.rank] ?? w.rank}
                  </span>
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
                    style={{ backgroundColor: avatarColor(w.playerId) }}
                    aria-hidden
                  >
                    {initials(w.username)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-200">
                    {w.username} <span className="text-slate-500">{countryFlag(w.country)}</span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-emerald-300">
                    {formatKurus(w.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
