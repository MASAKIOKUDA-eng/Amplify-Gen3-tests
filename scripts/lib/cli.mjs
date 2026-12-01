// @ts-check
// 引数の読み取りと入力チェック。
// 未知の引数はエラーにし（strict）、名前やARNは形式を確かめてから API に渡す。
import { parseArgs } from "node:util";
import { redact } from "./redact.mjs";

/** アプリ名・環境名・エイリアス名に使う形式（教材としての独自ルール。API の上限は 1〜40 字） */
export const NAME_PATTERN = /^[a-z0-9][a-z0-9-]{0,39}$/;

/** IAM ロールの ARN（aws / aws-cn / aws-us-gov パーティション） */
export const ROLE_ARN_PATTERN = /^arn:aws(-cn|-us-gov)?:iam::\d{12}:role\/[\w+=,.@\/-]{1,512}$/;

/** AWS リージョン名 */
export const REGION_PATTERN = /^[a-z]{2}(-gov)?-[a-z]+-\d$/;

/** 環境変数のキー */
export const ENV_KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]{0,127}$/;

export class UsageError extends Error {}

/**
 * @template {import("node:util").ParseArgsOptionsConfig} T
 * @param {T} options
 * @param {string[]} [argv]
 */
export function readArgs(options, argv = process.argv.slice(2)) {
  try {
    return parseArgs({
      args: argv,
      options: {
        ...options,
        apply: { type: "boolean", default: false },
        region: { type: "string" },
        help: { type: "boolean", default: false },
      },
      strict: true,
      allowPositionals: false,
    }).values;
  } catch (e) {
    throw new UsageError(e instanceof Error ? e.message : String(e));
  }
}

/**
 * @param {unknown} value
 * @param {string} label
 * @returns {string}
 */
export function requireName(value, label) {
  if (typeof value !== "string" || !NAME_PATTERN.test(value)) {
    throw new UsageError(
      `${label} は英小文字・数字・ハイフンの1〜40字で指定してください（先頭は英小文字か数字）`,
    );
  }
  return value;
}

/**
 * @param {unknown} value
 * @param {string} label
 * @returns {string}
 */
export function requireRoleArn(value, label) {
  if (typeof value !== "string" || !ROLE_ARN_PATTERN.test(value)) {
    throw new UsageError(`${label} は IAM ロールの ARN（arn:aws:iam::<12桁>:role/<名前>）で指定してください`);
  }
  return value;
}

/**
 * @template {string} T
 * @param {unknown} value
 * @param {readonly T[]} allowed
 * @param {string} label
 * @returns {T}
 */
export function requireOneOf(value, allowed, label) {
  if (typeof value !== "string" || !allowed.includes(/** @type {T} */ (value))) {
    throw new UsageError(`${label} は ${allowed.join(" / ")} のどれかを指定してください`);
  }
  return /** @type {T} */ (value);
}

/**
 * @param {unknown} value
 * @returns {string}
 */
export function requireEnvKey(value) {
  if (typeof value !== "string" || !ENV_KEY_PATTERN.test(value)) {
    throw new UsageError("--key は英字か _ で始まる英数字と _ で指定してください");
  }
  return value;
}

/**
 * スクリプトの入口。UsageError は使い方を表示して終了コード 2、それ以外は 1 にする。
 * エラーの詳細（スタック）はリクエストの中身を含みうるので出さず、名前とメッセージだけを出す。
 * @param {string} usage
 * @param {() => Promise<void>} main
 */
export async function run(usage, main) {
  if (process.argv.includes("--help")) {
    console.log(usage);
    return;
  }
  try {
    await main();
  } catch (e) {
    if (e instanceof UsageError) {
      console.error(`入力エラー: ${e.message}\n\n${usage}`);
      process.exitCode = 2;
      return;
    }
    const err = /** @type {{ name?: string, message?: string, $metadata?: { requestId?: string } }} */ (e);
    console.error(`失敗しました: ${err.name ?? "Error"}: ${redact(err.message ?? String(e))}`);
    if (err.$metadata?.requestId) console.error(`requestId: ${err.$metadata.requestId}`);
    process.exitCode = 1;
  }
}
