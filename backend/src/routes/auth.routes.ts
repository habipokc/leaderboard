import { Router } from "express";
import { z } from "zod";
import { resolvePlayer } from "../services/auth.service.js";
import { signPlayerToken } from "../lib/jwt.js";

const playAsBody = z.object({ playerId: z.string().length(26).optional() });

export const authRoutes = Router();

authRoutes.post("/play-as", async (req, res, next) => {
  try {
    const { playerId } = playAsBody.parse(req.body ?? {});
    const player = await resolvePlayer(playerId);
    res.json({ token: signPlayerToken(player.id), player });
  } catch (err) {
    next(err);
  }
});
