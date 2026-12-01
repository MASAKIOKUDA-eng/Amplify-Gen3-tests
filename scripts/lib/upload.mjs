// @ts-check
// CreateSourceUpload が返した署名付き URL に .zip を PUT する。
// 署名付き URL は一時的な認証情報と同じ扱いにし、画面やログに出さない。

/** 送ってよいホスト（AWS のドメインだけ） */
const ALLOWED_HOST = /(^|\.)(amazonaws\.com|amazonaws\.com\.cn|api\.aws)$/;

/**
 * @param {string} url
 * @returns {URL}
 */
export function checkUploadUrl(url) {
  const u = new URL(url);
  if (u.protocol !== "https:") throw new Error("アップロード先が https ではありません");
  if (!ALLOWED_HOST.test(u.hostname)) throw new Error(`想定外のアップロード先です: ${u.hostname}`);
  return u;
}

/**
 * 署名に含まれるヘッダーに合わせて、送るヘッダーを決める。
 * x-amz-checksum-sha256 が署名に含まれていれば、base64 の SHA-256 を付ける。
 * @param {URL} u
 * @param {{ base64: string }} digest
 * @returns {Record<string, string>}
 */
export function headersFor(u, digest) {
  const signed = (u.searchParams.get("X-Amz-SignedHeaders") ?? "").toLowerCase().split(";");
  /** @type {Record<string, string>} */
  const headers = {};
  if (signed.includes("x-amz-checksum-sha256")) headers["x-amz-checksum-sha256"] = digest.base64;
  if (signed.includes("content-type")) headers["content-type"] = "application/zip";
  return headers;
}

/**
 * @param {string} url
 * @param {Buffer} zip
 * @param {{ base64: string }} digest
 */
export async function putZip(url, zip, digest) {
  const u = checkUploadUrl(url);
  const res = await fetch(u, {
    method: "PUT",
    body: new Uint8Array(zip),
    headers: headersFor(u, digest),
    redirect: "error",
    signal: AbortSignal.timeout(5 * 60 * 1000),
  });
  if (!res.ok) {
    // 応答の本文には署名の情報が入ることがあるので、先頭だけ出す
    const text = (await res.text()).slice(0, 300);
    throw new Error(`アップロードに失敗しました: HTTP ${res.status} ${text}`);
  }
}
