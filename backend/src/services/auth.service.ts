import { getPrisma } from "../lib/prisma.js";

export class PlayerNotFoundError extends Error {}

export interface PlayerProfile {
  id: string;
  username: string;
  country: string;
  avatarSeed: string;
}

export async function resolvePlayer(playerId?: string): Promise<PlayerProfile> {
  const prisma = getPrisma();
  if (playerId) {
    const p = await prisma.player.findUnique({
      where: { id: playerId },
      select: { id: true, username: true, country: true, avatarSeed: true },
    });
    if (!p) throw new PlayerNotFoundError(playerId);
    return p;
  }
  // Rastgele oyuncu: toplam sayıdan rastgele offset (jüri "Play as random" akışı, D3)
  const total = await prisma.player.count();
  if (total === 0) throw new PlayerNotFoundError("no players seeded");
  const skip = Math.floor(Math.random() * total);
  const [p] = await prisma.player.findMany({
    skip,
    take: 1,
    select: { id: true, username: true, country: true, avatarSeed: true },
  });
  return p;
}
