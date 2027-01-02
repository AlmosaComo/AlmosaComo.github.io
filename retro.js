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

  function boot() { initCounter(); initAnchors(); }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
