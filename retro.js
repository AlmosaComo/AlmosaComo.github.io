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
      // 解出来的结果若是乱码 → 大部分字符落在「无意义码位」（非 ASCII / 非常用汉字 /
      // 非常用标点 / 非 CJK 扩展）；有正常文字时，空格与常见标点会大量出现。
      if (!s) return false;
      var good = 0, n = 0;
      for (var i = 0; i < s.length; i++) {
        var cp = s.codePointAt(i);
        if (cp > 0xffff) i++;             // astral
        n++;
        if ((cp >= 0x20 && cp <= 0x7e) ||                    // 拉丁/数字/空格/标点
            (cp >= 0x4e00 && cp <= 0x9fff) ||                 // CJK 常用
            (cp >= 0x3000 && cp <= 0x303f) ||                 // CJK 标点
            (cp >= 0xff00 && cp <= 0xffef)) good++;           // 全角
      }
      return n > 0 && good / n < 0.5;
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
