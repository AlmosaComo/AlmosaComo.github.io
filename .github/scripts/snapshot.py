#!/usr/bin/env python3
"""CI 版快照生成：用仓库自带的 GITHUB_TOKEN 抓取 Almosa 六个设定仓，写出 feed.json / feed.xml。

只依赖标准库 + curl（Actions 的 ubuntu runner 都有）。
注意：contents API 单文件响应不带 commit 块，所以时间戳单独查 commits API。
"""
import base64, datetime, json, os, re, subprocess, sys, urllib.parse

TOKEN = os.environ.get("GH_ALMOSA_TOKEN") or os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN")
OWNER = os.environ.get("ALMOSA_OWNER", "AlmosaComo")
API = "https://api.github.com"
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

CATS = [
    ("almosa-world", "世界总纲", "World"),
    ("almosa-characters", "人物", "Characters"),
    ("almosa-regions", "地区", "Regions"),
    ("almosa-tech", "科技", "Technology"),
    ("almosa-factions", "阵营", "Factions"),
    ("almosa-lore", "传说", "Lore"),
]


def gh(path):
    out = subprocess.run(
        ["curl", "-s", "-H", f"Authorization: Bearer {TOKEN}",
         "-H", "Accept: application/vnd.github+json", f"{API}{path}"],
        capture_output=True, text=True).stdout
    try:
        return json.loads(out)
    except Exception:
        return None


def parse_doc(text):
    meta, t = {}, text
    if t.startswith("---"):
        parts = t.split("\n---\n", 1)
        if len(parts) == 2:
            head, t = parts[0][3:], parts[1]
            head = head[head.find("{")+1:head.rfind("}")] if "{" in head else head
            for line in head.split("\n"):
                line = line.strip()
                if ":" in line and not line.startswith("#"):
                    k, v = line.split(":", 1)
                    v = v.strip().strip('"\'')
                    if k.strip() == "tags" and v.startswith("["):
                        meta["tags"] = [x.strip() for x in v.strip("[]").split(",") if x.strip()]
                    else:
                        meta[k.strip()] = v
    return meta, t


def excerpt(t):
    t = re.sub(r"```[\s\S]*?```", " ", t)
    t = re.sub(r"^\s*#{1,6}\s+", "", t, flags=re.M)
    t = re.sub(r"^\s*[-*+]\s+", "", t, flags=re.M)
    t = re.sub(r"[>*_`|]", "", t)
    t = re.sub(r"\s+", " ", t).strip()
    return t[:160]


def main():
    items = []
    for repo, name, en in CATS:
        listing = gh(f"/repos/{OWNER}/{repo}/contents/")
        if not isinstance(listing, list):
            print("skip", repo, file=sys.stderr)
            continue
        for f in [f for f in listing if f.get("type") == "file"
                  and f["name"].lower().endswith(".md")
                  and not f["name"].lower().startswith("readme")]:
            d = gh(f"/repos/{OWNER}/{repo}/contents/{urllib.parse.quote(f['name'])}")
            if not isinstance(d, dict) or not d.get("content"):
                continue
            text = base64.b64decode(d["content"]).decode("utf-8", "replace")
            meta, body = parse_doc(text)

            ts = None
            cm = gh(f"/repos/{OWNER}/{repo}/commits?path={urllib.parse.quote(f['name'])}&per_page=1")
            if isinstance(cm, list) and cm:
                ts = (cm[0].get("commit", {}).get("author") or {}).get("date")

            items.append({
                "repo": repo, "name": name, "en": en, "path": f["name"],
                "title": meta.get("title", f["name"][:-3]),
                "meta": meta,
                "time": ts,
                "body": body,
                "excerpt": excerpt(body) or "（暂无摘要）",
                "url": f"https://github.com/{OWNER}/{repo}/blob/main/{urllib.parse.quote(f['name'])}",
            })

    items.sort(key=lambda x: x.get("time") or "", reverse=True)
    now = datetime.datetime.now().astimezone().isoformat(timespec="seconds")

    with open(os.path.join(ROOT, "feed.json"), "w", encoding="utf-8") as fp:
        json.dump({"updated": now, "owner": OWNER, "items": items}, fp, ensure_ascii=False, indent=1)

    esc = lambda s: (str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"))
    xi = ['<?xml version="1.0" encoding="UTF-8"?>', '<rss version="2.0"><channel>',
          '<title>Almosa · 最新设定</title>', '<link>https://almosacomo.github.io/</link>',
          '<description>Almosa 世界观共创 —— 每有一条设定提交，这里就多一条。</description>',
          f'<lastBuildDate>{esc(now)}</lastBuildDate>']
    for it in items:
        link = f"https://almosacomo.github.io/?doc={urllib.parse.quote(it['path'])}&amp;repo={it['repo']}"
        xi += ["<item>", f"<title>{esc(it['title'])}</title>", f"<link>{link}</link>",
               f'<guid isPermaLink="false">{esc(it["repo"] + "/" + it["path"])}</guid>',
               f'<category>{esc(it["name"])}</category>',
               f'<description>{esc(it["excerpt"])}</description>',
               f'<pubDate>{esc(it.get("time") or now)}</pubDate>', "</item>"]
    xi.append("</channel></rss>")
    with open(os.path.join(ROOT, "feed.xml"), "w", encoding="utf-8") as fp:
        fp.write("\n".join(xi))
    print(f"snapshot: {len(items)} items -> feed.json / feed.xml")


if __name__ == "__main__":
    main()
