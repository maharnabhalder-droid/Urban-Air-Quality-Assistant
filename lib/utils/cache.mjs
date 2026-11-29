/** In-memory TTL + LRU cache backed by Map. */

/**
 * Create an in-memory TTL + LRU cache backed by a Map.
 * @param {{ ttlMs: number, maxEntries: number }} options
 * @returns {{ get: (key: string) => any, set: (key: string, value: any) => void, clear: () => void, size: () => number }}
 */
export function createTtlCache({ ttlMs, maxEntries }) {
  const store = new Map();

  /**
   * Retrieve a cached value, refreshing its LRU position on hit.
   * @param {string} key
   * @returns {any | null}
   */
  function get(key) {
    const entry = store.get(key);
    if (!entry) return null;
    if (Date.now() >= entry.expiresAt) {
      store.delete(key);
      return null;
    }
    store.delete(key);
    store.set(key, entry);
    return entry.value;
  }

  /**
   * Store a value with TTL, evicting the least-recently-used entry if full.
   * @param {string} key
   * @param {any} value
   * @returns {void}
   */
  function set(key, value) {
    if (store.has(key)) {
      store.delete(key);
    } else if (store.size >= maxEntries) {
      const lruKey = store.keys().next().value;
      if (lruKey !== undefined) {
        store.delete(lruKey);
      }
    }
    store.set(key, { expiresAt: Date.now() + ttlMs, value });
  }

  /** @returns {void} */
  function clear() {
    store.clear();
  }

  /** @returns {number} */
  function size() {
    return store.size;
  }

  return { get, set, clear, size };
}
