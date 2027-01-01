/* Almosa · 昼夜主题
 * 06:00–19:00 → 千禧旧核（大理石熔岩 · 钴蓝天空/荧光草地/玻璃高光）
 * 其余时间   → 霓虹闪烁（大理石熔岩 · 品红/青 高饱和霓虹）
 * 两套都跑同一套 MarbleLava 流体着色器，只换调色板；夜间再叠加闪烁。
 */
(function () {
  "use strict";

  // 千禧年 / Y2K 旧核：钴蓝天空 + 荧光草地 + 玻璃高光
  var PAL_DAY = {
    light: [0.82, 0.95, 1.00],
    mid:   [0.02, 0.36, 0.98],
    dark:  [0.14, 0.56, 0.04],
    theme: 1
  };
  // 霓虹闪烁：品红 / 青 / 深夜紫
  var PAL_NIGHT = {
    light: [0.90, 0.24, 0.84],
    mid:   [0.14, 0.62, 0.90],
    dark:  [0.03, 0.02, 0.11],
    theme: 0
  };

  function isDay(d) {
    var h = d.getHours();
    return h >= 6 && h < 19;
  }

  function apply() {
    var day = isDay(new Date());
    var mode = day ? "day" : "night";
    document.documentElement.setAttribute("data-theme", mode);
    if (window.MarbleLava && window.MarbleLava.setPalette) {
      window.MarbleLava.setPalette(day ? PAL_DAY : PAL_NIGHT);
      window.MarbleLava.current = day ? "oldcore-day" : "neon-night";
    }
    try { localStorage.setItem("almosa.theme", mode); } catch (e) {}
    return mode;
  }

  // 首帧前先落 data-theme，避免闪一下错的配色
  document.documentElement.setAttribute("data-theme", isDay(new Date()) ? "day" : "night");

  window.AlmosaTheme = { isDay: isDay, apply: apply, PAL_DAY: PAL_DAY, PAL_NIGHT: PAL_NIGHT };

  function boot() {
    apply();
    // 每分钟校正一次（跨 6:00 / 19:00 边界时自动换场）
    setInterval(apply, 60000);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) apply();
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
