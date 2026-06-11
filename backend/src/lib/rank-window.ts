// Top 100 dışındaki oyuncu için "üstündeki 3 + kendisi + altındaki 2" penceresinin
// 0-bazlı ZREVRANGE sınırlarını hesaplar; küme sınırlarında kırpar.
export function neighborWindow(
  rank0: number,
  total: number,
  above = 3,
  below = 2,
): { start: number; end: number } {
  return {
    start: Math.max(0, rank0 - above),
    end: Math.min(total - 1, rank0 + below),
  };
}
