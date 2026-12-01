# セキュリティ

## 脆弱性を見つけたとき

公開の Issue には書かず、GitHub の「Security」タブにある「Report a vulnerability」（Private vulnerability reporting）から連絡してください。

AWS のサービス自体の脆弱性は、[AWS の脆弱性報告の窓口](https://aws.amazon.com/security/vulnerability-reporting/) に報告してください。

## このリポジトリに書かないもの

- アクセスキー、セッショントークン、API キー、OIDC のクライアントシークレット
- AWS のアカウント ID が入った ARN、デプロイした URL
- `.env` ファイル（`.gitignore` で除外しています）

誤ってコミットした場合は、履歴から消すだけでは足りません。先にキーを無効にして作り直してください。

## 対策の一覧

[docs/05-security.md](docs/05-security.md) の「5-6. このリポジトリ自体の対策」を参照してください。
