import { useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useMe, useTop100 } from "../hooks/useLeaderboard";
import { useAuthStore } from "../store/auth";
import { useSelectStore } from "../store/select";
import type { LeaderboardRow } from "../lib/types";
import { PlayerRow } from "./PlayerRow";

const ROW_HEIGHT = 46;
const TOP_VISIBLE = 10; // İlk 100 kutusunda aynı anda görünen satır sayısı (scroll ile devamı)

function Skeleton() {
  return (
    <div className="space-y-2 p-3">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="h-10 animate-pulse rounded-xl bg-slate-800/50" />
      ))}
    </div>
  );
}

// Sağ pano: üstte içten-kaydırmalı "İlk 100" kutusu (HER ZAMAN 10 satır görünür, scroll ile
// 11,12… devam) ve altında onun yarısı boyutunda sabit "senin bölgen" kutusu (biz dahil 5 satır).
export function Leaderboard() {
  const playerId = useAuthStore((s) => s.player?.id);
  const top = useTop100();
  const me = useMe();
  const request = useSelectStore((s) => s.request);
  const scrollRef = useRef<HTMLDivElement>(null);

  const rows: LeaderboardRow[] = (top.data ?? []).map((r) => ({
    ...r,
    isMe: r.playerId === playerId,
  }));

  const selectRow = (row: LeaderboardRow) =>
    request({ label: row.username, playerId: row.playerId });

  // 100 satırı sanal listele — kutu içinde donmadan kayar (DoD).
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

  // me-box: top100 dışındaysa backend window'u; içindeyse top100'den ±2 dilim
  // (her durumda biz dahil 5 satır, liste hiç kaymaz).
  const backendWindow = me.data?.window ?? [];
  const meRows: LeaderboardRow[] =
    backendWindow.length > 0
      ? backendWindow.map((r) => ({ ...r, isMe: r.playerId === playerId }))
      : (() => {
          const idx = rows.findIndex((r) => r.isMe);
          if (idx === -1) return [];
          const start = Math.max(0, Math.min(idx - 2, Math.max(0, rows.length - 5)));
          return rows.slice(start, start + 5);
        })();

  return (
    <div className="flex flex-col gap-4">
      {/* İlk 100 — sabit 10-satır yüksekliği, içten kaydırma (senin bölgen kutusunun 2 katı) */}
      <section className="flex flex-col rounded-2xl bg-slate-900/40 ring-1 ring-slate-800">
        <h2 className="shrink-0 px-4 py-2.5 text-sm font-semibold uppercase tracking-wide text-slate-400">
          İlk 100 · canlı
        </h2>
        {rows.length === 0 ? (
          <p className="px-5 py-10 text-center text-slate-400">
            Henüz skor yok. Demo kontrollerinden simülatörü aç ya da "Coin kazan" ile ilk puanı üret.
          </p>
        ) : (
          <div
            ref={scrollRef}
            className="overflow-y-auto px-2 pb-2"
            style={{ height: TOP_VISIBLE * ROW_HEIGHT }}
          >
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
        )}
      </section>

      {/* Senin bölgen — sabit 5 satır (biz dahil), kaymaz; İlk 100'ün yarısı boyutunda */}
      <section className="shrink-0 rounded-2xl bg-slate-900/40 ring-1 ring-slate-800">
        <h2 className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
          senin bölgen
        </h2>
        <div className="space-y-1 px-2 pb-2">
          {meRows.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-slate-500">
              Skorun yok — "Coin kazan" ile başla, sıraya gir.
            </p>
          ) : (
            meRows.map((row) => <PlayerRow key={row.playerId} row={row} onSelect={selectRow} />)
          )}
        </div>
      </section>
    </div>
  );
}
