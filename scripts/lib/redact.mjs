// @ts-check
// 画面やログに出すときに、秘密になりうる値を伏せる。
// API キー、OIDC のクライアントシークレット、署名付き URL、SENSITIVE な環境変数の値が対象。

/** 値をまるごと伏せるキー */
const SECRET_KEYS = new Set([
  "ApiKey",
  "ClientSecret",
  "UploadUrl",
  "SecretAccessKey",
  "SessionToken",
  "Password",
]);

const MASK = "***redacted***";

/**
 * オブジェクトを深くたどって秘密の値を伏せたコピーを返す。元のオブジェクトは変えない。
 * - SECRET_KEYS にあるキーの値
 * - { Type: "SENSITIVE", Value: ... } の Value
 * - 文字列に含まれる署名付き URL のクエリ（X-Amz-Signature など）
 * @param {unknown} value
 * @returns {unknown}
 */
export function redact(value) {
  if (Array.isArray(value)) return value.map(redact);
  if (value instanceof Date) return value;
  if (value && typeof value === "object") {
    const obj = /** @type {Record<string, unknown>} */ (value);
    /** @type {Record<string, unknown>} */
    const out = {};
    const sensitive = obj.Type === "SENSITIVE";
    for (const [k, v] of Object.entries(obj)) {
      if (k === "$metadata") continue;
      if (SECRET_KEYS.has(k) || (sensitive && k === "Value")) {
        out[k] = v === undefined ? v : MASK;
      } else {
        out[k] = redact(v);
      }
    }
    return out;
  }
  if (typeof value === "string") {
    let v = value;
    if (/X-Amz-(Signature|Credential|Security-Token)=/i.test(v)) v = v.replace(/\?.*$/, "?" + MASK);
    // ARN の中のアカウント ID（12桁）を伏せる。ログを公開しても特定されないようにするため
    return v.replace(/(arn:aws[a-z-]*:[a-z0-9-]*:[a-z0-9-]*:)\d{12}(?=:)/g, "$1************");
  }
  return value;
}

/**
 * 伏せたうえで JSON として表示する。
 * @param {string} title
 * @param {unknown} value
 */
export function show(title, value) {
  console.log(`\n== ${title}`);
  console.log(JSON.stringify(redact(value), null, 2));
}
