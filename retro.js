/* Almosa · 古早个人主页 —— 只做门面，不含设定内容
 * 1) 访客计数器：固定 60582（门面数字，非真实统计，不增长）
 * 2) 同页 hash 锚点平滑滚动
 */
(function () {
  "use strict";

  var BASE = 60582;   // 门面用固定访客数（非真实统计，不增长）

  function initCounter() {
    var el = document.getElementById("counter");
    if (!el) return;
    el.textContent = String(BASE).padStart(6, "0");
  }

  function initAnchors() {
    function go() {
      var h = decodeURIComponent((location.hash || "").replace(/^#/, ""));
      if (!h) return;
      var el = document.getElementById(h);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    window.addEventListener("hashchange", go);
    if (location.hash) go();
  }

  // ── 解码器 ──────────────────────────────────────────────
  function initDecoder() {
    var keyEl = document.getElementById("dec-key");
    var inEl  = document.getElementById("dec-in");
    var runEl = document.getElementById("dec-run");
    var clrEl = document.getElementById("dec-clear");
    var outEl = document.getElementById("dec-out");
    if (!keyEl || !inEl || !runEl || !outEl) return;

    function isGarbage(s) {
      // 解出来的东西如果还是大量乱码（非汉字/非拉丁/非标点），说明密钥不对
      if (!s) return false;
      var junk = 0, n = 0;
      for (var i = 0; i < s.length; i++) {
        var c = s.codePointAt(i);
        n++;
        if (c > 0x2fff) junk++;          // 汉字与常用标点上限附近，之上基本是乱码
      }
      return junk / Math.max(n, 1) > 0.35;
    }

    runEl.addEventListener("click", function () {
      var key = keyEl.value, text = inEl.value.trim();
      if (!text) { outEl.hidden = true; return; }
      var plain = window.AlmosaCipher ? window.AlmosaCipher.decrypt(text, key) : text;
      outEl.hidden = false;
      outEl.textContent = plain;
      var bad = isGarbage(plain);
      outEl.classList.toggle("bad", bad);
      if (bad) outEl.textContent = plain + "\n\n（密码不对，解出来还是乱码）";
    });

    if (clrEl) clrEl.addEventListener("click", function () {
      inEl.value = ""; outEl.hidden = true; outEl.textContent = "";
    });
  }

  function boot() { initCounter(); initAnchors(); initDecoder(); }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
