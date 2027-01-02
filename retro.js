/* Almosa · 古早个人主页 —— 只做门面，不含设定内容
 * 1) 访客计数器：随机一个 6 位数，存 localStorage，每次访问 +1
 * 2) 同页 hash 锚点平滑滚动
 */
(function () {
  "use strict";

  var KEY = "almosa.retro.counter";

  function initCounter() {
    var el = document.getElementById("counter");
    if (!el) return;
    var n = 0;
    try {
      n = parseInt(localStorage.getItem(KEY) || "0", 10) || 0;
    } catch (e) { n = 0; }
    if (!n) n = 12344 + Math.floor(Math.random() * 400);
    n += 1;
    try { localStorage.setItem(KEY, String(n)); } catch (e) {}
    el.textContent = String(n).padStart(6, "0");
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
