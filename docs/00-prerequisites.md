# 0. 準備

この章では、ハンズオンを安全に進めるための準備をします。2章以降は AWS の費用がかかるので、予算アラートを先に設定します。

## 0-1. Node.js と依存パッケージ

```bash
node --version
```

22.12 以上であることを確かめてから、依存パッケージを入れます。`npm install` ではなく `npm ci` を使い、`package-lock.json` に書かれたバージョンだけを入れます。

```bash
npm ci
```

```bash
npm run check
```

## 0-2. 認証は IAM Identity Center で

長期のアクセスキー（`AKIA` で始まるもの）は作りません。IAM Identity Center のユーザでログインし、一時的な認証情報を使います。

```bash
aws configure sso --profile amplify-handson
```

```bash
aws sso login --profile amplify-handson
```

```bash
export AWS_PROFILE=amplify-handson
```

```bash
export AWS_REGION=us-east-1
```

リージョンは、Amplify Gen 3 が使えるリージョンを公式ドキュメントで確認して選んでください（この教材では確認できていません）。スクリプトはリージョンが指定されていないと止まります。意図しないリージョンにリソースを作らないためです。

## 0-3. 予算アラート

ハンズオンの前に、AWS Budgets で月の予算とメール通知を設定しておくことをおすすめします。Amplify Gen 3 の料金はプラン制（API に `BASIC` と `PRO` のプランが出てきます）ですが、料金の詳細はこの教材では確認できていません。公式の料金ページを必ず確認してください。

## 0-4. 操作する人の権限

[iam/handson-operator-policy.json](../iam/handson-operator-policy.json) は、このハンズオンのスクリプトが呼ぶ操作だけを許可するポリシーのひな形です。`REPLACE_WITH_REGION` と `REPLACE_WITH_ACCOUNT_ID` を置き換えて、Identity Center の許可セットに付けます。

:warning: IAM のアクション名は、API の操作名と同じ（`amplifygen3:CreateApp` など）と仮定して書いています。[Service Authorization Reference](https://docs.aws.amazon.com/service-authorization/latest/reference/list_amplifygen3.html) で実際のアクション名を確認してから使ってください。足りない権限があれば、エラーに出たアクションだけを足します。`amplifygen3:*` で済ませないでください。

## 0-5. 環境の IAM ロール

Amplify Gen 3 の環境（Environment）は、IAM ロールを1つ持ちます（`ExecutionRoleArn` / `EnvironmentRoleArn`）。アプリを作るときに必須です。

- 権限モード（`PermissionMode`）は `SCOPED`（既定）と `FULL` があります。このハンズオンでは **`SCOPED` だけを使います**
- ロールの信頼ポリシー（どのサービスがロールを引き受けるか）は、この教材では確認できていません。**マネジメントコンソールでアプリを作るときに作られるロールを使うか、公式ドキュメントの手順で作ってください**
- ロールの名前は `amplify-gen3-handson-env` にしておくと、0-4 のポリシー（`iam:PassRole` の対象）とそろいます

作ったロールの ARN を控えておきます。

```bash
export ENV_ROLE_ARN=arn:aws:iam::<アカウントID>:role/amplify-gen3-handson-env
```

ARN にはアカウント ID が入ります。スクリーンショットやブログに載せるときは伏せてください。

## 0-6. つながるか確かめる

```bash
npm run apps:list
```

`<リージョン> のアプリ: 0 個` と出れば、認証とリージョンの設定ができています。`AccessDeniedException` が出たら 0-4 の権限を、`UnrecognizedClientException` などが出たら 0-2 のログインを見直します。

次は [1. API を眺める](01-explore-api.md) です。
