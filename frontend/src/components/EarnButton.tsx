import { useState } from "react";
import { useEarn } from "../hooks/useLeaderboard";
import { useAuthStore } from "../store/auth";
import { formatScore } from "../lib/format";

interface Pop {
  id: number;
  amount: number;
}

// Clicker'ın kalbi: büyük yuvarlak "Coin kazan" butonu. Her başarılı kazançta
// yukarı süzülüp kaybolan bir "+N" baloncuğu çıkar (oyunsu his + anlık geri bildirim).
// Baloncuk kısa ömürlü olduğu için hafta devri sonrası kalıcı bayat etiket sorunu da kalmaz.
export function EarnButton() {
  const player = useAuthStore((s) => s.player);
  const earn = useEarn();
  const [pops, setPops] = useState<Pop[]>([]);

  if (!player) return null;

  const click = () => {
    earn.mutate(undefined, {
      onSuccess: (data) => {
        const id = Date.now() + Math.random();
        setPops((prev) => [...prev, { id, amount: data.amount }]);
        setTimeout(() => setPops((prev) => prev.filter((p) => p.id !== id)), 700);
      },
    });
  };

  return (
    <div className="relative flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={click}
        disabled={earn.isPending}
        className="flex h-40 w-40 flex-col items-center justify-center rounded-full bg-gradient-to-b from-amber-400 to-amber-600 text-amber-950 shadow-xl ring-4 ring-amber-300/40 transition-transform hover:scale-105 active:scale-95 disabled:opacity-60"
      >
        <span className="text-4xl">🪙</span>
        <span className="mt-1 text-sm font-bold uppercase tracking-wide">Coin kazan</span>
      </button>

      {/* Süzülen "+N" baloncukları — animasyon bitince React state'ten düşer */}
      <div className="pointer-events-none absolute inset-x-0 top-2 flex justify-center">
        {pops.map((p) => (
          <span
            key={p.id}
            className="animate-coin-pop absolute left-1/2 text-lg font-bold text-emerald-300"
          >
            +{formatScore(p.amount)} ✨
          </span>
        ))}
      </div>
    </div>
  );
}
