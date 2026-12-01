// @ts-check
// リクエストの組み立てと、SDK がそれをどんな HTTP リクエストにするかを確かめる。
// AWS には接続しない（requestHandler を差し替えて、送られるはずのリクエストを横取りする）。
import {
  AmplifyGen3Client,
  CreateAppCommand,
  CreateDeploymentCommand,
  CreateEnvironmentCommand,
  CreateSourceUploadCommand,
  EnableAccessControlCommand,
  PutEnvironmentVariablesCommand,
  UpdateAliasRoutingCommand,
} from "@aws-sdk/client-amplifygen3";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { test } from "node:test";
import {
  buildCreateApp,
  buildCreateDeployment,
  buildCreateEnvironment,
  buildEnableAccessControl,
  buildPutEnvironmentVariable,
  buildUpdateAliasRouting,
} from "../scripts/lib/requests.mjs";

/** @param {any} req */
const bodyOf = (req) => JSON.parse(typeof req.body === "string" ? req.body : Buffer.from(req.body).toString("utf8"));

const ROLE = "arn:aws:iam::123456789012:role/amplify-gen3-handson-env";

/**
 * 送信を横取りするクライアント。最後に送られた HTTP リクエストを返す。
 * @param {object} responseBody
 */
function capturingClient(responseBody) {
  /** @type {any[]} */
  const sent = [];
  const client = new AmplifyGen3Client({
    region: "us-east-1",
    credentials: { accessKeyId: "ASIAEXAMPLEEXAMPLE", secretAccessKey: "example", sessionToken: "example" },
    requestHandler: {
      handle: async (/** @type {any} */ req) => {
        sent.push(req);
        return {
          response: {
            statusCode: 200,
            reason: "OK",
            headers: { "content-type": "application/json" },
            body: Readable.from([Buffer.from(JSON.stringify(responseBody))]),
          },
        };
      },
    },
  });
  return { client, sent };
}

test("エンドポイントは amplifygen3.<リージョン>.api.aws になる", async () => {
  const { client, sent } = capturingClient({ AppArn: "arn:aws:amplifygen3:us-east-1:123456789012:apps/todo" });
  await client.send(new CreateAppCommand(buildCreateApp({ appName: "todo", roleArn: ROLE })));
  assert.equal(sent[0].hostname, "amplifygen3.us-east-1.api.aws");
  assert.equal(sent[0].protocol, "https:");
  assert.match(sent[0].headers.authorization, /^AWS4-HMAC-SHA256 Credential=ASIAEXAMPLEEXAMPLE\/\d{8}\/us-east-1\/amplifygen3\/aws4_request/);
});

test("CreateApp: 手動アップロードのアプリ、本番環境は SCOPED のロール", async () => {
  const input = buildCreateApp({ appName: "todo", roleArn: ROLE, withBackend: true });
  const { client, sent } = capturingClient({ AppArn: "arn" });
  await client.send(new CreateAppCommand(input));
  assert.equal(sent[0].method, "POST");
  assert.equal(sent[0].path, "/apps");
  const body = bodyOf(sent[0]);
  assert.equal(body.AppName, "todo");
  assert.equal(body.SourceConfig, undefined, "Git 連携は付けない");
  assert.deepEqual(body.Backend, {});
  assert.deepEqual(body.DefaultEnvironmentsConfiguration, [
    { EnvironmentType: "PRODUCTION", EnvironmentPermissionsConfig: { ExecutionRoleArn: ROLE, PermissionMode: "SCOPED" } },
  ]);
  assert.deepEqual(body.Tags, { project: "amplify-gen3-handson" });
});

test("CreateSourceUpload → CreateDeployment の流れ", async () => {
  const up = capturingClient({
    SourceUploadId: "su-1",
    ZipUpload: { Digest: "d", UploadUrl: "https://b.s3.amazonaws.com/x", UrlExpiresAt: 1 },
    UploadExpiresAt: 1,
  });
  const res = await up.client.send(new CreateSourceUploadCommand({ ZipUpload: { Digest: "q83vEjRWeJA=" } }));
  assert.equal(up.sent[0].path, "/source-uploads");
  assert.equal(res.SourceUploadId, "su-1");

  const dep = capturingClient({ DeploymentId: "dep-1", DeploymentArn: "arn", Status: "QUEUED" });
  await dep.client.send(
    new CreateDeploymentCommand(
      buildCreateDeployment({ appName: "todo", envName: "production", sourceUploadId: "su-1", sourceType: "PREBUILT_ARTIFACT" }),
    ),
  );
  assert.equal(dep.sent[0].path, "/apps/todo/environments/production/deployments");
  assert.deepEqual(bodyOf(dep.sent[0]).SourceConfig, {
    ManualUploadSource: { SourceUploadId: "su-1", SourceType: "PREBUILT_ARTIFACT" },
  });
});

test("CreateEnvironment: 段階的リリースとスキュー保護", async () => {
  const { client, sent } = capturingClient({ EnvironmentArn: "arn" });
  await client.send(
    new CreateEnvironmentCommand(
      buildCreateEnvironment({ appName: "todo", envName: "staging", roleArn: ROLE, preset: "CANARY_10_PERCENT_5_MINUTES", skewProtection: true }),
    ),
  );
  const body = bodyOf(sent[0]);
  assert.equal(body.EnvironmentRolePermissionMode, "SCOPED");
  assert.deepEqual(body.GradualRolloutConfig, { PresetConfig: { Preset: "CANARY_10_PERCENT_5_MINUTES" } });
  assert.deepEqual(body.Web, { SkewProtectionConfig: { Status: "ENABLED" } });
});

test("UpdateAliasRouting: 新しいデプロイに 100% を向け、カナリーで切り替える", async () => {
  const { client, sent } = capturingClient({});
  await client.send(
    new UpdateAliasRoutingCommand(
      buildUpdateAliasRouting({ appName: "todo", envName: "production", alias: "production", deploymentId: "dep-2", preset: "CANARY_10_PERCENT_5_MINUTES" }),
    ),
  );
  const body = bodyOf(sent[0]);
  assert.deepEqual(body.RoutingConfig, [{ DeploymentId: "dep-2", Weight: 100 }]);
});

test("EnableAccessControl: 条件なしならログインしたユーザ全員", () => {
  assert.deepEqual(buildEnableAccessControl({ appName: "todo", envName: "staging", scope: "ALL_DEPLOYMENTS" }).Rule, {
    AnyAuthenticatedUser: {},
  });
  const withClaim = buildEnableAccessControl({
    appName: "todo",
    envName: "staging",
    scope: "NON_ACTIVE_DEPLOYMENTS",
    claim: { key: "email", operator: "ENDS_WITH", value: "@example.com" },
  });
  assert.deepEqual(withClaim.Rule, { UserClaims: [{ Key: "email", Operator: "ENDS_WITH", Value: "@example.com" }] });
  assert.ok(new EnableAccessControlCommand(withClaim));
});

test("PutEnvironmentVariables: 秘密の値は SENSITIVE になる", () => {
  const input = buildPutEnvironmentVariable({ appName: "todo", envName: "production", key: "API_TOKEN", value: "x", sensitive: true, scope: "RUNTIME" });
  assert.equal(input.EnvironmentVariables?.[0].Type, "SENSITIVE");
  assert.ok(new PutEnvironmentVariablesCommand(input));
});
