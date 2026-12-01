-- 4章（バックエンド）で使うマイグレーションの例です。
-- 注意：Amplify Gen 3 のバックエンドが使うデータベースの種類と、マイグレーションのファイル名の規則は
-- 2026-12-01 時点でこのリポジトリでは確認できていません（docs/verification-status.md）。
-- 公式ドキュメントで確認してから使ってください。ここでは多くのデータベースで通る SQL だけを使っています。
CREATE TABLE tasks (
  id         BIGINT       PRIMARY KEY,
  title      VARCHAR(200) NOT NULL,
  done       BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);
