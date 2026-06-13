import { Router } from "express";
import { z } from "zod";
import { ulid } from "ulid";
import { getDistributionQueue } from "../lib/queue.js";
import { setSimConfig } from "../services/simulator.service.js";
import { seedDatabase } from "../services/seed.service.js";

export const adminRoutes = Router();

const simStartSchema = z.object({ rate: z.number().int().positive().max(10_000).optional() });

adminRoutes.post("/ping", (_req, res) => {
  res.json({ ok: true });
});

// Dağıtımı tetikler — iş asenkron, worker ayrı process'te işler (202 Accepted).
adminRoutes.post("/end-week", async (_req, res, next) => {
  try {
    const jobId = ulid();
    await getDistributionQueue().add("end-week", {}, { jobId });
    res.status(202).json({ ok: true, jobId });
  } catch (err) {
    next(err);
  }
});

// Trafik simülatörünü aç — worker decoupled Redis flag'ini okuyup earn üretmeye başlar.
adminRoutes.post("/sim/start", async (req, res, next) => {
  try {
    const { rate } = simStartSchema.parse(req.body ?? {});
    const config = await setSimConfig(true, rate);
    res.json({ ok: true, ...config });
  } catch (err) {
    next(err);
  }
});

// Trafik simülatörünü kapat.
adminRoutes.post("/sim/stop", async (_req, res, next) => {
  try {
    const config = await setSimConfig(false);
    res.json({ ok: true, ...config });
  } catch (err) {
    next(err);
  }
});

// Tam durum sıfırlama: tüm oyuncu/wallet/reward/hafta verisini siler ve temiz 100k
// hafta seed'ler (son ~1000 oyuncu skorsuz). Senkron çalışır (~25sn), sonucu döner.
adminRoutes.post("/reset", async (_req, res, next) => {
  try {
    const result = await seedDatabase();
    res.json({ ok: true, ...result });
  } catch (err) {
    next(err);
  }
});
