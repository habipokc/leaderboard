import { Router } from "express";
import { z } from "zod";
import { getMe, getTop100 } from "../services/leaderboard.service.js";

// TODO(Faz 3): playerId query'den değil JWT'den gelecek
const topQuery = z.object({ playerId: z.string().length(26).optional() });
const meQuery = z.object({ playerId: z.string().length(26) });

export const leaderboardRoutes = Router();

leaderboardRoutes.get("/top", async (req, res, next) => {
  try {
    const { playerId } = topQuery.parse(req.query);
    const rows = await getTop100();
    res.json(playerId ? rows.map((r) => ({ ...r, isMe: r.playerId === playerId })) : rows);
  } catch (err) {
    next(err);
  }
});

leaderboardRoutes.get("/me", async (req, res, next) => {
  try {
    const { playerId } = meQuery.parse(req.query);
    res.json(await getMe(playerId));
  } catch (err) {
    next(err);
  }
});
