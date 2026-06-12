// Backend sözleşmeleriyle birebir (backend/src/services/*).

export interface Player {
  id: string;
  username: string;
  country: string;
  avatarSeed: string;
}

export interface LeaderboardRow {
  rank: number;
  playerId: string;
  username: string;
  country: string;
  score: number;
  isMe?: boolean;
}

export interface MeResult {
  inTop100: boolean;
  rank: number | null;
  score: number;
  window: LeaderboardRow[];
}

export interface PoolStatus {
  week: string;
  poolKurus: string;
  endsAt: string;
  remainingSeconds: number;
}

export interface PlayAsResponse {
  token: string;
  player: Player;
}
