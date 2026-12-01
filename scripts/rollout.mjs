// @ts-check
// 段階的なリリース：エイリアスの向き先を新しいデプロイに少しずつ切り替える／取り消す。
import { CancelGradualRolloutCommand, GetAliasCommand, UpdateAliasRoutingCommand } from "@aws-sdk/client-amplifygen3";
import { createClient, send } from "./lib/aws.mjs";
import { readArgs, requireName, requireOneOf, run, UsageError } from "./lib/cli.mjs";
import { show } from "./lib/redact.mjs";
import { buildUpdateAliasRouting, ROLLOUT_PRESETS } from "./lib/requests.mjs";

const usage = `使い方:
  npm run rollout -- show   --app <アプリ名> --env <環境名> --alias <エイリアス名>
  npm run rollout -- start  --app <アプリ名> --env <環境名> --alias <エイリアス名> --to <デプロイID>
                            [--preset CANARY_10_PERCENT_5_MINUTES] [--apply]
  npm run rollout -- cancel --app <アプリ名> --env <環境名> --alias <エイリアス名> [--apply]`;

await run(usage, async () => {
  const [action, ...rest] = process.argv.slice(2);
  const act = requireOneOf(action, ["show", "start", "cancel"], "最初の引数");
  const args = readArgs(
    {
      app: { type: "string" },
      env: { type: "string" },
      alias: { type: "string" },
      to: { type: "string" },
      preset: { type: "string", default: "CANARY_10_PERCENT_5_MINUTES" },
    },
    rest,
  );
  const appName = requireName(args.app, "--app");
  const envName = requireName(args.env, "--env");
  const alias = requireName(args.alias, "--alias");

  if (act === "show") {
    const { client } = createClient(args.region);
    const a = await client.send(new GetAliasCommand({ AppName: appName, EnvironmentName: envName, AliasName: alias }));
    show("エイリアス", { Url: a.Url, RoutingConfig: a.RoutingConfig, GradualRolloutState: a.GradualRolloutState });
    return;
  }

  const { client } = args.apply ? createClient(args.region) : { client: null };
  if (act === "cancel") {
    await send(client, new CancelGradualRolloutCommand({ AppName: appName, EnvironmentName: envName, AliasName: alias }), Boolean(args.apply));
    return;
  }

  if (!args.to || !/^[A-Za-z0-9-]{1,128}$/.test(args.to)) throw new UsageError("--to にデプロイ ID を指定してください");
  const input = buildUpdateAliasRouting({
    appName,
    envName,
    alias,
    deploymentId: args.to,
    preset: requireOneOf(args.preset, ROLLOUT_PRESETS, "--preset"),
  });
  const res = await send(client, new UpdateAliasRoutingCommand(input), Boolean(args.apply));
  if (res) show("切り替えの予定", res.GradualRolloutState);
});
