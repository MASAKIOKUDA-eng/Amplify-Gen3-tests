# 7. GitHub Actions で実際に動かす（OIDC）

手元に AWS の認証情報を置かずに、GitHub Actions からハンズオンを実際の AWS アカウントで動かします。アクセスキーは作りません。

```mermaid
flowchart LR
  GH["GitHub Actions<br>environment: aws-verify<br>（承認者を設定）"] -- "OIDC トークン" --> STS["AWS STS"]
  STS -- "1時間の一時的な認証情報" --> Role["amplify-gen3-handson-github-verify<br>amplifygen3:*（1リージョンだけ）<br>iam:PassRole（環境ロールだけ）"]
  Role --> API["Amplify Gen 3 API"]
  API -- "引き受ける" --> EnvRole["amplify-gen3-handson-env<br>（権限なしから始める）"]
```

## 7-1. スタックを作る（AWS マネジメントコンソール）

1. CloudFormation のコンソールを開き、リージョンを **us-east-1** にする
2. 「スタックの作成」→「新しいリソースを使用」→「テンプレートファイルのアップロード」で `infra/verify-role.yaml` を選ぶ
3. スタック名は `amplify-gen3-handson-verify`
4. パラメータ
   - `ExistingOidcProviderArn`：IAM →「ID プロバイダ」に `token.actions.githubusercontent.com` が**既にあれば**その ARN。なければ空欄（1アカウントに1つしか作れないため）
   - そのほかは既定のまま
5. 「IAM リソースが作成される場合があることを承認します」にチェックして作成
6. 「出力」タブの `VerifyRoleArn` と `EnvironmentRoleArn` を控える

CLI で作る場合は次のとおりです。

```bash
aws cloudformation deploy --template-file infra/verify-role.yaml --stack-name amplify-gen3-handson-verify --capabilities CAPABILITY_NAMED_IAM --region us-east-1
```

## 7-2. GitHub に Environment と変数を登録する

1. リポジトリの Settings → Environments → New environment で `aws-verify` を作る
2. **Required reviewers に自分を入れる**（実行のたびに承認が要るようにする）
3. Deployment branches and tags は「Selected branches」にし、検証に使うブランチだけを許可する
4. 同じ画面の Environment variables に登録する（秘密の値ではないので Variables で構いません）

| 変数 | 値 |
|---|---|
| `AWS_VERIFY_ROLE_ARN` | スタックの出力 `VerifyRoleArn` |
| `AMPLIFY_ENV_ROLE_ARN` | スタックの出力 `EnvironmentRoleArn` |

## 7-3. 実行する

Actions → `verify` → Run workflow で、ブランチと `scenario` を選びます。

| scenario | やること |
|---|---|
| `smoke` | 認証と `ListApps` だけ。最初はこれで、OIDC とリージョンを確かめる |
| `deploy` | アプリ作成 → v1 をデプロイ → URL で v1 が返るか確認 → 削除 |
| `rollout` | `deploy` に加えて、staging の作成と、v2 のカナリーでのリリース |

アプリ名は `verify-<実行ID>` で、最後に必ず削除します（`keep_app` を true にしたときを除く）。

## 7-4. ログの扱い

このリポジトリは公開なので、Actions のログも公開されます。

- アカウント ID は、`configure-aws-credentials` とスクリプトの両方で伏せる
- API キー、署名付き URL、SENSITIVE な値はスクリプトが伏せる
- デプロイした URL はログに出る。検証用のアプリは最後に削除する

## 7-5. よくある失敗

| エラー | 対応 |
|---|---|
| `Not authorized to perform sts:AssumeRoleWithWebIdentity` | Environment 名が `aws-verify` か、スタックの `GitHubRepository` が合っているか |
| `RoleNotAssumableException` | 環境ロールの信頼ポリシーのサービスプリンシパルが違う。スタックの `EnvironmentRoleServicePrincipals` を直して更新する |
| `AccessDeniedException`（デプロイ中） | 環境ロールに足りない権限。エラーに出たアクションだけを足す |

## 7-6. 後片付け

```bash
aws cloudformation delete-stack --stack-name amplify-gen3-handson-verify --region us-east-1
```

Environment `aws-verify` と、その変数も削除します。
