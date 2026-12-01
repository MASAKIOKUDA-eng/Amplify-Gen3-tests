// @ts-check
// Amplify Gen 3 のクライアントを作り、コマンドを「確認だけ（dry-run）」か「実行（--apply）」で送る。
import { AmplifyGen3Client } from "@aws-sdk/client-amplifygen3";
import { REGION_PATTERN, UsageError } from "./cli.mjs";
import { show } from "./redact.mjs";

/**
 * リージョンを決める。--region、AWS_REGION、AWS_DEFAULT_REGION の順。
 * どれもなければエラーにする（意図しないリージョンに作らないため）。
 * @param {string | undefined} fromArgs
 * @returns {string}
 */
export function resolveRegion(fromArgs) {
  const region = fromArgs ?? process.env.AWS_REGION ?? process.env.AWS_DEFAULT_REGION;
  if (!region) {
    throw new UsageError("リージョンを --region か AWS_REGION で指定してください（例: us-east-1）");
  }
  if (!REGION_PATTERN.test(region)) throw new UsageError(`リージョン名の形式が正しくありません: ${region}`);
  return region;
}

/**
 * 長期のアクセスキー（AKIA で始まる）が環境変数に入っていたら警告する。
 * このハンズオンでは IAM Identity Center（aws sso login）の一時的な認証情報を使う。
 */
export function warnLongTermKeys() {
  const id = process.env.AWS_ACCESS_KEY_ID ?? "";
  if (id.startsWith("AKIA")) {
    console.warn(
      "警告: 長期のアクセスキーが環境変数に設定されています。IAM Identity Center の一時的な認証情報（aws sso login）をおすすめします。",
    );
  }
}

/**
 * @param {string | undefined} regionArg
 */
export function createClient(regionArg) {
  warnLongTermKeys();
  const region = resolveRegion(regionArg);
  // 認証情報は SDK の既定の順序（環境変数 → AWS_PROFILE の SSO 設定 → …）で読む。コードには書かない。
  return { client: new AmplifyGen3Client({ region, maxAttempts: 3 }), region };
}

/**
 * 変更系の API を送る。apply が false なら、送る内容を表示するだけで AWS には何も送らない。
 * @template {import("@smithy/types").Command<any, any, any, any, any>} C
 * @param {AmplifyGen3Client | null} client
 * @param {C} command
 * @param {boolean} apply
 * @returns {Promise<any>}
 */
export async function send(client, command, apply) {
  const name = command.constructor.name.replace(/Command$/, "");
  if (!apply) {
    show(`dry-run: ${name}（--apply を付けると実行します）`, command.input);
    return undefined;
  }
  if (!client) throw new Error("client がありません");
  show(`実行: ${name}`, command.input);
  return client.send(command);
}

