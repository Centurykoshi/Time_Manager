import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ts from "typescript";

const url = new URL("../next.config.ts", import.meta.url);
const buildConfig = ts.transpileModule(await readFile(url, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
}).outputText;
function readImage(input) {
  const evaluated = { exports: {} };
  new Function("exports", "require", "__dirname", "process", buildConfig)(
    evaluated.exports, createRequire(url), dirname(fileURLToPath(url)), { env: { FOCUSFLOW_LOADING_CAT_WEBP_BASE64: input } },
  );
  return evaluated.exports.default.env.NEXT_PUBLIC_FOCUSFLOW_LOADING_CAT;
}
test("an unconfigured installation never requests outside art", () => assert.equal(readImage(), ""));
test("URL, wrong format, and oversized artwork are not embedded", () => {
  for (const v of ["https://example.invalid/a.svg", "SGVsbG8=", "A".repeat(25000)]) {
    assert.throws(() => readImage(v), /small base64-encoded WebP|WebP display image/);
  }
});
test("the configured display payload is an inline WebP, not a remote URL", () => {
  const stub = Buffer.from("RIFF0000WEBPconfig-fixture").toString("base64");
  assert.equal(readImage(stub), "data:image/webp;base64," + stub);
});
