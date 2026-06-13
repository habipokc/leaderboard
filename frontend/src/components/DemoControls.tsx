import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { adminEndWeek, adminReset, adminSim } from "../lib/api";
import { useAuthStore } from "../store/auth";

// Jüri demo paneli: header'daki butondan açılan modal. Admin-key ile simülatörü aç/kapat
// (tek toggle), haftayı bitir ve tüm durumu sıfırla. Anahtar localStorage'da tutulur.
export function DemoControls() {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [simOn, setSimOn] = useState(false);
  const [simRate, setSimRate] = useState(50);
  const [key, setKey] = useState(() => localStorage.getItem("lb-admin-key") ?? "");
  const [msg, setMsg] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const saveKey = (v: string) => {
    setKey(v);
    localStorage.setItem("lb-admin-key", v);
  };

  // Tek buton: açıksa kapat, kapalıysa aç.
  const sim = useMutation({
    mutationFn: () => adminSim(key, simOn ? "stop" : "start"),
    onSuccess: (r) => {
      setSimOn(r.enabled);
      setSimRate(r.rate);
      setMsg(null);
    },
    onError: () => setMsg("Hata — admin anahtarı yanlış olabilir"),
  });

  const endWeek = useMutation({
    mutationFn: () => adminEndWeek(key),
    onSuccess: () => setMsg("Hafta bitiriliyor… birazdan 'Geçen hafta'da görünür"),
    onError: () => setMsg("Hata — admin anahtarı yanlış olabilir"),
  });

  const reset = useMutation({
    mutationFn: () => adminReset(key),
    onSuccess: (r) => {
      // Tüm oyuncular silindi → mevcut oturum artık geçersiz; temizle ve cache'i boşalt.
      useAuthStore.getState().clear();
      queryClient.clear();
      setConfirming(false);
      setSimOn(false); // backend reset'te simülatörü de kapatır
      setMsg(`Sıfırlandı — temiz ${r.players.toLocaleString("tr-TR")} oyuncu. Bir oyuncu seç.`);
    },
    onError: () => setMsg("Sıfırlama hatası — admin anahtarı yanlış olabilir"),
  });

  const busy = sim.isPending || endWeek.isPending || reset.isPending;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
      >
        Demo kontrolleri
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-slate-900 p-6 shadow-xl ring-1 ring-slate-700">
            <div className="flex items-start justify-between">
              <h3 className="text-base font-semibold text-slate-100">Demo kontrolleri</h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-slate-500 hover:text-slate-300"
                aria-label="Kapat"
              >
                ✕
              </button>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              Jüri demosu için admin araçları. <b className="text-slate-300">Simülatör</b>, sahte
              oyuncuların saniyede ~50 kazanç yapmasını sağlar — tablo canlı oynar.{" "}
              <b className="text-slate-300">Haftayı bitir</b>, o anki haftayı kapatıp ödülleri
              dağıtır ve yeni hafta açar (sonuç "Geçen hafta" modalında görünür).{" "}
              <b className="text-slate-300">Tüm durumu sıfırla</b>, tüm oyuncu ve hafta verisini
              silip temiz 100k'lık bir hafta kurar. Anahtar tarayıcıda saklanır (dev:{" "}
              <code>dev-admin-key</code>).
            </p>

            <input
              value={key}
              onChange={(e) => saveKey(e.target.value)}
              placeholder="Admin anahtarı (x-admin-key)"
              className="mt-4 w-full rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
            />

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!key || busy}
                onClick={() => sim.mutate()}
                className={`rounded-lg px-3 py-2 text-sm font-medium text-white disabled:opacity-40 ${
                  simOn ? "bg-rose-600 hover:bg-rose-500" : "bg-emerald-600 hover:bg-emerald-500"
                }`}
              >
                {sim.isPending ? "…" : simOn ? "Simülatörü kapat" : "Simülatörü aç"}
              </button>
              <button
                type="button"
                disabled={!key || busy}
                onClick={() => endWeek.mutate()}
                className="rounded-lg bg-amber-600 px-3 py-2 text-sm font-medium text-white hover:bg-amber-500 disabled:opacity-40"
              >
                Haftayı bitir
              </button>
            </div>

            {simOn && (
              <p className="mt-3 flex items-center gap-2 rounded-lg bg-emerald-950/30 px-3 py-2 text-xs text-emerald-200 ring-1 ring-emerald-800/40">
                <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                Simülatör açık — şu anda saniyede ~{simRate} sahte kazanç üretiliyor, tablo canlı
                oynuyor.
              </p>
            )}

            {/* Tehlikeli: tam sıfırlama — iki adımlı onay */}
            <div className="mt-4 border-t border-slate-800 pt-4">
              {!confirming ? (
                <button
                  type="button"
                  disabled={!key || busy}
                  onClick={() => setConfirming(true)}
                  className="rounded-lg border border-rose-700/60 px-3 py-2 text-sm font-medium text-rose-300 hover:bg-rose-900/30 disabled:opacity-40"
                >
                  Tüm durumu sıfırla
                </button>
              ) : (
                <div className="space-y-2 rounded-lg bg-rose-950/30 p-3 ring-1 ring-rose-800/50">
                  <p className="text-xs text-rose-200">
                    Hafta verileri dahil <b>her şey sıfırlanacak</b> (tüm oyuncular ve skorlar
                    silinip yeniden kurulacak). Devam etmek istiyor musunuz?
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => reset.mutate()}
                      className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                    >
                      {reset.isPending ? "Sıfırlanıyor… (~25sn)" : "Evet, sıfırla"}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirming(false)}
                      className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40"
                    >
                      Vazgeç
                    </button>
                  </div>
                </div>
              )}
            </div>

            {msg && <p className="mt-3 text-xs text-slate-400">{msg}</p>}
          </div>
        </div>
      )}
    </>
  );
}
