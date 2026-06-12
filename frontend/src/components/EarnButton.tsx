import { useEarn } from "../hooks/useLeaderboard";
import { useAuthStore } from "../store/auth";
import { formatScore } from "../lib/format";

// Aktif oyuncu için "+coin kazan" — jüri kendi etkisini listede anında görür (D4).
export function EarnButton() {
  const player = useAuthStore((s) => s.player);
  const earn = useEarn();
  if (!player) return null;

  const label = earn.isPending
    ? "…"
    : earn.isSuccess
      ? `+${formatScore(earn.data.amount)} kazandın 🎉`
      : "+ Coin kazan";

  return (
    <button
      type="button"
      onClick={() => earn.mutate()}
      disabled={earn.isPending}
      className="rounded-lg bg-emerald-500 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-400 disabled:opacity-50"
    >
      {label}
    </button>
  );
}
