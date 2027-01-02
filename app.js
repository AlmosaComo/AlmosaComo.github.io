/* Almosa · 官方门户 · 观察记录实时登记 */
(function () {
  "use strict";

  var OWNER = "AlmosaComo";
  var CATEGORIES = [
    { repo: "almosa-world",      name: "世界总纲", en: "World",      desc: "物理法则、纪年、世界的整体结构。" },
    { repo: "almosa-characters", name: "人物",     en: "Characters", desc: "登场者的档案卡：身份、能力、关系与命运。" },
    { repo: "almosa-regions",    name: "地区",     en: "Regions",    desc: "地理、城邦、气候与势力范围。" },
    { repo: "almosa-tech",       name: "科技",     en: "Technology", desc: "技术树、装置、能源体系与它们带来的代价。" },
    { repo: "almosa-factions",   name: "阵营",     en: "Factions",   desc: "势力、教会、军团、商会与它们的账本。" },
    { repo: "almosa-lore",       name: "传说",     en: "Lore",       desc: "神话、宗教、口传史诗与未解之谜。" }
  ];
  var CACHE_KEY = "almosa.feed.v1";
  var CACHE_TTL = 120 * 1000; // 2 分钟

  var feed = [];       // {repo, name, en, path, title, time, body, excerpt, sha}
  var activeCat = "all";
  var state = { loading: false };

  // ── helpers ─────────────────────────────────────────────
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

  function b64decode(b64) {
    var s = atob(String(b64 || "").replace(/\s/g, ""));
    try {
      var bin = new Uint8Array(s.length);
      for (var i = 0; i < s.length; i++) bin[i] = s.charCodeAt(i);
      return new TextDecoder("utf-8").decode(bin);
    } catch (e) {
      return s;
    }
  }

  // ── tiny markdown (headings, lists, table, quote, code, bold, inline code) ──
  function md(src) {
    src = String(src || "").replace(/\r\n?/g, "\n");

    // split out fenced code blocks first
    var blocks = [];
    src = src.replace(/```([\s\S]*?)```/g, function (_, body) {
      blocks.push(body.replace(/^\n/, ""));
      return "\u0000CODE" + (blocks.length - 1) + "\u0000";
    });

    src = esc(src);

    var lines = src.split("\n");
    var out = [];
    var i = 0;
    var inList = null; // 'ul' | 'ol' | null

    function inline(s) {
      s = s.replace(/`([^`]+)`/g, "<code>$1</code>");
      s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
      s = s.replace(/(^|[\s(])\*([^*\n]+)\*/g, "$1<em>$2</em>");
      s = s.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
      return s;
    }

    function closeList() {
      if (inList) { out.push("</" + inList + ">"); inList = null; }
    }

    while (i < lines.length) {
      var line = lines[i];

      // placeholder for code block
      var cm = line.match(/^\u0000CODE(\d+)\u0000$/);
      if (cm) {
        closeList();
        out.push('<pre class="code">' + esc(blocks[+cm[1]]) + "</pre>");
        i++; continue;
      }

      // table
      if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
        closeList();
        var rows = [line];
        i += 2;
        while (i < lines.length && /^\s*\|/.test(lines[i])) { rows.push(lines[i]); i++; }
        var cells = function (r) {
          var c = r.trim().replace(/^\|/, "").replace(/\|$/, "");
          return c.split("|").map(function (x) { return inline(x.trim()); });
        };
        var html = "<table><thead><tr>" + cells(rows[0]).map(function (h) { return "<th>" + h + "</th>"; }).join("") + "</tr></thead><tbody>";
        for (var r = 1; r < rows.length; r++) {
          html += "<tr>" + cells(rows[r]).map(function (c) { return "<td>" + c + "</td>"; }).join("") + "</tr>";
        }
        html += "</tbody></table>";
        out.push(html);
        continue;
      }

      // heading
      var h = line.match(/^(#{1,6})\s+(.*)$/);
      if (h) {
        closeList();
        out.push("<h" + h[1].length + ">" + inline(h[2]) + "</h" + h[1].length + ">");
        i++; continue;
      }

      // quote
      if (/^\s*>\s?/.test(line)) {
        closeList();
        out.push("<blockquote>" + inline(line.replace(/^\s*>\s?/, "")) + "</blockquote>");
        i++; continue;
      }

      // unordered list
      var ul = line.match(/^\s*[-*+]\s+(.*)$/);
      if (ul) {
        if (inList !== "ul") { closeList(); out.push("<ul>"); inList = "ul"; }
        out.push("<li>" + inline(ul[1]) + "</li>");
        i++; continue;
      }
      // ordered list
      var ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
      if (ol) {
        if (inList !== "ol") { closeList(); out.push("<ol>"); inList = "ol"; }
        out.push("<li>" + inline(ol[1]) + "</li>");
        i++; continue;
      }

      // blank
      if (/^\s*$/.test(line)) { closeList(); i++; continue; }

      // paragraph (collect consecutive non-blank, non-special lines)
      closeList();
      var para = [line];
      i++;
      while (i < lines.length && !/^\s*$/.test(lines[i]) &&
             !/^(#{1,6})\s/.test(lines[i]) && !/^\s*[-*+]\s+/.test(lines[i]) &&
             !/^\s*\d+[.)]\s+/.test(lines[i]) && !/^\s*\|/.test(lines[i]) &&
             !/^\s*>\s?/.test(lines[i]) && !/^\u0000CODE/.test(lines[i])) {
        para.push(lines[i]); i++;
      }
      out.push("<p>" + inline(para.join(" ")) + "</p>");
    }
    closeList();
    return out.join("\n");
  }

  // ── front matter ────────────────────────────────────────
  function parseDoc(text) {
    var t = String(text || "");
    var meta = {};
    var m = t.match(/^---\s*\n([\s\S]*?)\n---\s*\n/);
    if (m) {
      m[1].split("\n").forEach(function (line) {
        var kv = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
        if (kv) {
          var v = kv[2].trim();
          if (kv[1] === "tags" && /^\[/.test(v)) {
            meta.tags = v.replace(/^\[|\]$/g, "").split(",").map(function (s) { return s.trim(); }).filter(Boolean);
          } else {
            meta[kv[1]] = v.replace(/^["']|["']$/g, "");
          }
        }
      });
      t = t.slice(m[0].length);
    }
    return { meta: meta, body: t };
  }

  function excerptOf(body) {
    return String(body || "")
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/^---[\s\S]*?\n---/g, " ")
      .replace(/^\s*#{1,6}\s+/gm, "")
      .replace(/^\s*[-*+]\s+/gm, "")
      .replace(/[>*_`|]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 160);
  }

  // ── GitHub fetch ────────────────────────────────────────
  function api(path) {
    return fetch("https://api.github.com" + path, { headers: { Accept: "application/vnd.github+json" } })
      .then(function (r) {
        if (r.status === 403 || r.status === 429) {
          throw new Error("GitHub 速率限制，稍后再试");
        }
        if (r.status === 404) return null;
        if (!r.ok) throw new Error("GitHub " + r.status);
        return r.json();
      });
  }

  function loadRepo(cat) {
    return api("/repos/" + OWNER + "/" + cat.repo + "/contents/")
      .then(function (list) {
        if (!Array.isArray(list)) return [];
        var files = list.filter(function (f) {
          return f.type === "file" && /\.md$/i.test(f.name) && !/^readme\.md$/i.test(f.name);
        });
        // only fetch 8 most recently named/unknown; we fetch all (cheap enough for a small repo)
        return Promise.all(files.map(function (f) {
          return api("/repos/" + OWNER + "/" + cat.repo + "/contents/" + encodeURIComponent(f.name))
            .then(function (d) {
              if (!d || !d.content) return null;
              var doc = parseDoc(b64decode(d.content));
              var title = doc.meta.title || f.name.replace(/\.md$/i, "");
              return {
                repo: cat.repo, name: cat.name, en: cat.en,
                path: f.name, title: title,
                time: (d.commit && d.commit.commit && (d.commit.commit.author || {}).date) || null,
                body: doc.body, meta: doc.meta,
                excerpt: excerptOf(doc.body),
                sha: d.sha,
                url: "https://github.com/" + OWNER + "/" + cat.repo + "/blob/main/" + encodeURIComponent(f.name)
              };
            });
        }));
      })
      .catch(function (e) { console.warn("[almosa]", cat.repo, e.message); return []; })
      .then(function (arr) { return arr.filter(Boolean); });
  }

  function applyFeed(all, source) {
    all.sort(function (a, b) { return new Date(b.time || 0) - new Date(a.time || 0); });
    feed = all;
    state.loading = false;
    renderCats(CATEGORIES.map(function (c) {
      return all.filter(function (x) { return x.repo === c.repo; }).length;
    }));
    renderChips();
    renderFeed();
    var ec = $("entry-count");
    if (ec) ec.textContent = all.length;
    setStatus("已登记 " + all.length + " 条观察记录 · " + fmtTime(new Date().toISOString()) +
              "（来源 " + source + "，每 2 分钟自动刷新）");
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), feed: all })); } catch (e) {}
  }

  // 1) 先读站点自带的 feed.json（由 GitHub Action 生成，无人值守也能更新）
  // 2) 失败则直接打 GitHub API（浏览器直连，60 秒级更新）
  function loadAll() {
    if (state.loading) return;
    state.loading = true;
    setStatus("读取中 …");
    fetch("feed.json?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("feed.json " + r.status); return r.json(); })
      .then(function (snap) {
        if (!snap || !Array.isArray(snap.items)) throw new Error("bad snapshot");
        return snap.items;
      })
      .then(function (all) { applyFeed(all, "feed.json"); })
      .catch(function () {
        return Promise.all(CATEGORIES.map(loadRepo)).then(function (groups) {
          var all = [];
          groups.forEach(function (g) { all = all.concat(g); });
          applyFeed(all, "GitHub API");
        });
      })
      .catch(function (e) {
        state.loading = false;
        setStatus("同步失败：" + e.message + " —— 点击右上角刷新重试。");
      });
  }

  function setStatus(t) { var el = $("feed-status"); if (el) el.textContent = t; }

  // ── render ──────────────────────────────────────────────
  function renderCats(counts) {
    var grid = $("cat-grid");
    if (!grid) return;
    grid.innerHTML = CATEGORIES.map(function (c, i) {
      return '<a class="cat-card" href="https://github.com/' + OWNER + '/' + c.repo + '" target="_blank" rel="noopener">' +
        '<div class="cat-head"><span class="cat-name">' + esc(c.name) + '</span>' +
        '<span class="cat-en">' + esc(c.en) + '</span></div>' +
        '<p class="cat-desc">' + esc(c.desc) + '</p>' +
        '<div class="cat-foot"><span class="count-pill">' + ((counts && counts[i]) || 0) + ' 条</span>' +
        '<span>' + esc(c.repo) + '</span></div></a>';
    }).join("");
  }

  function renderChips() {
    var wrap = $("filter-chips");
    if (!wrap) return;
    var counts = {};
    feed.forEach(function (it) { counts[it.repo] = (counts[it.repo] || 0) + 1; });
    var html = '<button class="chip' + (activeCat === "all" ? " active" : "") + '" data-cat="all" type="button">全部 ' + feed.length + "</button>";
    CATEGORIES.forEach(function (c) {
      html += '<button class="chip' + (activeCat === c.repo ? " active" : "") + '" data-cat="' + c.repo + '" type="button">' +
        esc(c.name) + " " + (counts[c.repo] || 0) + "</button>";
    });
    wrap.innerHTML = html;
  }

  function renderFeed() {
    var list = $("feed-list");
    if (!list) return;
    var items = activeCat === "all" ? feed : feed.filter(function (x) { return x.repo === activeCat; });
    if (!items.length) {
      list.innerHTML = '<p class="muted">这个分类还是空的 —— 它还没有登记过任何记录。</p>';
      return;
    }
    list.innerHTML = items.map(function (it, idx) {
      return '<article class="item" data-idx="' + feed.indexOf(it) + '">' +
        '<div class="item-side"><span class="badge">' + esc(it.name) + '</span>' +
        '<span class="item-time">' + esc(fmtTime(it.time)) + '</span></div>' +
        '<div><h4 class="item-title">' + esc(it.title) + '</h4>' +
        '<p class="item-excerpt">' + (esc(it.excerpt) || "（暂无摘要）") + '</p></div></article>';
    }).join("");
  }

  // ── modal ───────────────────────────────────────────────
  var modal = null;
  function openItem(it) {
    if (!modal) return;
    $("modal-badge").textContent = it.name + " · " + it.path;
    $("modal-title").textContent = it.title;
    $("modal-meta").textContent = "更新 " + fmtTime(it.time) + (it.meta && it.meta.tags ? " · " + it.meta.tags.join(" / ") : "");
    $("modal-body").innerHTML = md(it.body);
    $("modal-link").href = it.url;
    modal.hidden = false;
    document.body.style.overflow = "hidden";
  }
  function closeModal() {
    if (!modal) return;
    modal.hidden = true;
    document.body.style.overflow = "";
  }

  // ── wire up ─────────────────────────────────────────────
  document.addEventListener("DOMContentLoaded", function () {
    modal = $("modal");
    if (!modal) { /* 首页已把观察记录移入 wiki 子界面，无 modal 时静默降级 */ }
    var y = $("year"); if (y) y.textContent = new Date().getFullYear();

    var fc = $("filter-chips");
    if (fc) fc.addEventListener("click", function (e) {
      var b = e.target.closest(".chip");
      if (!b) return;
      activeCat = b.getAttribute("data-cat");
      renderChips(); renderFeed();
    });

    var fl = $("feed-list");
    if (fl) fl.addEventListener("click", function (e) {
      var el = e.target.closest(".item");
      if (!el) return;
      var it = feed[+el.getAttribute("data-idx")];
      if (it) openItem(it);
    });

    var rf = $("refresh");
    if (rf) rf.addEventListener("click", function () {
      try { localStorage.removeItem(CACHE_KEY); } catch (e) {}
      feed = []; loadAll();
    });

    if (modal) {
      var mc = $("modal-close");
      if (mc) mc.addEventListener("click", closeModal);
      modal.addEventListener("click", function (e) {
        if (e.target.hasAttribute("data-close")) closeModal();
      });
    }
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeModal();
    });

    // cached render first (instant), then refresh
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (raw) {
        var c = JSON.parse(raw);
        if (c && c.feed && Date.now() - c.t < CACHE_TTL) {
          feed = c.feed;
          renderCats(CATEGORIES.map(function (c2) { return feed.filter(function (x) { return x.repo === c2.repo; }).length; }));
          renderChips(); renderFeed();
          setStatus("来自缓存 · " + fmtTime(new Date(c.t).toISOString()) + "，正在刷新 …");
        }
      }
    } catch (e) {}

    loadAll();

    // 支持 feed.xml / 外链直接打开某一篇：?doc=xxx.md&repo=almosa-characters
    try {
      var q = new URLSearchParams(location.search);
      var qd = q.get("doc"), qr = q.get("repo");
      if (qd) {
        var tries = 0;
        var timer = setInterval(function () {
          tries++;
          var hit = feed.filter(function (x) { return x.path === qd && (!qr || x.repo === qr); })[0];
          if (hit) { clearInterval(timer); openItem(hit); }
          else if (tries > 40) clearInterval(timer);
        }, 500);
      }
    } catch (e) {}
    // keep it live: poll every 2 minutes
    setInterval(function () {
      if (!document.hidden) loadAll();
    }, 120000);
  });
})();
