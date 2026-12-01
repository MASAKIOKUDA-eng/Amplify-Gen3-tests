// @ts-check
// デプロイ結果のファイル（deploy.mjs --result-file）にある URL を開き、期待する文字列が出るか確かめる。
import { readFileSync } from "node:fs";
import { readArgs, run, UsageError } from "./lib/cli.mjs";

const usage = `使い方:
  node scripts/check-url.mjs --result-file <ファイル> --expect <文字列> [--path version.js]`;

await run(usage, async () => {
  const args = readArgs({ "result-file": { type: "string" }, expect: { type: "string" }, path: { type: "string", default: "version.js" } });
  if (!args["result-file"] || !args.expect) throw new UsageError("--result-file と --expect を指定してください");
  if (!/^[A-Za-z0-9._/-]{1,100}$/.test(String(args.path))) throw new UsageError("--path の形式が正しくありません");
  const result = JSON.parse(readFileSync(args["result-file"], "utf8"));
  /** @type {string[]} */
  const urls = result.urls ?? [];
  if (urls.length === 0) throw new Error("URL がありません");
  for (const raw of urls) {
    const base = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
    if (base.protocol !== "https:") throw new Error("https ではない URL です");
    const target = new URL(String(args.path), base.href.endsWith("/") ? base : base.href + "/");
    const started = Date.now();
    const res = await fetch(target, { redirect: "follow", signal: AbortSignal.timeout(30_000) });
    const body = await res.text();
    const ms = Date.now() - started;
    const ok = res.ok && body.includes(String(args.expect));
    console.log(`${ok ? "OK" : "NG"} HTTP ${res.status} ${ms}ms ${target.pathname} expect=${args.expect}`);
    for (const h of ["content-type", "cache-control", "strict-transport-security", "x-content-type-options"]) {
      console.log(`  ${h}: ${res.headers.get(h) ?? "(なし)"}`);
    }
    if (!ok) process.exitCode = 1;
  }
});
