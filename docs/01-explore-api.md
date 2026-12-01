# 1. API を眺める（AWS に接続しない）

新しいサービスを触るときは、いきなりリソースを作るより、API の形から全体像をつかむのがおすすめです。この章は AWS に接続しないので、費用はかかりません。

## 1-1. 操作の一覧

```bash
npm run explore
```

SDK（`@aws-sdk/client-amplifygen3`）に入っている型定義から、操作を動詞ごとに一覧にします。2026年12月1日時点（SDK 3.1182.0）では 83 個あります。

```bash
npm run explore -- --grep Deployment
```

```bash
npm run explore -- --op CreateApp
```

`--op` を付けると、操作の説明と、リクエスト・レスポンスの形が表示されます。

## 1-2. 用語の関係

API の形から読み取れる関係を図にすると、次のようになります。

```mermaid
flowchart TB
  App["App（アプリ）<br>AppName / ソース（GitHub・GitLab・手動）<br>Web のビルド設定 / Backend"]
  Env["Environment（環境）<br>PRODUCTION・PREVIEW・CUSTOM<br>IAM ロール / 段階的リリース / スキュー保護"]
  Dep["Deployment（デプロイ）<br>Git の ref か、アップロードした .zip"]
  Alias["Alias（エイリアス）<br>URL と、デプロイごとの重み"]
  Branch["Branch（ブランチ）<br>バックエンドのデータベースと認証"]
  Domain["Domain Association<br>独自ドメイン"]
  App --> Env
  Env --> Dep
  Env --> Alias
  Alias -- "重み 90% / 10%" --> Dep
  Env --> Branch
  Domain --> Alias
```

| 用語 | API から読み取れること |
|---|---|
| App | アプリの単位。ソースは GitHub、GitLab、または手動アップロード（`SourceConfig` を省略）。`Backend` を付けるとデータベースと認証を持つ |
| Environment | `PRODUCTION`、`PREVIEW`、`CUSTOM` の3種類。環境ごとに IAM ロール、ネットワーク（VPC へのコネクタ）、段階的リリース、アクセスログ、WAF のログを設定する |
| Deployment | 環境へのデプロイ。ソースは Git の ref か、`CreateSourceUpload` でアップロードした .zip（`SOURCE_CODE` か `PREBUILT_ARTIFACT`） |
| Alias | URL を持ち、どのデプロイに何 % を流すかを決める。種類は `ENVIRONMENT`、`BRANCH`、`PULL_REQUEST` |
| Branch | バックエンドのデータベース（接続先、容量、バックアップ）と認証の単位。本番のブランチは時刻を指定して別ブランチに復元できる |

## 1-3. Gen 2 とは別の API

Amplify にはこれまで `amplify`（Hosting）と `amplifybackend` の API がありました。Gen 3 はサービス名もエンドポイントも別です。

| | これまでの Amplify | Amplify Gen 3 |
|---|---|---|
| SDK のパッケージ | `@aws-sdk/client-amplify` | `@aws-sdk/client-amplifygen3` |
| IAM のプレフィックス | `amplify` | `amplifygen3` |
| エンドポイント | `amplify.<リージョン>.amazonaws.com` | `amplifygen3.<リージョン>.api.aws` |
| API のバージョン | 2017-07-25 | 2025-09-18 |

Gen 3 のエンドポイントがデュアルスタック（`api.aws`）であることは、テスト（`test/requests.test.mjs`）で確かめています。

## 1-4. 手を動かして確かめる

```bash
npm test
```

テストでは、SDK の送信部分を差し替えて、スクリプトが組み立てたリクエストがどんな HTTP リクエストになるか（メソッド、パス、本文、署名のサービス名）を確かめています。AWS には何も送っていません。

次は [2. 最初のデプロイ](02-first-deploy.md) です。
