# 確認できていること・できていないこと

最終更新：2026-12-01

この教材は、Amplify Gen 3 が発表された直後に、作業環境から公式ドキュメント（docs.aws.amazon.com、aws.amazon.com）を開けない状態で作りました。そのため、SDK に入っている API の定義を一次情報として使っています。実際の AWS アカウントでの動作は確認していません。

## 使った一次情報

| 情報 | 中身 |
|---|---|
| `@aws-sdk/client-amplifygen3@3.1182.0`（npm、2026-12-01 公開） | 83 個の操作の型定義と説明 |
| `botocore@1.44.16` の `data/amplifygen3/2025-09-18/` | サービス名 `AWS Amplify Gen 3`、署名名とエンドポイントのプレフィックス `amplifygen3`、プロトコル rest-json、エンドポイントの規則（`amplifygen3.{Region}.<dualstack のドメイン>`） |

## 確認できていること（オフラインのテストで確認）

| 項目 | 確認の方法 |
|---|---|
| スクリプトが組み立てるリクエストが、SDK の型に合っている | `npm run typecheck` |
| リクエストのメソッドとパス（`POST /apps`、`POST /source-uploads`、`POST /apps/{App}/environments/{Env}/deployments`） | `test/requests.test.mjs` |
| エンドポイントが `amplifygen3.us-east-1.api.aws`、署名のサービス名が `amplifygen3` | `test/requests.test.mjs` |
| zip の作成、秘密のファイルの除外、伏せ字、アップロード先の確認 | `test/zip.test.mjs`、`test/safety.test.mjs` |

## 確認できていないこと

| 項目 | 教材での扱い | 確認先 |
|---|---|---|
| 実際の AWS アカウントでの動作（2章以降のすべて） | 手順として書いたが未実行 | 実環境 |
| 使えるリージョン | 利用者が選ぶ | 公式ドキュメント |
| 料金とプラン（Basic / Pro）の中身 | 書かない | 公式の料金ページ |
| IAM のアクション名（操作名と同じか） | 同じと仮定してポリシーのひな形を作った | Service Authorization Reference |
| 環境の IAM ロールの信頼ポリシー（サービスプリンシパル） | コンソールで作るか公式手順で作る | 公式ドキュメント |
| `SCOPED` と `FULL` の違い | 常に `SCOPED` | 公式ドキュメント |
| `CreateSourceUpload` の `Digest` の形式 | 既定 base64 の SHA-256、`--digest-format hex` で切り替え | 公式ドキュメント、実環境 |
| 署名付き URL に必要なヘッダー | 署名に含まれるヘッダーだけを付ける | 実環境 |
| 作られる本番環境とエイリアスの名前 | `production` と仮定し、`status` で確かめるよう案内 | 実環境 |
| 静的サイトを `PREBUILT_ARTIFACT` で出すときに `Web.BuildConfig` が要るか | 付けない | 実環境 |
| バックエンドのデータベースの種類、マイグレーションの書き方 | 多くのデータベースで通る SQL の例だけ | 公式ドキュメント |
| フロントエンドからバックエンドを呼ぶクライアントライブラリ | 扱わない | 公式ドキュメント |
| エージェント（Claude Code、Cursor、Kiro など）向けのツール | 扱わない（報道のみで確認） | 公式ドキュメント |

確認できたら、この表とスクリプトの既定値を更新してください。
