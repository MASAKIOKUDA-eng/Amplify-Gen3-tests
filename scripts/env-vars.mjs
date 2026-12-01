// @ts-check
// 環境変数の一覧・設定・削除。
// 秘密の値はコマンドライン引数で渡さない（シェルの履歴やプロセス一覧に残るため）。
// --value-from-env <変数名> で、手元の環境変数から読み込む。
import {
  DeleteEnvironmentVariablesCommand,
  ListEnvironmentVariablesCommand,
  PutEnvironmentVariablesCommand,
} from "@aws-sdk/client-amplifygen3";
import { createClient, send } from "./lib/aws.mjs";
import { readArgs, requireEnvKey, requireName, requireOneOf, run, UsageError } from "./lib/cli.mjs";
import { redact } from "./lib/redact.mjs";
import { buildPutEnvironmentVariable } from "./lib/requests.mjs";

const usage = `使い方:
  npm run env:vars -- list   --app <アプリ名> --env <環境名>
  npm run env:vars -- put    --app <アプリ名> --env <環境名> --key <キー> --value <値>
                             [--scope BUILD|RUNTIME|ALL|BACKEND] [--apply]
  npm run env:vars -- put    --app <アプリ名> --env <環境名> --key <キー> --value-from-env <手元の変数名> --sensitive
                             [--scope ...] [--apply]
  npm run env:vars -- delete --app <アプリ名> --env <環境名> --key <キー> [--apply]

  --sensitive の値は --value では受け付けません（--value-from-env を使います）`;

await run(usage, async () => {
  const [action, ...rest] = process.argv.slice(2);
  const act = requireOneOf(action, ["list", "put", "delete"], "最初の引数");
  const args = readArgs(
    {
      app: { type: "string" },
      env: { type: "string" },
      key: { type: "string" },
      value: { type: "string" },
      "value-from-env": { type: "string" },
      sensitive: { type: "boolean", default: false },
      scope: { type: "string", default: "ALL" },
    },
    rest,
  );
  const appName = requireName(args.app, "--app");
  const envName = requireName(args.env, "--env");

  if (act === "list") {
    const { client } = createClient(args.region);
    const res = await client.send(new ListEnvironmentVariablesCommand({ AppName: appName, EnvironmentName: envName }));
    for (const v of /** @type {any[]} */ (redact(res.EnvironmentVariables ?? []))) {
      console.log(`${v.Key}\t${v.Type}\t${v.Scope ?? ""}\t${v.Value ?? ""}`);
    }
    return;
  }

  const key = requireEnvKey(args.key);
  const { client } = args.apply ? createClient(args.region) : { client: null };

  if (act === "delete") {
    await send(client, new DeleteEnvironmentVariablesCommand({ AppName: appName, EnvironmentName: envName, Keys: [key] }), Boolean(args.apply));
    return;
  }

  if (args.sensitive && args.value !== undefined) {
    throw new UsageError("秘密の値を --value で渡さないでください。--value-from-env を使います");
  }
  let value = args.value;
  if (args["value-from-env"]) {
    value = process.env[args["value-from-env"]];
    if (!value) throw new UsageError(`手元の環境変数 ${args["value-from-env"]} が空です`);
  }
  if (value === undefined) throw new UsageError("--value か --value-from-env を指定してください");

  const input = buildPutEnvironmentVariable({
    appName,
    envName,
    key,
    value,
    sensitive: Boolean(args.sensitive),
    scope: requireOneOf(args.scope, ["BUILD", "RUNTIME", "ALL", "BACKEND"], "--scope"),
  });
  await send(client, new PutEnvironmentVariablesCommand(input), Boolean(args.apply));
});
