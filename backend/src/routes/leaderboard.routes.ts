import { Router } from "express";
import { getLastRewards, getMe, getTop100 } from "../services/leaderboard.service.js";

export const leaderboardRoutes = Router();

leaderboardRoutes.get("/last-rewards", async (_req, res, next) => {
  try {
    res.json(await getLastRewards());
  } catch (err) {
    next(err);
  }
});

leaderboardRoutes.get("/top", async (req, res, next) => {
  try {
    const me = req.player!.id;
    const rows = await getTop100();
    res.json(rows.map((r) => ({ ...r, isMe: r.playerId === me })));
  } catch (err) {
    next(err);
  }
});

leaderboardRoutes.get("/me", async (req, res, next) => {
  try {
    res.json(await getMe(req.player!.id));
  } catch (err) {
    next(err);
  }
});
