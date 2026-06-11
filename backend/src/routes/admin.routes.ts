import { Router } from "express";
import { ulid } from "ulid";
import { getDistributionQueue } from "../lib/queue.js";

export const adminRoutes = Router();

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
