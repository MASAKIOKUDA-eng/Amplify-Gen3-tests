# 4. バックエンド（API から読み取れる範囲）

:warning: **この章は、API の定義から読み取れることをまとめたものです。手順は実環境で確認していません。** データベースの種類、マイグレーションのファイルの書き方、フロントエンドからバックエンドを呼ぶ方法（クライアントライブラリ）は、この教材では確認できていません。公式ドキュメントで確かめてから進めてください。

## 4-1. API から読み取れるバックエンドの姿

```mermaid
flowchart LR
  App["App<br>Backend: { MigrationsDirectory }"] --> Env["Environment<br>Backend: { Auth, Database }"]
  Env --> B1["Branch: production<br>DB 接続先 / BCU / バックアップ"]
  Env --> B2["Branch: production-<時刻><br>（復元で作られる）"]
  B1 -. "RestoreBranch" .-> B2
  Dep["Deployment"] -- "PublishableKey" --> B1
```

| 項目 | API の説明から読み取れること |
|---|---|
| 付け方 | `CreateApp` の `Backend` に空の構造（`{}`）を渡すと、既定の設定でバックエンドが付く。`DeleteBackendFromApp` で外すとデータは消える |
| マイグレーション | ソースの中の `MigrationsDirectory`（既定 `migrations`）を読む。データベースのログに、マイグレーションのメッセージが出る |
| データベースの容量 | 環境ごとに `MaxBackendCapacityUnits`（1〜256）と `BackupRetentionDays`（1〜35）。プランの上限を超えると、次のデプロイが失敗する |
| 使用量 | 月ごとの BCU 時間（`MonthlyBackendCapacityUnitHours`）。Basic プランだけにバックエンドごとの月の上限がある |
| 一時停止と再開 | 上限に達すると `PAUSED` になり、`ResumeBackend` でスナップショットから戻す |
| 認証 | 環境の `Auth` に JSON の設定を渡す。秘密の値は `${env:NAME}` で BACKEND スコープの環境変数を参照する |
| ブランチ | データベースと認証の単位。本番のブランチは `RestoreBranch` で、指定した時刻の状態を別のブランチ（`production-<エポック秒>`）に復元できる |
| 公開キー | バックエンドのあるアプリのデプロイは、ブランチの publishable key を使う。`CREATE_NEW` で作り直し、古いキーは `RevokeApiKey` で無効にする |
| 連携 | Amazon S3、Amazon Aurora DSQL、Amazon Bedrock、カスタムの連携を環境につなぎ、環境変数として渡す |

## 4-2. 試すとき（未検証の手順）

バックエンド付きのアプリを作ります。

```bash
npm run app:create -- --app todo-backend --role-arn "$ENV_ROLE_ARN" --with-backend --apply
```

マイグレーションを含めてデプロイするので、`app/` 全体をソースコード（`--type source`）として送ります。`app/migrations/0001_create_tasks.sql` は、多くのデータベースで通る SQL だけで書いた例です。

```bash
npm run deploy -- --app todo-backend --env production --dir app --type source --apply
```

:warning: 静的サイトだけのフォルダ（`app/public`）をソースコードとして送ったときに、ビルドの設定（`Web.BuildConfig`）が必要かどうかは確認できていません。失敗したら、デプロイのログと公式ドキュメントを確認してください。

## 4-3. 気をつけること

- **復元は本番を書き換えません。** 新しいブランチができるだけなので、データを戻すには、接続先を切り替えるか、データを移す作業が要ります
- **ブランチの接続情報（ホスト、ユーザ名）は秘密に準じて扱います。** `GetBranch` の結果をそのままブログや Issue に貼らないでください
- **公開キー（publishable key）はフロントエンドに入る前提のキーです。** それでも、作り直したら古いキーは `RevokeApiKey` で無効にします
- `GetApiKey` はキーの値そのものを返します。スクリプトでは使っていません。使うときはログに出さないでください

次は [5. セキュリティ](05-security.md) です。
