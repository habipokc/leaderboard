import express, { type NextFunction, type Request, type Response } from "express";
import { ZodError } from "zod";
import { authRoutes } from "./routes/auth.routes.js";
import { scoreRoutes } from "./routes/score.routes.js";
import { leaderboardRoutes } from "./routes/leaderboard.routes.js";
import { poolRoutes } from "./routes/pool.routes.js";
import { adminRoutes } from "./routes/admin.routes.js";
import { requireAuth, requireAdmin } from "./middleware/auth.js";
import { PlayerNotFoundError as EarnPlayerNotFound } from "./services/earn.service.js";
import { PlayerNotFoundError as AuthPlayerNotFound } from "./services/auth.service.js";

export function createApp() {
  const app = express();
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api/auth", authRoutes); // public

  app.use("/api/score", requireAuth, scoreRoutes);
  app.use("/api/leaderboard", requireAuth, leaderboardRoutes);
  app.use("/api/pool", requireAuth, poolRoutes);
  app.use("/api/admin", requireAdmin, adminRoutes);

  // Express only treats a 4-arg function as error-handling middleware; `next` must
  // stay in the signature even though it is unused.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ZodError) {
      res.status(400).json({ error: "validation", details: err.issues });
      return;
    }
    if (err instanceof EarnPlayerNotFound || err instanceof AuthPlayerNotFound) {
      res.status(404).json({ error: "player_not_found" });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "internal" });
  });

  return app;
}
