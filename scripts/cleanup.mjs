// @ts-check
// 後片付け：アプリを削除する。バックエンドのデータも消える。
// 取り違えを防ぐため、--confirm にもう一度アプリ名を入れ、ハンズオンのタグが付いたアプリだけを消す。
import { DeleteAppCommand, GetAppCommand, ListTagsForResourceCommand } from "@aws-sdk/client-amplifygen3";
import { createClient, send } from "./lib/aws.mjs";
import { readArgs, requireName, run, UsageError } from "./lib/cli.mjs";
import { HANDSON_TAGS } from "./lib/requests.mjs";

const usage = `使い方:
  npm run cleanup -- --app <アプリ名> --confirm <アプリ名をもう一度> [--region us-east-1] [--apply]`;

await run(usage, async () => {
  const args = readArgs({ app: { type: "string" }, confirm: { type: "string" } });
  const appName = requireName(args.app, "--app");
  if (args.confirm !== appName) throw new UsageError("--confirm に同じアプリ名を入れてください");

  const { client } = createClient(args.region);
  const app = await client.send(new GetAppCommand({ AppName: appName }));
  const tags = await client.send(new ListTagsForResourceCommand({ resourceArn: app.AppArn }));
  if (tags.Tags?.project !== HANDSON_TAGS.project) {
    throw new UsageError(`タグ project=${HANDSON_TAGS.project} が付いていないアプリは、このスクリプトでは消しません`);
  }
  await send(client, new DeleteAppCommand({ AppName: appName }), Boolean(args.apply));
  if (args.apply) console.log("削除を受け付けました。npm run apps:list で消えたことを確認してください");
});
