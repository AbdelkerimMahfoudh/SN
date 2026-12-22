/** In-memory sliding window per device. Enough for a handful of testers on one instance. */
export function createRateLimiter(perHour: number, now = () => Date.now()) {
  const hits = new Map<string, number[]>();
  return (key: string): boolean => {
    const t = now();
    const recent = (hits.get(key) ?? []).filter((x) => t - x < 3_600_000);
    if (recent.length >= perHour) {
      hits.set(key, recent);
      return false;
    }
    recent.push(t);
    hits.set(key, recent);
    return true;
  };
}
