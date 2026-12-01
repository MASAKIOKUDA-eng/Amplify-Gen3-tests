# 3. 環境と段階的なリリース

staging 環境を足し、新しい版（v2）をカナリーで少しずつ本番に出します。

## 3-1. 環境を足す

```bash
npm run env:create -- --app todo-handson --env staging --role-arn "$ENV_ROLE_ARN" --preset CANARY_10_PERCENT_5_MINUTES --skew-protection on
```

dry-run の内容を確かめてから、`--apply` を付けて実行します。

| 設定 | 意味（API の説明から） |
|---|---|
| `GradualRolloutConfig` | 新しいデプロイに切り替えるときの進め方。`ALL_AT_ONCE`、カナリー（10% を 5・15・30 分）、リニア（10% ずつ 1・3・10 分ごと）の7種類 |
| `SkewProtectionConfig` | 版のずれ（skew）からの保護。古い画面から新しい版の資産を読んで壊れるのを防ぐ。Cookie の有効期限を指定できる |
| `EnvironmentAliasConfig.RoutingMode` | `AUTO_ROUTE_TO_LATEST`（最新のデプロイに自動で向ける）か `MANUAL` |

## 3-2. v2 を作ってデプロイする

`app/public/version.js` の値を `v2` に変えます。

```js:app/public/version.js
window.APP_VERSION = "v2";
```

```bash
npm run deploy -- --app todo-handson --env staging --dir app/public --description "v2" --apply
```

staging の URL で v2 が表示されることを確かめます。

## 3-3. 本番をカナリーで切り替える

本番にも v2 をデプロイし、表示されたデプロイ ID を控えます。本番環境のエイリアスの向き先が自動で切り替わるかどうか（`RoutingMode`）は環境の設定によるので、`status` で確かめます。

```bash
npm run status -- --app todo-handson
```

エイリアスの向き先を手で切り替えるときは、`rollout start` を使います。

```bash
npm run rollout -- start --app todo-handson --env production --alias production --to <v2のデプロイID> --preset CANARY_10_PERCENT_5_MINUTES --apply
```

```bash
npm run rollout -- show --app todo-handson --env production --alias production
```

`GradualRolloutState` の `Schedule` に、重みが切り替わる予定の時刻が並びます。ブラウザで何度か再読み込みすると、切り替えの途中では v1 と v2 が混ざって表示されるはずです。

途中でやめるときは `cancel` を使います。

```bash
npm run rollout -- cancel --app todo-handson --env production --alias production --apply
```

## 3-4. 気をつけること

- エイリアス名（`--alias`）は `status` に表示された名前を使います。この教材では、環境と同じ名前の `ENVIRONMENT` 型のエイリアスがあると仮定しています
- 段階的なリリースはプランによって使えないことがあります（`ListPlanViolations` の違反コードに `GRADUAL_DEPLOY` があります）
- バックエンド（データベース）のスキーマ変更は、カナリーで v1 と v2 が同時に動いても壊れないように、後方互換を保つ順番で行います

次は [4. バックエンド](04-backend.md) か [5. セキュリティ](05-security.md) です。
