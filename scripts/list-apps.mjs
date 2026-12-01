// @ts-check
// アプリの一覧を表示する（読み取りだけ）。認証情報とリージョンの確認にも使う。
import { paginateListApps } from "@aws-sdk/client-amplifygen3";
import { createClient } from "./lib/aws.mjs";
import { readArgs, run } from "./lib/cli.mjs";

const usage = `使い方:
  npm run apps:list -- --region us-east-1`;

await run(usage, async () => {
  const args = readArgs({});
  const { client, region } = createClient(args.region);
  let count = 0;
  for await (const page of paginateListApps({ client }, {})) {
    for (const app of page.Apps ?? []) {
      count++;
      const source = app.SourceConfig?.GitHubSource
        ? "GitHub"
        : app.SourceConfig?.GitLabSource
          ? "GitLab"
          : "手動アップロード";
      console.log(`${app.AppName}\t${source}\t${app.CreatedAt?.toISOString() ?? ""}`);
    }
  }
  console.log(`\n${region} のアプリ: ${count} 個`);
});
