# 2. 最初のデプロイ（手動アップロード）

Git 連携を使わずに、`app/public` の静的サイトを .zip でアップロードしてデプロイします。Git の認可（GitHub App のインストールなど）がいらないので、最初の一歩に向いています。

:warning: この章から AWS の費用がかかります。[0. 準備](00-prerequisites.md) の予算アラートを先に設定してください。

## 2-1. 流れ

```mermaid
sequenceDiagram
  participant You as 手元（scripts/deploy.mjs）
  participant API as Amplify Gen 3 API
  participant S3 as アップロード先（署名付き URL）
  You->>You: app/public を zip にし、SHA-256 を計算
  You->>API: CreateSourceUpload（ダイジェスト）
  API-->>You: SourceUploadId と署名付き URL
  You->>S3: PUT（zip）
  You->>API: CreateDeployment（SourceUploadId, PREBUILT_ARTIFACT）
  loop 10秒ごと
    You->>API: GetDeployment
  end
  API-->>You: SUCCEEDED と URL（Alias）
```

## 2-2. アプリを作る

まず dry-run で、送る内容を確かめます。

```bash
npm run app:create -- --app todo-handson --role-arn "$ENV_ROLE_ARN"
```

`DefaultEnvironmentsConfiguration` に本番環境（`PRODUCTION`）が1つ入り、権限モードが `SCOPED` になっていることを確かめてから、`--apply` を付けて実行します。

```bash
npm run app:create -- --app todo-handson --role-arn "$ENV_ROLE_ARN" --apply
```

```bash
npm run status -- --app todo-handson
```

作られた環境の名前を `status` で確かめます。以降の例では本番環境の名前を `production` としていますが、表示された名前に読み替えてください（API の定義からは、既定の環境名が分からなかったためです）。

## 2-3. デプロイする

```bash
npm run deploy -- --app todo-handson --env production --dir app/public
```

dry-run では、zip に入るファイルの一覧と、送るリクエストが表示されます。`.env` などの秘密のファイルが入っていないことを確かめてから実行します。

```bash
npm run deploy -- --app todo-handson --env production --dir app/public --apply
```

成功すると `Aliases` に URL が表示されます。ブラウザで開き、「バージョン v1」と表示されることを確かめます。

## 2-4. ダイジェストの形式について

`CreateSourceUpload` の `Digest` は、API の定義では「アップロードする .zip のダイジェスト（1〜256文字）」としか書かれておらず、形式（SHA-256 の base64 か 16進数か、`sha256:` を付けるか）が分かりませんでした。スクリプトは既定で base64 の SHA-256 を送り、`--digest-format hex` で16進数に切り替えられます。

```bash
npm run deploy -- --app todo-handson --env production --dir app/public --digest-format hex --apply
```

`ValidationException` で形式の誤りが返ってきた場合は、公式ドキュメントで形式を確かめてください。分かったら [verification-status.md](verification-status.md) を更新し、既定値を直します。

## 2-5. うまくいかないとき

| 症状 | 見るところ |
|---|---|
| `AccessDeniedException` | 0-4 の権限。エラーに出たアクション名をポリシーに足す |
| `ValidationException`（Digest） | 2-4 のダイジェストの形式 |
| アップロードで HTTP 403 | 署名付き URL の期限（`UrlExpiresAt`）切れ。もう一度 `deploy` を実行する |
| デプロイが `FAILED` | `npm run status -- --app todo-handson` と、コンソールのデプロイのログ |

次は [3. 環境と段階的なリリース](03-environments.md) です。
