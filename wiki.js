/* Almosa 百科 · 观察记录 → 维基式条目界面
 * 数据源：feed.json（同目录）。hash 路由：#all / #doc=<path> / #q=<text>
 */
(function () {
  "use strict";

  var CATS = [
    { repo: "almosa-world",      name: "世界总纲", icon: "icons/noto-globe.svg" },
    { repo: "almosa-characters", name: "人物",     icon: "icons/noto-book.svg" },
    { repo: "almosa-regions",    name: "地区",     icon: "icons/noto-cardbox.svg" },
    { repo: "almosa-tech",       name: "科技",     icon: "icons/noto-desktop.svg" },
    { repo: "almosa-factions",   name: "阵营",     icon: "icons/noto-scroll.svg" },
    { repo: "almosa-lore",       name: "传说",     icon: "icons/noto-books.svg" }
  ];

  var items = [];
  var byPath = {};
  var query = "";
  var state = { loading: false };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function fmtTime(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso).slice(0, 10);
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }

  // ── markdown（与门户一致的精简渲染） ────────────────────────
  function md(src) {
    src = String(src || "").replace(/\r\n?/g, "\n");
    var blocks = [];
    src = src.replace(/```([\s\S]*?)```/g, function (_, body) {
      blocks.push(body.replace(/^\n/, ""));
      return "\u0000C" + (blocks.length - 1) + "\u0000";
    });
    src = esc(src);
    var lines = src.split("\n"), out = [], i = 0, inList = null;

    function inline(s) {
      s = s.replace(/`([^`]+)`/g, "<code>$1</code>");
      s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
      s = s.replace(/(^|[\s(])\*([^*\n]+)\*/g, "$1<em>$2</em>");
      s = s.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
      return s;
    }
    function closeList() { if (inList) { out.push("</" + inList + ">"); inList = null; } }

    while (i < lines.length) {
      var line = lines[i];

      var cm = line.match(/^\u0000C(\d+)\u0000$/);
      if (cm) { closeList(); out.push('<pre class="code">' + esc(blocks[+cm[1]]) + "</pre>"); i++; continue; }

      if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
        closeList();
        var rows = [line]; i += 2;
        while (i < lines.length && /^\s*\|/.test(lines[i])) { rows.push(lines[i]); i++; }
        var cells = function (r) {
          var c = r.trim().replace(/^\|/, "").replace(/\|$/, "");
          return c.split("|").map(function (x) { return inline(x.trim()); });
        };
        var html = "<table><thead><tr>" + cells(rows[0]).map(function (h) { return "<th>" + h + "</th>"; }).join("") + "</tr></thead><tbody>";
        for (var r = 1; r < rows.length; r++) {
          html += "<tr>" + cells(rows[r]).map(function (c) { return "<td>" + c + "</td>"; }).join("") + "</tr>";
        }
        out.push(html + "</tbody></table>");
        continue;
      }

      var h = line.match(/^(#{1,6})\s+(.*)$/);
      if (h) { closeList(); out.push("<h" + h[1].length + ">" + inline(h[2]) + "</h" + h[1].length + ">"); i++; continue; }

      if (/^\s*(&gt;|>)\s?/.test(line)) { closeList(); out.push("<blockquote>" + inline(line.replace(/^\s*(&gt;|>)\s?/, "")) + "</blockquote>"); i++; continue; }

      var ul = line.match(/^\s*[-*+]\s+(.*)$/);
      if (ul) { if (inList !== "ul") { closeList(); out.push("<ul>"); inList = "ul"; } out.push("<li>" + inline(ul[1]) + "</li>"); i++; continue; }
      var ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
      if (ol) { if (inList !== "ol") { closeList(); out.push("<ol>"); inList = "ol"; } out.push("<li>" + inline(ol[1]) + "</li>"); i++; continue; }

      if (/^\s*$/.test(line)) { closeList(); i++; continue; }

      closeList();
      var para = [line]; i++;
      while (i < lines.length && !/^\s*$/.test(lines[i]) &&
             !/^(#{1,6})\s/.test(lines[i]) && !/^\s*[-*+]\s+/.test(lines[i]) &&
             !/^\s*\d+[.)]\s+/.test(lines[i]) && !/^\s*\|/.test(lines[i]) &&
             !/^\s*(&gt;|>)\s?/.test(lines[i]) && !/^\u0000C/.test(lines[i])) { para.push(lines[i]); i++; }
      out.push("<p>" + inline(para.join(" ")) + "</p>");
    }
    closeList();
    return out.join("\n");
  }

  // ── 数据 ───────────────────────────────────────────────────
  function load() {
    if (state.loading) return;
    state.loading = true;
    fetch("feed.json?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("feed.json " + r.status); return r.json(); })
      .then(function (snap) {
        items = (snap && snap.items) || [];
        items.sort(function (a, b) { return new Date(b.time || 0) - new Date(a.time || 0); });
        byPath = {};
        items.forEach(function (it) { byPath[it.path] = it; });
        state.loading = false;
        $("count-entries").textContent = items.length;
        renderNav();
        renderIndex();
        route();
      })
      .catch(function (e) {
        state.loading = false;
        var el = $("index-cats");
        if (el) el.innerHTML = '<p class="empty">读取失败：' + esc(e.message) + "</p>";
      });
  }

  // ── 侧栏 ───────────────────────────────────────────────────
  function renderNav() {
    var nav = $("cat-nav");
    if (!nav) return;
    var html = '<li><a href="#all">全部条目</a></li>';
    CATS.forEach(function (c) {
      var n = items.filter(function (x) { return x.repo === c.repo; }).length;
      html += '<li><a href="#cat=' + c.repo + '"><img class="ic" src="' + c.icon + '" alt="">' + esc(c.name) + "</a> <span style='color:#888'>(" + n + ")</span></li>";
    });
    nav.innerHTML = html;
    var stat = $("side-stat");
    if (stat) {
      var n2 = {};
      items.forEach(function (it) { n2[it.repo] = (n2[it.repo] || 0) + 1; });
      stat.innerHTML = CATS.map(function (c) {
        return esc(c.name) + "：" + (n2[c.repo] || 0);
      }).join("<br>") + "<br><br>合计 " + items.length + " 条";
    }
  }

  // ── 首页索引 ───────────────────────────────────────────────
  function renderIndex() {
    var box = $("index-cats");
    if (!box) return;
    var html = "";
    CATS.forEach(function (c) {
      var list = items.filter(function (x) { return x.repo === c.repo; });
      html += '<div class="cat-block" id="cat-' + c.repo + '">';
      html += '<h2><img class="cat-ic" src="' + c.icon + '" alt="">' + esc(c.name) + ' <span class="cnt">' + list.length + ' 条</span></h2>';
      if (!list.length) {
        html += '<p class="empty">这个分区还没有条目。</p>';
      } else {
        html += '<ul class="entry-list">';
        list.forEach(function (it) {
          html += '<li><img class="doc-ic" src="icons/noto-page.svg" alt=""><a href="#doc=' + encodeURIComponent(it.path) + '">' + esc(it.title) + "</a>" +
            '<span class="tagline">' + esc(it.excerpt || "").slice(0, 46) + "</span>" +
            '<span class="date">' + esc(fmtTime(it.time)) + "</span></li>";
        });
        html += "</ul>";
      }
      html += "</div>";
    });
    box.innerHTML = html;

    var rec = $("recent-list");
    if (rec) {
      rec.innerHTML = items.slice(0, 12).map(function (it) {
        return '<li><span class="when">' + esc(fmtTime(it.time)) + '</span><a href="#doc=' + encodeURIComponent(it.path) + '">' + esc(it.title) + "</a></li>";
      }).join("");
    }
  }

  // ── 条目页 ─────────────────────────────────────────────────
  function showView(id) {
    ["view-index", "view-entry", "view-missing"].forEach(function (v) {
      var el = $(v);
      if (el) el.hidden = v !== id;
    });
  }

  function openEntry(it) {
    showView("view-entry");
    $("e-title").textContent = it.title;
    $("e-sub").textContent = it.name + " · " + it.path;
    var tags = (it.meta && it.meta.tags) || [];
    $("e-meta").innerHTML =
      "最后更新 " + esc(fmtTime(it.time)) +
      (tags.length ? tags.map(function (t) { return '<span class="tag">' + esc(t) + "</span>"; }).join("") : "");
    var bodyHtml = md(it.body || "");
    // 正文里的第一个 h1 与条目标题重复时去掉（标题已在页头）
    bodyHtml = bodyHtml.replace(/^\s*<h1>[\s\S]*?<\/h1>\s*/, "");
    $("e-body").innerHTML = bodyHtml;
    $("e-foot").innerHTML =
      '<a href="' + esc(it.url) + '" target="_blank" rel="noopener">查看 GitHub 原始档案 ↗</a>' +
      ' &nbsp;·&nbsp; <a href="#all">返回条目索引</a>';
    window.scrollTo(0, 0);
    document.title = it.title + " - Almosa 百科";
  }

  // ── 隐藏词条 ─────────────────────────────────────────────
  function openHidden() {
    var hd = window.AlmosaHidden;
    if (!hd) { openMissing("hidden"); return; }
    showView("view-entry");
    $("e-title").textContent = hd.title;
    $("e-sub").textContent = hd.name + " · " + hd.title;
    $("e-meta").innerHTML = hd.tagline;
    $("e-body").innerHTML = hd.html;
    $("e-foot").innerHTML = '';
    document.title = hd.title + " - Almosa 百科";
    window.scrollTo(0, 0);
  }

  // ── 隐藏互动：合众为一（拖球游戏 → 下载） ──────────────────
  function openDin() {
    var d = window.AlmosaDin;
    if (!d) { openMissing("合众为一"); return; }
    showView("view-entry");
    $("e-title").textContent = d.title;
    $("e-sub").textContent = d.author + " · " + d.date;
    $("e-meta").innerHTML = (d.tags || []).map(function (t) {
      return '<span class="tag">' + esc(t) + '</span>';
    }).join("");
    $("e-body").innerHTML = d.html;
    $("e-foot").innerHTML = "";
    document.title = d.title + " - Almosa 百科";
    window.scrollTo(0, 0);
    bindDindinGame();
  }

  // 拖球游戏：把外面所有球拖进大圆里（pointer 拖动，单一实现）
  function bindDindinGame() {
    var stage = document.getElementById("dd-stage");
    if (!stage) return;
    var big = document.getElementById("dd-target");
    var balls = [].slice.call(stage.querySelectorAll(".dd-ball"));
    var doneEl = document.getElementById("dd-done");
    var need = balls.length;

    // 球初始用 % 定位 → 统一改成 px，免得后面混算
    var sr0 = stage.getBoundingClientRect();
    balls.forEach(function (b) {
      var sb = b.getBoundingClientRect();
      b.style.left = (sb.left - sr0.left) + "px";
      b.style.top = (sb.top - sr0.top) + "px";
    });

    function inBig(ball) {
      var sb = ball.getBoundingClientRect(), st = big.getBoundingClientRect();
      var cx = sb.left + sb.width / 2, cy = sb.top + sb.height / 2;
      var bx = st.left + st.width / 2, by = st.top + st.height / 2;
      return Math.hypot(cx - bx, cy - by) <= st.width / 2;
    }
    function check() {
      var got = 0;
      balls.forEach(function (b) {
        if (b.dataset.in !== "1" && inBig(b)) {
          b.dataset.in = "1"; b.classList.add("in");
        }
        if (b.dataset.in === "1") got++;
      });
      if (got >= need && doneEl) {
        doneEl.hidden = false;
        doneEl.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }

    var cur = null, grabDX = 0, grabDY = 0;

    stage.addEventListener("pointerdown", function (e) {
      var b = e.target.closest(".dd-ball");
      if (!b || b.dataset.in === "1") return;
      e.preventDefault();
      cur = b;
      // 记下：手指在球内的偏移（相对球左上角），全程用这个偏移
      var sb = b.getBoundingClientRect();
      grabDX = e.clientX - sb.left;
      grabDY = e.clientY - sb.top;
      try { stage.setPointerCapture(e.pointerId); } catch (err) {}
      b.classList.add("drag");
    });

    function onMove(e) {
      if (!cur) return;
      e.preventDefault();
      var sr = stage.getBoundingClientRect();
      var maxX = sr.width - cur.offsetWidth, maxY = sr.height - cur.offsetHeight;
      var x = e.clientX - sr.left - grabDX;
      var y = e.clientY - sr.top - grabDY;
      cur.style.left = Math.max(0, Math.min(maxX, x)) + "px";
      cur.style.top = Math.max(0, Math.min(maxY, y)) + "px";
    }
    function onUp() {
      if (!cur) return;
      cur.classList.remove("drag");
      cur = null;
      check();
    }
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerup", onUp);
    stage.addEventListener("pointercancel", onUp);

    check();
  }

  function openMissing(name) {
    showView("view-missing");
    $("missing-name").textContent = name;
    document.title = "没有这个条目 - Almosa 百科";
  }

  // ── 搜索 ───────────────────────────────────────────────────
  function runSearch(q) {
    query = (q || "").trim().toLowerCase();
    var box = $("index-cats");
    if (!box) return;
    if (!query) { showView("view-index"); renderIndex(); return; }
    var hits = items.filter(function (it) {
      return (it.title + " " + (it.body || "") + " " + it.path).toLowerCase().indexOf(query) >= 0;
    });
    // 隐藏词条：只有搜到它的关键词才出现
    var hidden = window.AlmosaHidden;
    var hitHidden = hidden && (hidden.query.toLowerCase().indexOf(query) >= 0 || query.indexOf(hidden.query.toLowerCase()) >= 0);
    // 「合众为一」—— 隐藏互动（拖球游戏 → 下载链接）
    var din = window.AlmosaDin;
    var hitDin = din && (din.query.toLowerCase().indexOf(query) >= 0 || query.indexOf(din.query.toLowerCase()) >= 0);
    showView("view-index");
    box.innerHTML = '<h2>搜索结果：' + esc(query) + ' <span class="cnt">' + (hits.length + (hitHidden ? 1 : 0) + (hitDin ? 1 : 0)) + ' 条</span></h2>' +
      (hitHidden ? '<ul class="entry-list"><li><a href="#hidden">' + esc(hidden.title) + '</a>' +
        '<span class="tagline">' + esc(hidden.tagline) + "</span></li></ul>" : "") +
      (hitDin ? '<ul class="entry-list"><li><a href="#dindin">' + esc(din.title) + '</a>' +
        '<span class="tagline">' + esc(din.author) + ' · ' + esc(din.date) + "</span></li></ul>" : "") +
      (hits.length
        ? '<ul class="entry-list">' + hits.map(function (it) {
            return '<li><a href="#doc=' + encodeURIComponent(it.path) + '">' + esc(it.title) + "</a>" +
              '<span class="tagline">' + esc(it.excerpt || "").slice(0, 60) + "</span>" +
              '<span class="date">' + esc(fmtTime(it.time)) + "</span></li>";
          }).join("") + "</ul>"
        : ((hitHidden || hitDin) ? "" : '<p class="empty">没有找到包含「' + esc(query) + '」的条目。</p>'));
    if ($("q")) $("q").value = query;
  }

  // ── 路由 ───────────────────────────────────────────────────
  function route() {
    var h = decodeURIComponent((location.hash || "").replace(/^#/, ""));
    if (!h || h === "all" || h === "top") {
      showView("view-index"); renderIndex(); document.title = "Almosa 百科";
      return;
    }
    if (h.indexOf("doc=") === 0) {
      var path = h.slice(4);
      var it = byPath[path];
      if (it) { openEntry(it); return; }
      // 找不到就查 feed 后再试
      openMissing(path);
      return;
    }
    if (h.indexOf("cat=") === 0) {
      showView("view-index");
      var repo = h.slice(4);
      var c = CATS.filter(function (x) { return x.repo === repo; })[0];
      if (c) {
        // 只留该分类
        var box = $("index-cats");
        var list = items.filter(function (x) { return x.repo === repo; });
        box.innerHTML = '<h2>' + esc(c.name) + ' <span class="cnt">' + list.length + " 条</span></h2>" +
          (list.length ? '<ul class="entry-list">' + list.map(function (it) {
            return '<li><a href="#doc=' + encodeURIComponent(it.path) + '">' + esc(it.title) + "</a>" +
              '<span class="tagline">' + esc(it.excerpt || "").slice(0, 60) + "</span>" +
              '<span class="date">' + esc(fmtTime(it.time)) + "</span></li>";
          }).join("") + "</ul>" : '<p class="empty">这个分区还没有条目。</p>');
      }
      return;
    }
    if (h.indexOf("q=") === 0) { runSearch(h.slice(2)); return; }
    if (h === "hidden" || h === "金汞齐") { openHidden(); return; }
    if (h === "dindin" || h === "合众为一") { openDin(); return; }
    if (h === "random") {
      if (!items.length) return;
      var pick = items[Math.floor(Math.random() * items.length)];
      location.hash = "doc=" + encodeURIComponent(pick.path);
      return;
    }
    // 未知 hash：当作条目名找
    var guess = items.filter(function (x) { return x.title === h; })[0];
    if (guess) { openEntry(guess); return; }
    openMissing(h);
  }

  // ── 启动 ───────────────────────────────────────────────────
  document.addEventListener("DOMContentLoaded", function () {
    window.addEventListener("hashchange", route);

    $("q-go").addEventListener("click", function () {
      var q = $("q").value.trim();
      if (q) location.hash = "q=" + encodeURIComponent(q);
      else location.hash = "all";
      if (!location.hash || location.hash === "#all") runSearch(q);
    });
    $("q").addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); $("q-go").click(); }
    });
    $("refresh").addEventListener("click", function () { state.loading = false; load(); });
    $("random-link").addEventListener("click", function (e) {
      e.preventDefault();
      if (!items.length) return;
      var pick = items[Math.floor(Math.random() * items.length)];
      location.hash = "doc=" + encodeURIComponent(pick.path);
    });

    load();
  });
})();
