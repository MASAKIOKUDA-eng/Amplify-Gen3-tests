# 6. 後片付け

ハンズオンで作ったアプリを削除し、課金を止めます。バックエンドのデータも消えます。

## 6-1. アプリを削除する

```bash
npm run cleanup -- --app todo-handson --confirm todo-handson
```

dry-run では、削除のリクエストを表示するだけです。アプリにハンズオンのタグ（`project=amplify-gen3-handson`）が付いていないと止まります。ほかのアプリを取り違えて消さないためです。

```bash
npm run cleanup -- --app todo-handson --confirm todo-handson --apply
```

4章でバックエンド付きのアプリを作った場合は、そちらも削除します。

```bash
npm run cleanup -- --app todo-backend --confirm todo-backend --apply
```

## 6-2. 残っていないか確かめる

```bash
npm run apps:list
```

次のものはアプリとは別に残るので、使わなければ削除します。

- 0-5 で作った環境の IAM ロール
- 独自ドメインを設定した場合の DNS レコード
- ネットワークコネクタ（作った場合）
- アクセスログや WAF のログの出力先（CloudWatch Logs のロググループ、S3 バケット）
- 料金プランを変えた場合は、プランを元に戻す（`ListPlanViolations` で、戻せない理由を確かめられる）

## 6-3. 認証情報を片付ける

```bash
aws sso logout
```

ブログや Issue に貼ったログに、アカウント ID、URL、API キーが入っていないかも見直してください。
