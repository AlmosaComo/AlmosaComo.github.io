/* Almosa 百科 · 隐藏互动「合众为一」
 * 搜索「合众为一」→ 出现一个拖球小游戏
 * 把外面所有小球拖进大圆 → 出现下载链接（tar.xz 压缩包）
 */
window.AlmosaDin = {
  query: "合众为一",
  title: "合众为一",
  author: "Din Din",
  date: "2012年6月18日",
  tags: ["观察记录", "意识融合", "合众为一"],
  html: [
    '<p class="hint">把外面所有的球，都拖进中间那个大圆里。</p>',
    '<div class="dd-stage" id="dd-stage">',
    '  <div class="dd-target" id="dd-target"></div>',
    '  <div class="dd-ball" style="left:6%;top:10%"></div>',
    '  <div class="dd-ball" style="left:78%;top:8%"></div>',
    '  <div class="dd-ball" style="left:88%;top:58%"></div>',
    '  <div class="dd-ball" style="left:70%;top:82%"></div>',
    '  <div class="dd-ball" style="left:30%;top:86%"></div>',
    '  <div class="dd-ball" style="left:8%;top:64%"></div>',
    '  <div class="dd-ball" style="left:44%;top:6%"></div>',
    '  <div class="dd-ball" style="left:12%;top:34%"></div>',
    '</div>',
    '<div class="dd-done" id="dd-done" hidden>',
    '  <p class="dd-done-t">……都合在一起了。</p>',
    '  <p><a class="dd-link" href="https://raw.githubusercontent.com/Dracox-Mao/almosa-archive/main/dindin-archive.tar.xz" download>下载 · dindin-archive.tar.xz</a></p>',
    '</div>'
  ].join("")
};
