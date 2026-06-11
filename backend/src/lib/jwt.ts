import jwt from "jsonwebtoken";

const secret = (): string => process.env.JWT_SECRET ?? "dev-only-change-me";

export interface PlayerToken {
  sub: string; // playerId
}

export function signPlayerToken(playerId: string): string {
  return jwt.sign({ sub: playerId }, secret(), { expiresIn: process.env.JWT_TTL ?? "15m" } as jwt.SignOptions);
}

export function verifyPlayerToken(token: string): PlayerToken {
  const decoded = jwt.verify(token, secret());
  if (typeof decoded === "string" || typeof decoded.sub !== "string") {
    throw new Error("invalid token payload");
  }
  return { sub: decoded.sub };
}
