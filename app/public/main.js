// 画面に表示するだけ。外部への通信はしない
document.getElementById("version").textContent = String(window.APP_VERSION ?? "unknown");
document.getElementById("loaded-at").textContent = new Date().toLocaleString("ja-JP");
