// @ts-check
// フォルダを .zip にまとめる（外部パッケージを使わない最小の実装）。
// - 同じ中身なら同じバイト列になるように、ファイルの順番と日時を固定する（ダイジェストが安定する）
// - 秘密が入りがちなファイル（.env、鍵、.git など）は入れない。見つけたらエラーにする
// - シンボリックリンクはたどらない（フォルダの外のファイルを入れないため）
import { createHash } from "node:crypto";
import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { crc32, deflateRawSync } from "node:zlib";

/** 入れないフォルダ（中身ごと飛ばす） */
const SKIP_DIRS = new Set(["node_modules", ".git", ".aws", ".ssh"]);

/** 入れてはいけないファイル。見つけたら止める */
const FORBIDDEN_FILES = [/^\.env(\..*)?$/, /\.pem$/, /\.key$/, /^id_(rsa|ed25519|ecdsa)$/, /^credentials$/];

const MAX_FILES = 5000;
const MAX_TOTAL_BYTES = 200 * 1024 * 1024;

/** 1980-01-01 00:00:00（zip で表せる最小の日時）に固定する */
const DOS_TIME = 0;
const DOS_DATE = (0 << 9) | (1 << 5) | 1;

/**
 * @param {string} root
 * @returns {string[]} root からの相対パス（区切りは /）を辞書順で返す
 */
export function listFiles(root) {
  /** @type {string[]} */
  const out = [];
  /** @param {string} dir */
  const walk = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      const full = join(dir, name);
      const st = lstatSync(full);
      if (st.isSymbolicLink()) throw new Error(`シンボリックリンクは入れられません: ${relative(root, full)}`);
      if (st.isDirectory()) {
        if (!SKIP_DIRS.has(name)) walk(full);
        continue;
      }
      if (!st.isFile()) continue;
      if (FORBIDDEN_FILES.some((re) => re.test(name))) {
        throw new Error(`秘密を含みうるファイルがあります。zip に入れずに止めました: ${relative(root, full)}`);
      }
      out.push(relative(root, full).split(sep).join("/"));
      if (out.length > MAX_FILES) throw new Error(`ファイルが多すぎます（${MAX_FILES} 個まで）`);
    }
  };
  walk(root);
  return out;
}

/**
 * @param {string} root
 * @returns {{ zip: Buffer, files: string[] }}
 */
export function zipDirectory(root) {
  const files = listFiles(root);
  if (files.length === 0) throw new Error(`ファイルがありません: ${root}`);
  /** @type {Buffer[]} */
  const locals = [];
  /** @type {Buffer[]} */
  const centrals = [];
  let offset = 0;
  let total = 0;
  for (const path of files) {
    const data = readFileSync(join(root, ...path.split("/")));
    total += data.length;
    if (total > MAX_TOTAL_BYTES) throw new Error("合計サイズが大きすぎます（200MB まで）");
    const name = Buffer.from(path, "utf8");
    const compressed = deflateRawSync(data, { level: 9 });
    const crc = crc32(data) >>> 0;

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed
    local.writeUInt16LE(0x0800, 6); // UTF-8 のファイル名
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, name, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(0x031e, 4); // made by: Unix, 3.0
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(DOS_TIME, 12);
    central.writeUInt16LE(DOS_DATE, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30); // extra
    central.writeUInt16LE(0, 32); // comment
    central.writeUInt16LE(0, 34); // disk
    central.writeUInt16LE(0, 36); // internal attr
    central.writeUInt32LE((0o100644 << 16) >>> 0, 38); // 通常ファイル rw-r--r--
    central.writeUInt32LE(offset, 42);
    centrals.push(central, name);

    offset += local.length + name.length + compressed.length;
  }
  const centralBuf = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return { zip: Buffer.concat([...locals, centralBuf, end]), files };
}

/**
 * @param {Buffer} data
 * @returns {{ hex: string, base64: string }}
 */
export function sha256(data) {
  const h = createHash("sha256").update(data).digest();
  return { hex: h.toString("hex"), base64: h.toString("base64") };
}
