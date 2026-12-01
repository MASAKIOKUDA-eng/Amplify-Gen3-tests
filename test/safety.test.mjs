// @ts-check
// 入力チェック、秘密の値を伏せる処理、アップロード先の確認のテスト
import assert from "node:assert/strict";
import { test } from "node:test";
import { requireName, requireRoleArn, UsageError } from "../scripts/lib/cli.mjs";
import { redact } from "../scripts/lib/redact.mjs";
import { checkUploadUrl, headersFor } from "../scripts/lib/upload.mjs";

test("名前は英小文字・数字・ハイフンの1〜40字だけ通す", () => {
  assert.equal(requireName("todo-app", "--app"), "todo-app");
  for (const bad of ["", "Todo", "a".repeat(41), "-start", "app;rm -rf /", "../etc", undefined]) {
    assert.throws(() => requireName(bad, "--app"), UsageError, String(bad));
  }
});

test("ロールの ARN は IAM ロールの形式だけ通す", () => {
  assert.ok(requireRoleArn("arn:aws:iam::123456789012:role/amplify-gen3-env", "--role-arn"));
  for (const bad of ["arn:aws:iam::123:role/x", "arn:aws:s3:::bucket", "role/x"]) {
    assert.throws(() => requireRoleArn(bad, "--role-arn"), UsageError);
  }
});

test("API キー、シークレット、署名付き URL、SENSITIVE な値を伏せる", () => {
  const out = /** @type {any} */ (
    redact({
      ApiKey: "pk_live_xxx",
      Oidc: { ClientId: "public-id", ClientSecret: "s3cr3t" },
      ZipUpload: { UploadUrl: "https://bucket.s3.amazonaws.com/x.zip?X-Amz-Signature=abc" },
      EnvironmentVariables: [
        { Key: "API_TOKEN", Value: "tok", Type: "SENSITIVE" },
        { Key: "MODE", Value: "demo", Type: "PLAINTEXT" },
      ],
      Note: "see https://example.s3.amazonaws.com/a?X-Amz-Credential=AKIA",
    })
  );
  const text = JSON.stringify(out);
  for (const secret of ["pk_live_xxx", "s3cr3t", "X-Amz-Signature=abc", '"tok"', "X-Amz-Credential=AKIA"]) {
    assert.ok(!text.includes(secret), `漏れている: ${secret}`);
  }
  assert.equal(out.Oidc.ClientId, "public-id");
  assert.equal(out.EnvironmentVariables[1].Value, "demo");
});

test("アップロード先は https の AWS ドメインだけ", () => {
  assert.ok(checkUploadUrl("https://example-bucket.s3.us-east-1.amazonaws.com/u.zip?X-Amz-Signature=1"));
  assert.throws(() => checkUploadUrl("http://example-bucket.s3.amazonaws.com/u.zip"), /https/);
  assert.throws(() => checkUploadUrl("https://amazonaws.com.attacker.example/u.zip"), /想定外/);
  assert.throws(() => checkUploadUrl("https://evil-amazonaws.com/u.zip"), /想定外/);
});

test("署名に含まれるヘッダーだけを付ける", () => {
  const digest = { base64: "q83vEjRWeJA=" };
  const withChecksum = new URL("https://b.s3.amazonaws.com/u.zip?X-Amz-SignedHeaders=host%3Bx-amz-checksum-sha256");
  assert.deepEqual(headersFor(withChecksum, digest), { "x-amz-checksum-sha256": digest.base64 });
  const plain = new URL("https://b.s3.amazonaws.com/u.zip?X-Amz-SignedHeaders=host");
  assert.deepEqual(headersFor(plain, digest), {});
});

test("ARN の中のアカウント ID を伏せる", () => {
  const out = JSON.stringify(redact({ AppArn: "arn:aws:amplifygen3:us-east-1:123456789012:apps/todo", Role: "arn:aws:iam::123456789012:role/x" }));
  assert.ok(!out.includes("123456789012"));
  assert.ok(out.includes("arn:aws:iam::************:role/x"));
});
