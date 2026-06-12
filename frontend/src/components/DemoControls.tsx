import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { adminEndWeek, adminSim } from "../lib/api";

// Jüri demo paneli: admin-key ile simülatörü aç/kapat ve haftayı bitir.
// Anahtar localStorage'da tutulur; uçtan uca akışın "haftayı bitir" adımını UI'dan sağlar.
export function DemoControls() {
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
    <details className="mt-10 rounded-2xl bg-slate-900/60 ring-1 ring-slate-800">
      <summary className="cursor-pointer px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
        Demo kontrolleri
      </summary>
      <div className="space-y-3 px-5 pb-5">
        <input
          value={key}
          onChange={(e) => saveKey(e.target.value)}
          placeholder="Admin anahtarı (x-admin-key)"
          className="w-full rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
        />
        <div className="flex flex-wrap gap-2">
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
        {msg && <p className="text-xs text-slate-400">{msg}</p>}
      </div>
    </details>
  );
}
