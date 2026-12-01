// @ts-check
// API に渡すリクエストを組み立てる関数。AWS に接続しないので、テストで中身を確かめられる。
// 型は SDK の型定義（@aws-sdk/client-amplifygen3）でチェックしている（npm run typecheck）。

/** @typedef {import("@aws-sdk/client-amplifygen3").CreateAppCommandInput} CreateAppInput */
/** @typedef {import("@aws-sdk/client-amplifygen3").CreateEnvironmentCommandInput} CreateEnvironmentInput */
/** @typedef {import("@aws-sdk/client-amplifygen3").CreateDeploymentCommandInput} CreateDeploymentInput */
/** @typedef {import("@aws-sdk/client-amplifygen3").EnableAccessControlCommandInput} EnableAccessControlInput */
/** @typedef {import("@aws-sdk/client-amplifygen3").UpdateAliasRoutingCommandInput} UpdateAliasRoutingInput */
/** @typedef {import("@aws-sdk/client-amplifygen3").PutEnvironmentVariablesCommandInput} PutEnvironmentVariablesInput */

export const ROLLOUT_PRESETS = /** @type {const} */ ([
  "ALL_AT_ONCE",
  "CANARY_10_PERCENT_5_MINUTES",
  "CANARY_10_PERCENT_15_MINUTES",
  "CANARY_10_PERCENT_30_MINUTES",
  "LINEAR_10_PERCENT_EVERY_1_MINUTE",
  "LINEAR_10_PERCENT_EVERY_3_MINUTES",
  "LINEAR_10_PERCENT_EVERY_10_MINUTES",
]);

/** ハンズオンで付けるタグ。後片付けのときに見分けるため */
export const HANDSON_TAGS = { project: "amplify-gen3-handson" };

/**
 * 手動アップロード（Git 連携なし）のアプリを作る。本番環境（PRODUCTION）を1つ持つ。
 * 環境の IAM ロールは SCOPED（既定）で使う。FULL は使わない。
 * @param {{ appName: string, roleArn: string, withBackend?: boolean, migrationsDirectory?: string, build?: { install: string, build: string, output: string } }} p
 * @returns {CreateAppInput}
 */
export function buildCreateApp(p) {
  /** @type {CreateAppInput} */
  const input = {
    AppName: p.appName,
    DefaultEnvironmentsConfiguration: [
      {
        EnvironmentType: "PRODUCTION",
        EnvironmentPermissionsConfig: { ExecutionRoleArn: p.roleArn, PermissionMode: "SCOPED" },
      },
    ],
    Tags: { ...HANDSON_TAGS },
  };
  if (p.build) {
    input.Web = {
      BuildConfig: { InstallCommand: p.build.install, BuildCommand: p.build.build, OutputDirectory: p.build.output },
    };
  }
  if (p.withBackend) {
    input.Backend = p.migrationsDirectory ? { MigrationsDirectory: p.migrationsDirectory } : {};
  }
  return input;
}

/**
 * 追加の環境（例: staging）を作る。段階的なリリースとスキュー保護の設定を付けられる。
 * @param {{ appName: string, envName: string, roleArn: string, preset?: typeof ROLLOUT_PRESETS[number], skewProtection?: boolean }} p
 * @returns {CreateEnvironmentInput}
 */
export function buildCreateEnvironment(p) {
  /** @type {CreateEnvironmentInput} */
  const input = {
    AppName: p.appName,
    EnvironmentName: p.envName,
    EnvironmentRoleArn: p.roleArn,
    EnvironmentRolePermissionMode: "SCOPED",
    Tags: { ...HANDSON_TAGS },
  };
  if (p.preset) input.GradualRolloutConfig = { PresetConfig: { Preset: p.preset } };
  if (p.skewProtection !== undefined) {
    input.Web = { SkewProtectionConfig: { Status: p.skewProtection ? "ENABLED" : "DISABLED" } };
  }
  return input;
}

/**
 * アップロード済みの .zip からデプロイする。
 * @param {{ appName: string, envName: string, sourceUploadId: string, sourceType: "SOURCE_CODE" | "PREBUILT_ARTIFACT", description?: string }} p
 * @returns {CreateDeploymentInput}
 */
export function buildCreateDeployment(p) {
  return {
    AppName: p.appName,
    EnvironmentName: p.envName,
    SourceConfig: { ManualUploadSource: { SourceUploadId: p.sourceUploadId, SourceType: p.sourceType } },
    Description: p.description,
    Tags: { ...HANDSON_TAGS },
  };
}

/**
 * 段階的なリリース：エイリアスの向き先を新しいデプロイに切り替える。
 * @param {{ appName: string, envName: string, alias: string, deploymentId: string, preset: typeof ROLLOUT_PRESETS[number] }} p
 * @returns {UpdateAliasRoutingInput}
 */
export function buildUpdateAliasRouting(p) {
  return {
    AppName: p.appName,
    EnvironmentName: p.envName,
    AliasName: p.alias,
    RoutingConfig: [{ DeploymentId: p.deploymentId, Weight: 100 }],
    GradualRolloutConfig: { PresetConfig: { Preset: p.preset } },
  };
}

/**
 * アクセス制御：ログインしたユーザだけが環境を見られるようにする。
 * claim を指定すると、その条件に合うユーザだけにする（例: email が @example.com で終わる）。
 * @param {{ appName: string, envName: string, scope: "ALL_DEPLOYMENTS" | "NON_ACTIVE_DEPLOYMENTS", claim?: { key: string, operator: "EQUALS" | "CONTAINS" | "BEGINS_WITH" | "ENDS_WITH", value: string } }} p
 * @returns {EnableAccessControlInput}
 */
export function buildEnableAccessControl(p) {
  return {
    AppName: p.appName,
    EnvironmentName: p.envName,
    Scope: p.scope,
    Rule: p.claim
      ? { UserClaims: [{ Key: p.claim.key, Operator: p.claim.operator, Value: p.claim.value }] }
      : { AnyAuthenticatedUser: {} },
  };
}

/**
 * 環境変数を1つ設定する。秘密の値は SENSITIVE にする。
 * @param {{ appName: string, envName: string, key: string, value: string, sensitive: boolean, scope: "BUILD" | "RUNTIME" | "ALL" | "BACKEND", comment?: string }} p
 * @returns {PutEnvironmentVariablesInput}
 */
export function buildPutEnvironmentVariable(p) {
  return {
    AppName: p.appName,
    EnvironmentName: p.envName,
    EnvironmentVariables: [
      { Key: p.key, Value: p.value, Type: p.sensitive ? "SENSITIVE" : "PLAINTEXT", Scope: p.scope, Comment: p.comment },
    ],
  };
}
