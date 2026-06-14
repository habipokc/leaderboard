import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { ZodError } from "zod";
import { authRoutes } from "./routes/auth.routes.js";
import { scoreRoutes } from "./routes/score.routes.js";
import { leaderboardRoutes } from "./routes/leaderboard.routes.js";
import { poolRoutes } from "./routes/pool.routes.js";
import { adminRoutes } from "./routes/admin.routes.js";
import { requireAuth, requireAdmin } from "./middleware/auth.js";
import { PlayerNotFoundError as EarnPlayerNotFound } from "./services/earn.service.js";
import { PlayerNotFoundError as AuthPlayerNotFound } from "./services/auth.service.js";
import { getRedis } from "./lib/redis.js";
import { getMongo } from "./lib/mongo.js";
import { getPrisma } from "./lib/prisma.js";

export function createApp() {
  const app = express();
  // Tek reverse-proxy (nginx) arkasındayız → req.ip'yi X-Forwarded-For'dan al ki
  // rate-limit gerçek istemci IP'sini görsün (yoksa herkes nginx'in IP'sinden sayılır).
  app.set("trust proxy", 1);

  // Güvenlik başlıkları (CSP/HSTS/noSniff…). API yalnız JSON döndürür; SPA'yı nginx
  // sunduğu için CSP SPA'yı etkilemez. CORP'u cross-origin yapıyoruz ki dev'de ayrı
  // origin'deki (Vite :5173) tarayıcı JSON'u okuyabilsin (prod'da aynı origin).
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

  // Dev'de frontend (Vite :5173) ayrı origin'den çağırır; prod'da nginx aynı origin
  // üzerinden sunduğu için CORS pratikte devre dışı kalır. Bearer token kullandığımız
  // için credentials (cookie) gerekmez. Birden çok origin virgülle ayrılabilir.
  const corsOrigin = (process.env.CORS_ORIGIN ?? "http://localhost:5173")
    .split(",")
    .map((o) => o.trim());
  app.use(cors({ origin: corsOrigin }));
  app.use(express.json());

  // Rate limit — IP başına dakikalık pencere. Limitler insan kullanımının çok üstünde
  // (polling ~36/dk + tıklamalar) ama script ile kötüye kullanımı sınırlar. Simülatör
  // worker içinden earn() çağırdığı için HTTP limitine takılmaz.
  const authLimiter = rateLimit({
    windowMs: 60_000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
  });
  const apiLimiter = rateLimit({
    windowMs: 60_000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
  });

  // Liveness — process ayakta mı? Bağımlılık yoklamaz (Docker healthcheck buraya bakar;
  // geçici bir Redis/DB kesintisinde konteyner gereksiz yere restart edilip flap etmesin).
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // Readiness — trafiğe hazır mı? Üç veri deposunu da yoklar; biri düşükse 503 döner.
  // Orkestratör/LB bu uca bakarak hazır olmayan instance'a yönlendirme yapmaz.
  app.get("/api/health/ready", async (_req, res) => {
    try {
      const mongo = await getMongo();
      await Promise.all([
        getRedis().ping(),
        getPrisma().$queryRaw`SELECT 1`,
        mongo.command({ ping: 1 }),
      ]);
      res.json({ status: "ready" });
    } catch {
      res.status(503).json({ status: "not_ready" });
    }
  });

  app.use("/api/auth", authLimiter, authRoutes); // public

  app.use("/api/score", apiLimiter, requireAuth, scoreRoutes);
  app.use("/api/leaderboard", apiLimiter, requireAuth, leaderboardRoutes);
  app.use("/api/pool", apiLimiter, requireAuth, poolRoutes);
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
