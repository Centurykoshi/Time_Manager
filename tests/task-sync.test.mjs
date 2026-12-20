/* Run with Node 22.15+ or 24: node --test tests/task-sync.test.mjs */
import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// Next's bundler normally resolves these extensionless, type-stripped TS imports.
const resolver = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.includes("/lib/") && /^\.\/[\w-]+$/.test(specifier))
      return next(specifier + ".ts", context);
    return next(specifier, context);
  },
});
const { createTaskStore } = await import("../lib/task-sync-store.ts");
const { readOutbox, enqueue, applyAction, requestFor } = await import("../lib/task-outbox.ts");
resolver.deregister();

class MemoryStorage {
  entries = new Map();
  get length() { return this.entries.size; }
  key(i) { return Array.from(this.entries.keys())[i] ?? null; }
  getItem(k) { return this.entries.get(k) ?? null; }
  setItem(k, v) { this.entries.set(k, String(v)); }
  removeItem(k) { this.entries.delete(k); }
}
const example = title => ({ title, id: crypto.randomUUID(), isDone: false,
  completedAt: null, createdAt: new Date().toISOString(), difficulty: "EASY" });
const add = task => ({ kind: "add", task });
const setDone = (id, isDone) => ({ kind: "change", id, fields: { isDone } });
async function wait(check) {
  for (let i = 0; i < 120; i++) {
    if (check()) return;
    await new Promise(r => setTimeout(r, 3));
  }
  assert.ok(check(), "Expected UI state did not arrive");
}
function setup() {
  const storage = new MemoryStorage(), window = new EventTarget();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
  Object.defineProperty(globalThis, "window", { configurable: true, value: window });
  window.localStorage = storage;
  const server = { user: "alice", fail: 0, lostAck: false, reads: 0, writes: 0, tasks: new Map() };
  globalThis.fetch = async (url, init = {}) => {
    const result = (status, data = {}) => new Response(JSON.stringify(data), { status });
    if (server.fail) return result(server.fail);
    if (!server.user) return result(401);
    if (init.headers["x-task-owner"] !== server.user) return result(403);
    if (!init.method) { server.reads++; return result(200, { todos: Array.from(server.tasks.values()) }); }
    server.writes++;
    const body = init.body ? JSON.parse(init.body) : {};
    const id = init.method === "POST" ? body.id : url.split("/").at(-1);
    let item = server.tasks.get(id);
    if (init.method === "POST") {
      item ??= { ...example(body.title), ...body };
      server.tasks.set(id, item);
      if (server.lostAck) { server.lostAck = false; throw new TypeError("Disconnected after write"); }
      return result(200, { todo: item });
    }
    if (!item) return result(404);
    if (init.method === "DELETE") { server.tasks.delete(id); return result(200); }
    item = { ...item, ...body }; server.tasks.set(id, item); return result(200, { todo: item });
  };
  return { storage, server, window };
}
test("queue preserves order, scopes accounts and overlays edits on refreshed rows", () => {
  const { storage } = setup(), one = example("new");
  enqueue(storage, "alice", add(one)); enqueue(storage, "alice", setDone(one.id, true));
  enqueue(storage, "bob", add(example("other account")));
  const pending = readOutbox(storage, "alice");
  assert.equal(pending.length, 2); assert.equal(readOutbox(storage, "bob").length, 1);
  assert.deepEqual(pending.reduce((all, p) => applyAction(all, p.action), []), [{ ...one, isDone: true }]);
  storage.removeItem(pending[0].key); assert.equal(readOutbox(storage, "alice").length, 1);
  assert.equal(JSON.parse(requestFor(add(one)).body).id, one.id);
});
test("network error is not signed-out; reconnect syncs overlapping add and toggle", async () => {
  const { server, window } = setup(), store = createTaskStore("alice"), end = store.start();
  await wait(() => store.getSnapshot().status === "ready");
  server.fail = 503;
  const task = example("Study math");
  assert.equal(store.mutate(add(task)), true);
  await wait(() => store.getSnapshot().status === "offline");
  store.mutate(setDone(task.id, true));
  await wait(() => store.getSnapshot().status === "offline");
  assert.equal(store.getSnapshot().pending, 2);
  assert.equal(store.getSnapshot().todos[0].isDone, true);
  server.fail = 0; window.dispatchEvent(new Event("online"));
  await wait(() => store.getSnapshot().status === "ready");
  assert.equal(store.getSnapshot().pending, 0); assert.equal(server.tasks.size, 1);
  assert.equal(server.tasks.get(task.id).isDone, true); end();
});
test("lost create acknowledgement replays the same ID after remount", async () => {
  const { server } = setup(); const first = createTaskStore("alice"), end = first.start();
  await wait(() => first.getSnapshot().status === "ready");
  server.lostAck = true; const task = example("One logical task"); first.mutate(add(task));
  await wait(() => first.getSnapshot().status === "offline");
  assert.equal(first.getSnapshot().pending, 1); assert.equal(server.tasks.size, 1); end();
  const second = createTaskStore("alice"), stop = second.start();
  await wait(() => second.getSnapshot().status === "ready");
  assert.equal(second.getSnapshot().pending, 0); assert.equal(server.tasks.size, 1);
  assert.equal(second.getSnapshot().todos[0].id, task.id); stop();
});
test("different signed-in user cannot receive offline edits; confirmed guest writes are local", async () => {
  const { server, storage } = setup(), old = createTaskStore("alice"), stop = old.start();
  await wait(() => old.getSnapshot().status === "ready"); server.user = "bob";
  old.mutate(add(example("private"))); await wait(() => old.getSnapshot().status === "auth");
  assert.equal(server.writes, 0); assert.equal(readOutbox(storage, "alice").length, 1); stop();
  const other = createTaskStore("bob"), end = other.start(); await wait(() => other.getSnapshot().status === "ready");
  assert.deepEqual(other.getSnapshot().todos, []); end();
  const guest = createTaskStore(null), leave = guest.start();
  guest.mutate(add(example("guest"))); assert.equal(guest.getSnapshot().status, "guest");
  assert.equal(server.writes, 0); assert.equal(readOutbox(storage, "alice").length, 1); leave();
});
test("rejected stale change stays pending until discarded; missing delete is already done", async () => {
  const { server } = setup(), store = createTaskStore("alice"), stop = store.start();
  await wait(() => store.getSnapshot().status === "ready");
  store.mutate(setDone("removed-remotely", true)); await wait(() => store.getSnapshot().status === "conflict");
  assert.ok(store.getSnapshot().blocked); assert.equal(store.getSnapshot().pending, 1);
  store.discardBlocked(); await wait(() => store.getSnapshot().status === "ready");
  store.mutate({ kind: "remove", id: "already-deleted" }); await wait(() => store.getSnapshot().status === "ready");
  assert.equal(store.getSnapshot().pending, 0); assert.equal(server.tasks.size, 0); stop();
});
