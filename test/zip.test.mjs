// @ts-check
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { inflateRawSync } from "node:zlib";
import { listFiles, sha256, zipDirectory } from "../scripts/lib/zip.mjs";

const dirs = /** @type {string[]} */ ([]);
function tempDir() {
  const d = mkdtempSync(join(tmpdir(), "zip-test-"));
  dirs.push(d);
  return d;
}
after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

/**
 * zip を読み戻す（中央ディレクトリをたどって、各ファイルを展開する）
 * @param {Buffer} zip
 */
function unzip(zip) {
  const eocd = zip.length - 22;
  assert.equal(zip.readUInt32LE(eocd), 0x06054b50);
  const count = zip.readUInt16LE(eocd + 10);
  let p = zip.readUInt32LE(eocd + 16);
  /** @type {Record<string, string>} */
  const out = {};
  for (let i = 0; i < count; i++) {
    assert.equal(zip.readUInt32LE(p), 0x02014b50);
    const csize = zip.readUInt32LE(p + 20);
    const nameLen = zip.readUInt16LE(p + 28);
    const local = zip.readUInt32LE(p + 42);
    const name = zip.subarray(p + 46, p + 46 + nameLen).toString("utf8");
    const lnameLen = zip.readUInt16LE(local + 26);
    const lextra = zip.readUInt16LE(local + 28);
    const start = local + 30 + lnameLen + lextra;
    out[name] = inflateRawSync(zip.subarray(start, start + csize)).toString("utf8");
    p += 46 + nameLen;
  }
  return out;
}

test("フォルダの中身を zip にでき、読み戻すと同じ内容になる", () => {
  const d = tempDir();
  mkdirSync(join(d, "assets"));
  writeFileSync(join(d, "index.html"), "<h1>こんにちは</h1>");
  writeFileSync(join(d, "assets", "app.js"), "console.log(1)");
  const { zip, files } = zipDirectory(d);
  assert.deepEqual(files, ["assets/app.js", "index.html"]);
  assert.deepEqual(unzip(zip), { "assets/app.js": "console.log(1)", "index.html": "<h1>こんにちは</h1>" });
});

test("同じ中身なら同じダイジェストになる（日時に左右されない）", () => {
  const a = tempDir();
  const b = tempDir();
  for (const d of [a, b]) writeFileSync(join(d, "index.html"), "same");
  assert.equal(sha256(zipDirectory(a).zip).hex, sha256(zipDirectory(b).zip).hex);
});

test(".env や鍵ファイルがあると止まる", () => {
  for (const name of [".env", ".env.local", "server.pem", "id_ed25519", "credentials"]) {
    const d = tempDir();
    writeFileSync(join(d, "index.html"), "x");
    writeFileSync(join(d, name), "SECRET=1");
    assert.throws(() => listFiles(d), /秘密を含みうるファイル/, name);
  }
});

test("node_modules と .git は入れない", () => {
  const d = tempDir();
  mkdirSync(join(d, "node_modules"));
  mkdirSync(join(d, ".git"));
  writeFileSync(join(d, "node_modules", "x.js"), "x");
  writeFileSync(join(d, ".git", "config"), "x");
  writeFileSync(join(d, "index.html"), "x");
  assert.deepEqual(listFiles(d), ["index.html"]);
});

test("シンボリックリンクがあると止まる（フォルダの外を入れないため）", () => {
  const d = tempDir();
  writeFileSync(join(d, "index.html"), "x");
  symlinkSync("/etc/hosts", join(d, "hosts"));
  assert.throws(() => listFiles(d), /シンボリックリンク/);
});

test("サンプルアプリ app/public を zip にできる", () => {
  const { files } = zipDirectory(new URL("../app/public", import.meta.url).pathname);
  assert.deepEqual(files, ["index.html", "main.js", "style.css", "version.js"]);
});
