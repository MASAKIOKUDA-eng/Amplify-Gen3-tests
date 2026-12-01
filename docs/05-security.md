# 5. セキュリティ

Amplify Gen 3 の API には、公開前の環境を守る仕組みや、秘密の値を扱う仕組みが入っています。この章では、ハンズオンで試せるものと、本番で設定しておきたいものを整理します。

## 5-1. 守るものと仕組みの対応

| 守りたいもの | 仕組み（API） | このリポジトリでの扱い |
|---|---|---|
| staging やプレビューの URL | アクセス制御（`EnableAccessControl`）。OIDC か IAM Identity Center でログインしたユーザだけに見せる | `npm run access` |
| API キーやトークン | 環境変数の `Type: SENSITIVE`、スコープ（`BUILD` / `RUNTIME` / `ALL` / `BACKEND`） | `npm run env:vars`（値は手元の環境変数から読む） |
| 環境が触れる AWS リソース | 環境ごとの IAM ロールと権限モード（`SCOPED` / `FULL`） | 常に `SCOPED` |
| 外部からの攻撃 | AWS WAF の Web ACL を関連付け、ログを CloudWatch Logs や S3 に出す | 手順のみ（5-5） |
| フォークからの PR | フォークの PR は、コミットごとに `AcceptForkPullRequestDeployment` で許可するまでプレビューに出ない | Git 連携のときに確認 |
| ネットワーク | VPC へのネットワークコネクタ（ビルド用と実行用を分けられる） | 対象外 |

## 5-2. staging にアクセス制御をかける

アクセス制御には、先にアプリへ ID プロバイダ（`PutIdentityProviderConfig`、OIDC）を設定するか、IAM Identity Center を使う設定が必要です。OIDC のクライアントシークレットはチャットやリポジトリに貼らず、コンソールか、手元の環境変数から渡してください。

```bash
npm run access -- enable --app todo-handson --env staging --claim-key email --claim-op ENDS_WITH --claim-value @example.com
```

dry-run の内容を確かめてから `--apply` を付けます。`--scope NON_ACTIVE_DEPLOYMENTS` にすると、今の版は公開したまま、それ以外のデプロイ（切り替え前の版など）だけを守れます。

```bash
npm run access -- show --app todo-handson --env staging
```

## 5-3. 秘密の値を環境変数に入れる

秘密の値はコマンドライン引数で渡しません。シェルの履歴やプロセスの一覧に残るためです。手元の環境変数に入れてから、その名前を渡します。

```bash
read -rs API_TOKEN && export API_TOKEN
```

```bash
npm run env:vars -- put --app todo-handson --env staging --key API_TOKEN --value-from-env API_TOKEN --sensitive --scope RUNTIME --apply
```

```bash
npm run env:vars -- list --app todo-handson --env staging
```

一覧では、SENSITIVE な値は伏せて表示されます。スコープは必要な場面だけに絞ります（ビルドで使わない値を `ALL` にしない）。

## 5-4. 権限モードは SCOPED に

環境の IAM ロールの権限モードは `SCOPED`（既定）と `FULL` があります。API の説明は「既定は SCOPED」までで、それぞれで何が許されるかは確認できていません。このリポジトリのスクリプトは、常に `SCOPED` を明示して送ります。`FULL` が必要になったときは、理由を記録し、対象の環境だけで使ってください。

## 5-5. 本番で設定しておきたいこと

- AWS WAF の Web ACL を関連付け、ブロックしたリクエストのログ（`Scope: BLOCKED_ONLY`）を CloudWatch Logs に出す
- アクセスログを CloudWatch Logs か S3 に出す（サンプリング率を決める）
- 独自ドメインは Route 53 で管理し、DNS の検証レコードを残したままにしない
- バックエンドの `BackupRetentionDays` を、復元したい期間に合わせる
- `ListPlanViolations` の権限は絞る（API の説明に「許可すると、全リージョンのプロジェクト名が見える」とある）

## 5-6. このリポジトリ自体の対策

- 依存は SDK だけ。バージョンを固定し、`npm ci` と `ignore-scripts` で入れる
- CI は `contents: read` だけで動き、外部のアクションはコミット SHA で固定。Dependabot で更新する
- スクリプトは名前や ARN の形式を確かめてから API に渡し、エラーではスタックトレースを出さない
- zip には `.env`、鍵、`credentials` を入れず、シンボリックリンクをたどらない。署名付き URL は AWS のドメインで https のときだけ使う

次は [6. 後片付け](06-cleanup.md) です。
