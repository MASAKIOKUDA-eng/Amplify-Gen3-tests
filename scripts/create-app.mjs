// @ts-check
// Git 連携なし（手動アップロード）のアプリを作る。既定は dry-run で、--apply で実行する。
import { CreateAppCommand } from "@aws-sdk/client-amplifygen3";
import { createClient, send } from "./lib/aws.mjs";
import { readArgs, requireName, requireRoleArn, run } from "./lib/cli.mjs";
import { show } from "./lib/redact.mjs";
import { buildCreateApp } from "./lib/requests.mjs";

const usage = `使い方:
  npm run app:create -- --app <アプリ名> --role-arn <環境のIAMロールARN> [--with-backend] [--region us-east-1] [--apply]

  --with-backend  バックエンド（データベースと認証）を付ける。マイグレーションは既定で migrations/ を読む
  --apply         実際に作る。付けないときは送る内容を表示するだけ`;

await run(usage, async () => {
  const args = readArgs({
    app: { type: "string" },
    "role-arn": { type: "string" },
    "with-backend": { type: "boolean", default: false },
  });
  const input = buildCreateApp({
    appName: requireName(args.app, "--app"),
    roleArn: requireRoleArn(args["role-arn"], "--role-arn"),
    withBackend: args["with-backend"],
  });
  const { client } = args.apply ? createClient(args.region) : { client: null };
  const res = await send(client, new CreateAppCommand(input), Boolean(args.apply));
  if (res) show("作成しました", res);
});
