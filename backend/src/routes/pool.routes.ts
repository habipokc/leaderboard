import { Router } from "express";
import { getCurrentPool } from "../services/pool.service.js";

export const poolRoutes = Router();

poolRoutes.get("/current", async (_req, res, next) => {
  try {
    res.json(await getCurrentPool());
  } catch (err) {
    next(err);
  }
});
