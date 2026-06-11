import jwt from "jsonwebtoken";

const ALGORITHM = "HS256" as const;

// Prod'da JWT_SECRET zorunlu: yoksa fail-fast. Aksi halde herkesin bildiği
// dev placeholder'ıyla token imzalanır ve saldırgan istediği playerId için
// geçerli token üretebilir. Dev'de placeholder kabul edilir (kolay demo).
function secret(): string {
  const fromEnv = process.env.JWT_SECRET;
  if (fromEnv) return fromEnv;
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET must be set in production");
  }
  return "dev-only-change-me";
}

export interface PlayerToken {
  sub: string; // playerId
}

export function signPlayerToken(playerId: string): string {
  return jwt.sign({ sub: playerId }, secret(), {
    algorithm: ALGORITHM,
    expiresIn: process.env.JWT_TTL ?? "15m",
  } as jwt.SignOptions);
}

export function verifyPlayerToken(token: string): PlayerToken {
  // algorithms pinlenir → ileride asimetrik anahtara geçilse bile
  // RS256→HS256 algoritma karışıklığı saldırısına kapı kapanır.
  const decoded = jwt.verify(token, secret(), { algorithms: [ALGORITHM] });
  if (typeof decoded === "string" || typeof decoded.sub !== "string") {
    throw new Error("invalid token payload");
  }
  return { sub: decoded.sub };
}
