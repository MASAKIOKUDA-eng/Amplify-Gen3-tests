# Amplify Gen 3 ハンズオン

AWS Amplify Gen 3（API のサービス名は `AWS Amplify Gen 3`、IAM のプレフィックスは `amplifygen3`）を、手を動かしながら学ぶための教材です。Git 連携を使わず、手元のフォルダを .zip でアップロードしてデプロイするところから始め、環境の追加、段階的なリリース、アクセス制御、後片付けまでを順に試します。

:warning: **2026年12月1日時点の教材です。** Amplify Gen 3 は 2026年11月30日（re:Invent 2026）に発表されたばかりで、この教材は SDK に入っている API の定義（`@aws-sdk/client-amplifygen3@3.1182.0`）から作っています。実際の AWS アカウントでの動作は、まだ確認していません。確認できていることと、できていないことは [docs/verification-status.md](docs/verification-status.md) にまとめています。

## 全体の流れ

```mermaid
flowchart LR
  A["0. 準備<br>認証・予算・IAM"] --> B["1. API を眺める<br>（AWS に接続しない）"]
  B --> C["2. 最初のデプロイ<br>zip を手動アップロード"]
  C --> D["3. 環境と<br>段階的なリリース"]
  D --> E["4. バックエンド<br>（未検証）"]
  D --> F["5. セキュリティ<br>アクセス制御・秘密の値"]
  E --> G["6. 後片付け"]
  F --> G
```

| 章 | 内容 | AWS の費用 |
|---|---|---|
| [0. 準備](docs/00-prerequisites.md) | Node.js、IAM Identity Center での認証、予算アラート、IAM ロール | なし |
| [1. API を眺める](docs/01-explore-api.md) | SDK の型定義から、83 個の操作と用語（App / Environment / Deployment / Alias / Branch）を知る | なし（オフライン） |
| [2. 最初のデプロイ](docs/02-first-deploy.md) | アプリを作り、`app/public` を .zip でアップロードしてデプロイする | かかる |
| [3. 環境と段階的なリリース](docs/03-environments.md) | staging 環境を足し、カナリーで新しい版に切り替える | かかる |
| [4. バックエンド](docs/04-backend.md) | データベース、マイグレーション、認証、ブランチ、復元（API から読み取れる範囲） | かかる |
| [5. セキュリティ](docs/05-security.md) | アクセス制御、SENSITIVE な環境変数、API キー、権限モード、WAF | かかる |
| [6. 後片付け](docs/06-cleanup.md) | アプリを削除して課金を止める | なし |
| [7. GitHub Actions で実際に動かす](docs/07-verify-with-github-actions.md) | OIDC で認証し、作成 → デプロイ → 確認 → 削除を自動で行う | かかる |

## すぐに試す（AWS に接続しない部分）

```bash
npm ci
```

```bash
npm run check
```

```bash
npm run explore
```

`npm run check` は型チェック（SDK の型定義とスクリプトの突き合わせ）とテストを行います。AWS には接続しません。

## このリポジトリの方針

- **変更系のスクリプトは、既定では何も変更しません（dry-run）。** 送る内容を表示するだけで、`--apply` を付けたときだけ AWS に送ります
- **長期のアクセスキーを使いません。** `aws sso login` の一時的な認証情報を前提にし、`AKIA` で始まるキーが環境変数にあると警告します
- **秘密の値を画面やログに出しません。** API キー、OIDC のクライアントシークレット、署名付き URL、SENSITIVE な環境変数の値は伏せて表示します。秘密の値はコマンドライン引数で受け取りません
- **zip に秘密を入れません。** `.env`、鍵ファイル、`credentials` があるとアップロードの前に止まります。シンボリックリンクもたどりません
- **依存を最小にしています。** 実行時の依存は `@aws-sdk/client-amplifygen3` だけで、バージョンを固定し、インストール時スクリプトを止めています（`.npmrc`）
- **後片付けで取り違えません。** `cleanup` は、アプリ名をもう一度入力し、ハンズオンのタグ（`project=amplify-gen3-handson`）が付いたアプリだけを削除します

## フォルダ構成

```text
.
├── app/
│   ├── public/          # 2〜3章でデプロイする静的サイト
│   └── migrations/      # 4章のマイグレーションの例（未検証）
├── docs/                # ハンズオンの各章
├── iam/                 # ハンズオン用の IAM ポリシーのひな形
├── infra/               # 検証用の OIDC ロール（CloudFormation）
├── scripts/             # 各章で使うスクリプト（Node.js 22、SDK v3）
│   └── lib/             # 入力チェック、zip、アップロード、伏せ字
└── test/                # オフラインのテスト（SDK の送信を横取りして確認）
```

## 必要なもの

- Node.js 22.12 以上
- AWS アカウントと、IAM Identity Center のユーザ（2章以降）
- AWS CLI v2（認証に使う。`aws sso login`）

## 参考資料

- [Service Authorization Reference: AWS Amplify Gen 3](https://docs.aws.amazon.com/service-authorization/latest/reference/list_amplifygen3.html)
- [@aws-sdk/client-amplifygen3（npm）](https://www.npmjs.com/package/@aws-sdk/client-amplifygen3)
- [aws-sdk-js-v3 の clients/client-amplifygen3](https://github.com/aws/aws-sdk-js-v3/tree/main/clients/client-amplifygen3)

## ライセンス

Apache License 2.0
