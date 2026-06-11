import { Router } from "express";

export const adminRoutes = Router();

// TODO(Faz 4): POST /end-week dağıtımı tetikleyecek; şimdilik admin-key kanıtı
adminRoutes.post("/ping", (_req, res) => {
  res.json({ ok: true });
});
