import { Router } from "express";
import { z } from "zod";
import { earn } from "../services/earn.service.js";

const earnBody = z.object({ amount: z.number().int().min(1).max(10_000).optional() });

export const scoreRoutes = Router();

scoreRoutes.post("/earn", async (req, res, next) => {
  try {
    const { amount } = earnBody.parse(req.body ?? {});
    const result = await earn(req.player!.id, amount ?? Math.floor(Math.random() * 991) + 10);
    res.json(result);
  } catch (err) {
    next(err);
  }
});
