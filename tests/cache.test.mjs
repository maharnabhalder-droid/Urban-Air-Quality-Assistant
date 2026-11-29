import assert from "node:assert/strict";
import test from "node:test";
import { createTtlCache } from "../lib/utils/cache.mjs";

test("createTtlCache expires entries after ttlMs", async () => {
  const cache = createTtlCache({ ttlMs: 30, maxEntries: 5 });
  cache.set("k1", { value: 42 });
  assert.deepEqual(cache.get("k1"), { value: 42 });

  await new Promise((resolve) => setTimeout(resolve, 45));
  assert.equal(cache.get("k1"), null);
  assert.equal(cache.size(), 0);
});

test("createTtlCache refreshes LRU order on read, updates existing keys, and evicts LRU", () => {
  const cache = createTtlCache({ ttlMs: 10_000, maxEntries: 2 });
  cache.set("a", 1);
  cache.set("b", 2);
  cache.set("a", 10);
  assert.equal(cache.get("a"), 10);

  cache.set("c", 3);
  assert.equal(cache.get("b"), null);
  assert.equal(cache.get("a"), 10);
  assert.equal(cache.get("c"), 3);

  cache.clear();
  assert.equal(cache.size(), 0);
});
