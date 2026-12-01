// @ts-check
// アプリ、環境、エイリアス（URL）、直近のデプロイを表示する（読み取りだけ）。
import {
  GetAppCommand,
  ListAliasesCommand,
  ListDeploymentsForEnvironmentCommand,
  ListEnvironmentsCommand,
} from "@aws-sdk/client-amplifygen3";
import { createClient } from "./lib/aws.mjs";
import { readArgs, requireName, run } from "./lib/cli.mjs";
import { show } from "./lib/redact.mjs";

const usage = `使い方:
  npm run status -- --app <アプリ名> [--region us-east-1]`;

await run(usage, async () => {
  const args = readArgs({ app: { type: "string" } });
  const appName = requireName(args.app, "--app");
  const { client } = createClient(args.region);

  const app = await client.send(new GetAppCommand({ AppName: appName }));
  show("アプリ", { AppName: app.AppName, SourceConfig: app.SourceConfig, Web: app.Web, Backend: app.Backend });

  const envs = await client.send(new ListEnvironmentsCommand({ AppName: appName }));
  for (const env of envs.Environments ?? []) {
    console.log(`\n## 環境 ${env.EnvironmentName}（${env.Type}）`);
    const aliases = await client.send(new ListAliasesCommand({ AppName: appName, EnvironmentName: env.EnvironmentName }));
    for (const a of aliases.Aliases ?? []) {
      const routing = (a.RoutingConfig ?? []).map((r) => `${r.DeploymentId}:${r.Weight}%`).join(", ");
      console.log(`  エイリアス ${a.AliasName}（${a.Type}） ${a.Url ?? ""}  [${routing}]`);
    }
    const deps = await client.send(
      new ListDeploymentsForEnvironmentCommand({ AppName: appName, EnvironmentName: env.EnvironmentName, MaxResults: 5 }),
    );
    for (const d of deps.Deployments ?? []) {
      console.log(`  デプロイ ${d.DeploymentId}  ${d.Status}  ${d.Description ?? ""}`);
    }
  }
});
