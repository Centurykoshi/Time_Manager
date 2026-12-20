import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { createAccountFetch, expectedOwnerHeader } from "../lib/account-bound-fetch.ts";

const hook = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "./account-bound-fetch" && context.parentURL?.endsWith("account-request.ts")) {
      return next(specifier + ".ts", context);
    }
    if (specifier === "next/server" && context.parentURL?.endsWith("account-request.ts")) {
      return next("next/server.js", context);
    }
    return next(specifier, context);
  },
});
const { accountChanged } = await import("../lib/account-request.ts");
hook.deregister();

test("authenticated account change cannot write or load as the replacement account", async () => {
  let active = "first", reads = 0, writes = 0, rechecks = 0;
  const send = async (path, init) => {
    const req = new Request("http://localhost" + path, init);
    assert.equal(req.cache, "no-store");
    assert.equal(init.headers.get("x-timezone"), "Asia/Kolkata");
    const mismatch = accountChanged(req, active);
    if (mismatch) return mismatch;
    if (req.method === "PATCH") writes++; else reads++;
    return Response.json({ owner: active });
  };
  const first = createAccountFetch("first", () => rechecks++, send);
  const options = { headers: { "x-timezone": "Asia/Kolkata" } };
  assert.deepEqual(await (await first("/api/xp", options)).json(), { owner: "first" });
  active = "second";
  await assert.rejects(first("/api/goals/fixture", { ...options, method: "PATCH" }), /sign-in changed/);
  await assert.rejects(first("/api/xp", options), /verified/);
  assert.deepEqual({ reads, writes, rechecks }, { reads: 1, writes: 0, rechecks: 1 });
  const second = createAccountFetch("second", () => assert.fail("second verified"), send);
  assert.deepEqual(await (await second("/api/goals", options)).json(), { owner: "second" });
});

test("failed sign-in blocks a late parallel result and unverified owners send no network", async () => {
  let release, signInChecks = 0;
  const send = (path) => path === "/first" ? new Promise(resolve => { release = resolve; }) : Promise.resolve(new Response(null, { status: 401 }));
  const first = createAccountFetch("first", () => signInChecks++, send);
  const late = first("/first");
  await assert.rejects(first("/second"), /sign-in changed/);
  release(Response.json({ name: "fixture" }));
  await assert.rejects(late, /sign-in changed/);
  assert.equal(signInChecks, 1);
  for (const owner of [null, undefined]) {
    const noAccount = createAccountFetch(owner, () => assert.fail("no owner"), () => assert.fail("network"));
    await assert.rejects(noAccount("/api/xp"), /verified/);
  }
});

test("unrelated failures do not recheck; absent header supports older authenticated clients", async () => {
  const olderClient = new Request("http://localhost");
  assert.equal(accountChanged(olderClient, "authenticated"), null);
  const different = new Request("http://localhost", { headers: { [expectedOwnerHeader]: "third" } });
  assert.equal(accountChanged(different, "authenticated").status, 403);
  const request = createAccountFetch("authenticated", () => assert.fail("unrelated failure"), async () => new Response(null, { status: 403 }));
  assert.equal((await request("/api/goals")).status, 403);
});
