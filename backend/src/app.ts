import express, { type NextFunction, type Request, type Response } from "express";
import { ZodError } from "zod";
import { scoreRoutes } from "./routes/score.routes.js";
import { leaderboardRoutes } from "./routes/leaderboard.routes.js";
import { poolRoutes } from "./routes/pool.routes.js";
import { PlayerNotFoundError } from "./services/earn.service.js";

export function createApp() {
  const app = express();
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api/score", scoreRoutes);
  app.use("/api/leaderboard", leaderboardRoutes);
  app.use("/api/pool", poolRoutes);

  // Express only treats a 4-arg function as error-handling middleware; `next` must
  // stay in the signature even though it is unused.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ZodError) {
      res.status(400).json({ error: "validation", details: err.issues });
      return;
    }
    if (err instanceof PlayerNotFoundError) {
      res.status(404).json({ error: "player_not_found" });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "internal" });
  });

  return app;
}
