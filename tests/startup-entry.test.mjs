// Run after next build: node --test tests/startup-entry.test.mjs
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import test from "node:test";

const build = new URL("../.next/", import.meta.url);
const built = { skip: !existsSync(new URL("BUILD_ID", build)) && "Run next build first" };
async function bodyOf(file) {
  const html = await readFile(new URL("server/app/" + file, build), "utf8");
  return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
}
test("dashboard HTML has useful content before hydration and no signed-out flash", built, async () => {
  const dashboard = await bodyOf("index.html");
  for (const label of ["Make room for one thing.", "Focus timer", "Task list"]) {
    assert.ok(dashboard.includes(label), label);
  }
  assert.doesNotMatch(dashboard, /Opening workspace|href="\/login"|Mute timer sound/);
});
test("the Electron alarm has separate static controls at the original URL", built, async () => {
  const routes = JSON.parse(await readFile(new URL("routes-manifest.json", build), "utf8"));
  assert.ok(routes.rewrites.beforeFiles.some(rule =>
    rule.source === "/" && rule.destination === "/timer-alarm" &&
    rule.has?.some(match => match.type === "query" && match.key === "alarm" && match.value === "1")
  ));
  const alarm = await bodyOf("timer-alarm.html");
  assert.match(alarm, /Mute timer sound/);
  assert.doesNotMatch(alarm, /Make room for one thing|Opening workspace/);
});
