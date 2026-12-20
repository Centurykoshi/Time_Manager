import assert from "node:assert/strict";
import { test } from "node:test";
import { createTabResource } from "../lib/tab-resource.ts";

test("resources are lazy, owner scoped, and deduplicate a revisit", async () => {
  let loads = 0;
  const get = () => Promise.resolve(++loads);
  const first = createTabResource(get), other = createTabResource(get);
  assert.equal(loads, 0);
  assert.deepEqual(await Promise.all([first.load(), first.load()]), [1, 1]);
  assert.equal(await first.load(), 1);
  assert.equal(other.get(), null);
  assert.equal(await other.load(), 2);
  first.invalidate();
  assert.equal(first.get(), 1, "keep previous data while refreshing");
  assert.equal(await first.load(), 3);
  assert.equal(other.get(), 2);
});

test("superseded fetches never replace a newer edit or refetch", async () => {
  const release = [];
  const r = createTabResource(() => new Promise(resolve => release.push(resolve)));
  const old = r.load();
  r.invalidate();
  const fresh = r.load();
  release[0]("old");
  release[1]("fresh");
  assert.deepEqual(await Promise.all([old, fresh]), ["fresh", "fresh"]);
  const next = r.load(true);
  r.set("edited");
  release[2]("obsolete");
  assert.equal(await next, "edited");
  assert.equal(r.get(), "edited");
});

test("a failed refresh keeps cached data and can be retried", async () => {
  let succeeds = false;
  const r = createTabResource(async () => { if (!succeeds) throw new Error("offline"); return "new"; });
  r.set("old");
  r.invalidate();
  await assert.rejects(r.load(), /offline/);
  assert.equal(r.get(), "old");
  succeeds = true;
  assert.equal(await r.load(), "new");
});
