// @ts-check
// AWS に接続せずに、Amplify Gen 3 の API を眺めるためのスクリプト。
// SDK（@aws-sdk/client-amplifygen3）に入っている型定義から、操作の一覧と説明、リクエストの形を取り出す。
//
//   npm run explore                 … 操作を種類ごとに一覧
//   npm run explore -- --op CreateApp … 1つの操作の説明とリクエストの形
//   npm run explore -- --grep Deploy  … 名前に Deploy を含む操作
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { readArgs, run, UsageError } from "./lib/cli.mjs";

const usage = `使い方:
  npm run explore
  npm run explore -- --op <操作名>     例: --op CreateDeployment
  npm run explore -- --grep <文字列>   例: --grep Environment`;

const require = createRequire(import.meta.url);

function commandsDir() {
  const entry = require.resolve("@aws-sdk/client-amplifygen3");
  // .../dist-cjs/index.js → パッケージのルート
  return join(dirname(dirname(entry)), "dist-types", "commands");
}

/** @returns {string[]} */
function listOperations() {
  return readdirSync(commandsDir())
    .filter((f) => f.endsWith("Command.d.ts"))
    .map((f) => f.replace(/Command\.d\.ts$/, ""))
    .sort();
}

/**
 * @param {string} op
 */
function describe(op) {
  const text = readFileSync(join(commandsDir(), `${op}Command.d.ts`), "utf8");
  const docMatch = text.match(/\/\*\*\s*\n \* <p>([\s\S]*?)<\/p>/);
  const doc = (docMatch?.[1] ?? "").replace(/\n \* ?/g, " ").replace(/<[^>]+>/g, "");
  const code = text.match(/```javascript([\s\S]*?)```/)?.[1] ?? "";
  const body = code.replace(/\n \* ?/g, "\n");
  const input = body.slice(body.indexOf("const input"), body.indexOf("const command")).trim();
  const output = body.slice(body.indexOf("// {")).trim();
  return { doc, input, output };
}

/**
 * 操作名の先頭の動詞で分ける（Create / Get / List / Update / Delete / その他）
 * @param {string[]} ops
 */
function group(ops) {
  /** @type {Map<string, string[]>} */
  const m = new Map();
  for (const op of ops) {
    const verb = op.match(/^[A-Z][a-z]+/)?.[0] ?? "Other";
    m.set(verb, [...(m.get(verb) ?? []), op]);
  }
  return [...m.entries()].sort((a, b) => b[1].length - a[1].length);
}

await run(usage, async () => {
  const args = readArgs({ op: { type: "string" }, grep: { type: "string" } });
  const ops = listOperations();

  if (args.op) {
    if (!ops.includes(args.op)) throw new UsageError(`操作が見つかりません: ${args.op}`);
    const d = describe(args.op);
    console.log(`# ${args.op}\n\n${d.doc}\n\n## リクエスト\n${d.input}\n\n## レスポンス\n${d.output}`);
    return;
  }

  const filtered = args.grep ? ops.filter((o) => o.toLowerCase().includes(String(args.grep).toLowerCase())) : ops;
  console.log(`Amplify Gen 3 の操作: ${filtered.length} 個（SDK に入っている型定義から読んでいます）\n`);
  for (const [verb, list] of group(filtered)) {
    console.log(`${verb} (${list.length})`);
    for (const op of list) console.log(`  - ${op}`);
  }
  console.log("\n詳しく見るとき: npm run explore -- --op <操作名>");
});
