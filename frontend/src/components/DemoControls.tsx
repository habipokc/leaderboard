import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { adminEndWeek, adminSim } from "../lib/api";

// Jüri demo paneli: header'daki butondan açılan modal. Admin-key ile simülatörü aç/kapat ve
// haftayı bitir. Anahtar localStorage'da tutulur. Modal kısa bir "nasıl çalışır" bilgisi içerir.
export function DemoControls() {
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState(() => localStorage.getItem("lb-admin-key") ?? "");
  const [msg, setMsg] = useState<string | null>(null);

  const saveKey = (v: string) => {
    setKey(v);
    localStorage.setItem("lb-admin-key", v);
  };

  const sim = useMutation({
    mutationFn: (action: "start" | "stop") => adminSim(key, action),
    onSuccess: (r) => setMsg(r.enabled ? `Simülatör açık (${r.rate}/sn)` : "Simülatör kapalı"),
    onError: () => setMsg("Hata — admin anahtarı yanlış olabilir"),
  });

  const endWeek = useMutation({
    mutationFn: () => adminEndWeek(key),
    onSuccess: () => setMsg("Hafta bitiriliyor… birazdan 'Geçen hafta'da görünür"),
    onError: () => setMsg("Hata — admin anahtarı yanlış olabilir"),
  });

  const busy = sim.isPending || endWeek.isPending;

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
              dağıtır ve yeni hafta açar (sonuç "Geçen hafta" modalında görünür). İkisi
              bağımsızdır. Anahtar tarayıcıda saklanır (dev: <code>dev-admin-key</code>).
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
                onClick={() => sim.mutate("start")}
                className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-40"
              >
                Simülatörü aç
              </button>
              <button
                type="button"
                disabled={!key || busy}
                onClick={() => sim.mutate("stop")}
                className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40"
              >
                Kapat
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

            {msg && <p className="mt-3 text-xs text-slate-400">{msg}</p>}
          </div>
        </div>
      )}
    </>
  );
}
