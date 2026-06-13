import { useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useMe, usePlayAs, useTop100 } from "../hooks/useLeaderboard";
import { useAuthStore } from "../store/auth";
import type { LeaderboardRow } from "../lib/types";
import { PlayerRow } from "./PlayerRow";

const ROW_HEIGHT = 60;
const DEFAULT_VISIBLE = 25;

function Skeleton() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 10 }).map((_, i) => (
        <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-800/50" />
      ))}
    </div>
  );
}

export function Leaderboard() {
  const playerId = useAuthStore((s) => s.player?.id);
  const top = useTop100();
  const me = useMe();
  const playAs = usePlayAs();
  const [expanded, setExpanded] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const meRef = useRef<HTMLDivElement>(null);

  const rows: LeaderboardRow[] = (top.data ?? []).map((r) => ({
    ...r,
    isMe: r.playerId === playerId,
  }));

  // Satıra tıklayınca o oyuncuya bürün — ULID'leri elle bulma derdi biter.
  const selectRow = (row: LeaderboardRow) => playAs.mutate(row.playerId);

  // Genişletilmiş görünümde 100 satırı sanal listele (DoD: büyük listede donmadan kayma).
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 8,
  });

  if (!playerId) {
    return (
      <p className="rounded-2xl bg-slate-800/40 px-5 py-10 text-center text-slate-400">
        Başlamak için bir oyuncu seç — "Rastgele oyuncu" yeter.
      </p>
    );
  }

  if (top.isError) {
    return (
      <p className="rounded-2xl bg-rose-500/10 px-5 py-8 text-center text-rose-300 ring-1 ring-rose-500/30">
        Liste yüklenemedi. Oturumun süresi geçmiş olabilir — tekrar oyuncu seç.
      </p>
    );
  }

  if (top.isLoading || !top.data) return <Skeleton />;

  const meInTop = me.data?.inTop100 ?? rows.some((r) => r.isMe);
  const meWindow = me.data?.window ?? [];
  const scrollToMe = () => meRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
          İlk 100 · canlı
        </h2>
        {!meInTop && me.data?.rank && (
          <button
            type="button"
            onClick={scrollToMe}
            className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-indigo-300 ring-1 ring-slate-700 hover:bg-slate-700"
          >
            Bana git · #{me.data.rank}
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <p className="rounded-2xl bg-slate-800/40 px-5 py-10 text-center text-slate-400">
          Henüz skor yok. Simülatörü aç ya da "Coin kazan" ile ilk puanı sen üret.
        </p>
      ) : expanded ? (
        <div ref={scrollRef} className="max-h-[60vh] overflow-y-auto">
          <div style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
            {virtualizer.getVirtualItems().map((vi) => (
              <div
                key={rows[vi.index].playerId}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  height: ROW_HEIGHT,
                  transform: `translateY(${vi.start}px)`,
                }}
              >
                <PlayerRow row={rows[vi.index]} onSelect={selectRow} />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-1">
          {rows.slice(0, DEFAULT_VISIBLE).map((row) => (
            <PlayerRow key={row.playerId} row={row} onSelect={selectRow} />
          ))}
        </div>
      )}

      {rows.length > DEFAULT_VISIBLE && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="w-full rounded-lg border border-slate-700 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
        >
          {expanded ? "▲ İlk 25'e dön" : `▼ Tümü (${rows.length})`}
        </button>
      )}

      {!meInTop && meWindow.length > 0 && (
        <div ref={meRef} className="space-y-1 pt-2">
          <div className="flex items-center gap-3 px-1 py-1">
            <span className="h-px flex-1 bg-slate-700" />
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
              senin bölgen
            </span>
            <span className="h-px flex-1 bg-slate-700" />
          </div>
          {meWindow.map((row) => (
            <PlayerRow key={row.playerId} row={row} onSelect={selectRow} />
          ))}
        </div>
      )}
    </div>
  );
}
