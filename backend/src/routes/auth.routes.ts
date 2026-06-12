import { Router } from "express";
import { z } from "zod";
import { resolvePlayer } from "../services/auth.service.js";
import { sampleDemoPlayers } from "../services/demo.service.js";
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

// Demo kısayolları: her UI durumunu (podyum / orta / top100-dışı / unranked)
// temsil eden gerçek playerId'ler. Frontend bunları etiketli butonlara bağlar.
authRoutes.get("/samples", async (_req, res, next) => {
  try {
    res.json(await sampleDemoPlayers());
  } catch (err) {
    next(err);
  }
});
