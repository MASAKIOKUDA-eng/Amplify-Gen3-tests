// @ts-check
// 追加の環境（例: staging）を作る。既定は dry-run で、--apply で実行する。
import { CreateEnvironmentCommand } from "@aws-sdk/client-amplifygen3";
import { createClient, send } from "./lib/aws.mjs";
import { readArgs, requireName, requireOneOf, requireRoleArn, run } from "./lib/cli.mjs";
import { show } from "./lib/redact.mjs";
import { buildCreateEnvironment, ROLLOUT_PRESETS } from "./lib/requests.mjs";

const usage = `使い方:
  npm run env:create -- --app <アプリ名> --env <環境名> --role-arn <環境のIAMロールARN>
                        [--preset <段階的リリースの設定>] [--skew-protection on|off] [--region us-east-1] [--apply]

  --preset  ${ROLLOUT_PRESETS.join(" / ")}`;

await run(usage, async () => {
  const args = readArgs({
    app: { type: "string" },
    env: { type: "string" },
    "role-arn": { type: "string" },
    preset: { type: "string" },
    "skew-protection": { type: "string" },
  });
  const input = buildCreateEnvironment({
    appName: requireName(args.app, "--app"),
    envName: requireName(args.env, "--env"),
    roleArn: requireRoleArn(args["role-arn"], "--role-arn"),
    preset: args.preset ? requireOneOf(args.preset, ROLLOUT_PRESETS, "--preset") : undefined,
    skewProtection:
      args["skew-protection"] === undefined
        ? undefined
        : requireOneOf(args["skew-protection"], ["on", "off"], "--skew-protection") === "on",
  });
  const { client } = args.apply ? createClient(args.region) : { client: null };
  const res = await send(client, new CreateEnvironmentCommand(input), Boolean(args.apply));
  if (res) show("作成しました", res);
});
