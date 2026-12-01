// @ts-check
// アクセス制御：環境の URL を、ログインしたユーザだけが開けるようにする。
// 事前にアプリへ ID プロバイダ（OIDC または IAM Identity Center）を設定しておく必要がある（docs/05-security.md）。
import { DisableAccessControlCommand, EnableAccessControlCommand, GetAccessControlCommand } from "@aws-sdk/client-amplifygen3";
import { randomUUID } from "node:crypto";
import { createClient, send } from "./lib/aws.mjs";
import { readArgs, requireName, requireOneOf, run, UsageError } from "./lib/cli.mjs";
import { show } from "./lib/redact.mjs";
import { buildEnableAccessControl } from "./lib/requests.mjs";

const usage = `使い方:
  npm run access -- show    --app <アプリ名> --env <環境名>
  npm run access -- enable  --app <アプリ名> --env <環境名> [--scope ALL_DEPLOYMENTS|NON_ACTIVE_DEPLOYMENTS]
                            [--claim-key email --claim-op ENDS_WITH --claim-value @example.com] [--apply]
  npm run access -- disable --app <アプリ名> --env <環境名> [--apply]`;

await run(usage, async () => {
  const [action, ...rest] = process.argv.slice(2);
  const act = requireOneOf(action, ["show", "enable", "disable"], "最初の引数");
  const args = readArgs(
    {
      app: { type: "string" },
      env: { type: "string" },
      scope: { type: "string", default: "ALL_DEPLOYMENTS" },
      "claim-key": { type: "string" },
      "claim-op": { type: "string", default: "EQUALS" },
      "claim-value": { type: "string" },
    },
    rest,
  );
  const appName = requireName(args.app, "--app");
  const envName = requireName(args.env, "--env");

  if (act === "show") {
    const { client } = createClient(args.region);
    show("アクセス制御", await client.send(new GetAccessControlCommand({ AppName: appName, EnvironmentName: envName })));
    return;
  }

  const { client } = args.apply ? createClient(args.region) : { client: null };
  if (act === "disable") {
    await send(client, new DisableAccessControlCommand({ AppName: appName, EnvironmentName: envName }), Boolean(args.apply));
    return;
  }

  let claim;
  if (args["claim-key"] || args["claim-value"]) {
    if (!args["claim-key"] || !args["claim-value"]) throw new UsageError("--claim-key と --claim-value は両方指定してください");
    claim = {
      key: args["claim-key"],
      operator: requireOneOf(args["claim-op"], ["EQUALS", "CONTAINS", "BEGINS_WITH", "ENDS_WITH"], "--claim-op"),
      value: args["claim-value"],
    };
  }
  const input = {
    ...buildEnableAccessControl({
      appName,
      envName,
      scope: requireOneOf(args.scope, ["ALL_DEPLOYMENTS", "NON_ACTIVE_DEPLOYMENTS"], "--scope"),
      claim,
    }),
    ClientToken: randomUUID(),
  };
  const res = await send(client, new EnableAccessControlCommand(input), Boolean(args.apply));
  if (res) show("結果", res);
});
