// @ts-check
// フォルダを .zip にまとめてアップロードし、デプロイする。
//   1. フォルダを zip にする（.env などの秘密ファイルがあれば止める）
//   2. CreateSourceUpload で署名付き URL をもらう
//   3. 署名付き URL に PUT する
//   4. CreateDeployment でデプロイし、GetDeployment で終わるまで待つ
import { CreateDeploymentCommand, CreateSourceUploadCommand, GetDeploymentCommand } from "@aws-sdk/client-amplifygen3";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { createClient, send } from "./lib/aws.mjs";
import { readArgs, requireName, requireOneOf, run } from "./lib/cli.mjs";
import { show } from "./lib/redact.mjs";
import { buildCreateDeployment } from "./lib/requests.mjs";
import { putZip } from "./lib/upload.mjs";
import { sha256, zipDirectory } from "./lib/zip.mjs";

const usage = `使い方:
  npm run deploy -- --app <アプリ名> --env <環境名> --dir <フォルダ> [--type prebuilt|source]
                    [--digest-format base64|hex] [--description <説明>] [--region us-east-1] [--apply]

  --type prebuilt  ビルド済みの静的ファイルをそのまま出す（既定。app/public 向け）
  --type source    ソースコードを出し、Amplify 側でビルドする（バックエンドのマイグレーションを含むとき）
  --digest-format  CreateSourceUpload に渡すダイジェストの形式（既定 base64。docs/verification-status.md を参照）`;

const TERMINAL = new Set(["SUCCEEDED", "FAILED", "EXPIRED", "CANCELLED"]);

await run(usage, async () => {
  const args = readArgs({
    app: { type: "string" },
    env: { type: "string" },
    dir: { type: "string" },
    type: { type: "string", default: "prebuilt" },
    "digest-format": { type: "string", default: "base64" },
    description: { type: "string" },
    "result-file": { type: "string" },
  });
  const appName = requireName(args.app, "--app");
  const envName = requireName(args.env, "--env");
  const sourceType = requireOneOf(args.type, ["prebuilt", "source"], "--type") === "prebuilt" ? "PREBUILT_ARTIFACT" : "SOURCE_CODE";
  const digestFormat = requireOneOf(args["digest-format"], ["base64", "hex"], "--digest-format");
  if (!args.dir) throw new Error("--dir を指定してください");
  const description = args.description?.slice(0, 200);

  const dir = resolve(args.dir);
  const { zip, files } = zipDirectory(dir);
  const digest = sha256(zip);
  console.log(`zip: ${files.length} ファイル、${zip.length} バイト、sha256=${digest.hex}`);
  for (const f of files.slice(0, 20)) console.log(`  ${f}`);
  if (files.length > 20) console.log(`  …ほか ${files.length - 20} ファイル`);

  const apply = Boolean(args.apply);
  const { client } = apply ? createClient(args.region) : { client: null };

  const upload = await send(
    client,
    new CreateSourceUploadCommand({ ZipUpload: { Digest: digestFormat === "base64" ? digest.base64 : digest.hex } }),
    apply,
  );
  const sourceUploadId = upload?.SourceUploadId ?? "<SourceUploadId>";
  if (upload) {
    await putZip(upload.ZipUpload.UploadUrl, zip, digest);
    console.log(`アップロードしました（SourceUploadId: ${sourceUploadId}）`);
  }

  const deployment = await send(
    client,
    new CreateDeploymentCommand(buildCreateDeployment({ appName, envName, sourceUploadId, sourceType, description })),
    apply,
  );
  if (!deployment || !client) return;

  console.log(`デプロイを開始しました: ${deployment.DeploymentId}（${deployment.Status}）`);
  const started = Date.now();
  let status = deployment.Status;
  while (!TERMINAL.has(status)) {
    if (Date.now() - started > 30 * 60 * 1000) throw new Error("30分待っても終わりませんでした。npm run status で確認してください");
    await sleep(10_000);
    const d = await client.send(
      new GetDeploymentCommand({ AppName: appName, EnvironmentName: envName, DeploymentId: deployment.DeploymentId }),
    );
    if (d.Status !== status) console.log(`  ${new Date().toISOString()} ${d.Status}`);
    status = d.Status;
    if (TERMINAL.has(status)) {
      const seconds = Math.round((Date.now() - started) / 1000);
      show("デプロイの結果", { Status: d.Status, Seconds: seconds, DomainName: d.DomainName, Aliases: d.Aliases });
      if (args["result-file"]) {
        const urls = (d.Aliases ?? []).map((a) => a.Url).filter(Boolean);
        writeFileSync(args["result-file"], JSON.stringify({ deploymentId: deployment.DeploymentId, status, seconds, urls }) + "\n");
      }
    }
  }
  if (status !== "SUCCEEDED") process.exitCode = 1;
});
