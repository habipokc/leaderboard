import { Router } from "express";
import { z } from "zod";
import { earn } from "../services/earn.service.js";

// TODO(Faz 3): playerId body'den değil JWT'den gelecek
const earnBody = z.object({
  playerId: z.string().length(26),
  amount: z.number().int().min(1).max(10_000).optional(),
});

export const scoreRoutes = Router();

scoreRoutes.post("/earn", async (req, res, next) => {
  try {
    const { playerId, amount } = earnBody.parse(req.body);
    const result = await earn(playerId, amount ?? Math.floor(Math.random() * 991) + 10);
    res.json(result);
  } catch (err) {
    next(err);
  }
});
