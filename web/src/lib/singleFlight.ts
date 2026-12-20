/**
 * Runs at most one call per key at a time. A second call with a key that is still pending is
 * ignored: it starts nothing and resolves to `ignored` at once. Once the first call settles, the
 * key is free again.
 */
export function singleFlight() {
  const pending = new Set<string>();
  return {
    isPending: (key: string) => pending.has(key),
    async run<T, I>(key: string, call: () => Promise<T>, ignored: I): Promise<T | I> {
      if (pending.has(key)) return ignored;
      pending.add(key);
      try {
        return await call();
      } finally {
        pending.delete(key);
      }
    },
  };
}
