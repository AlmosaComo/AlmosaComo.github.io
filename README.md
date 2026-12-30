# Almosa · 世界观共创

> 一片还没被写完的大陆 —— 每一块砖，都由你的 commit 垒上去。

**在线地址：<https://almosacomo.github.io/>**

## 这是什么

Almosa 是一个开放的**世界观共创**项目。所有设定都活在 GitHub 上，本页负责把它们实时抓上来展示：

| 分类 | 仓库 | 写什么 |
|---|---|---|
| 世界总纲 | [`almosa-world`](https://github.com/AlmosaComo/almosa-world) | 法则、纪年、世界结构 |
| 人物 | [`almosa-characters`](https://github.com/AlmosaComo/almosa-characters) | 角色档案卡 |
| 地区 | [`almosa-regions`](https://github.com/AlmosaComo/almosa-regions) | 地理、城邦、气候 |
| 科技 | [`almosa-tech`](https://github.com/AlmosaComo/almosa-tech) | 装置、能源、禁忌技术 |
| 阵营 | [`almosa-factions`](https://github.com/AlmosaComo/almosa-factions) | 势力、教会、军团 |
| 传说 | [`almosa-lore`](https://github.com/AlmosaComo/almosa-lore) | 神话、口传、未解之谜 |

## 怎么往里加设定

1. 打开任意分类仓库，**新建一个 `条目名.md`**。
2. 开头写 front matter：

   ```markdown
   ---
   title: 条目名
   tags: [character]
   updated: 2026-12-30
   ---

   正文……
   ```

3. 提交。本页会在 60 秒内（直连 GitHub API）或 15 分钟内（定时快照）把它展出来。

> 没有 GitHub 账号？每个仓库的 Issues 都可以用来投稿和讨论。

## 这个站点怎么做到「实时」

两条腿走路：

1. **浏览器直连 GitHub API** —— `app.js` 直接读 `AlmosaComo/*` 六个仓库的 contents，提交即见，60 秒级。
2. **Action 定时快照** —— `.github/workflows/sync.yml` 每 15 分钟把六个仓库的 `*.md` 汇总成 `feed.json` / `feed.xml`（RSS 可直接订阅）。GitHub API 限流时页面自动回退到快照。

分类仓库里还放了 `notify.yml`：推送到 `main` 时向本仓发 `repository_dispatch`，快照立刻重建（需要在该仓库配置 `HUB_DISPATCH_TOKEN` secret，值为有 repo 权限的 PAT）。

## 结构

```
index.html     页面骨架
style.css      黑银主题（沿用个人站的编辑式卡片语言）
app.js         拉取 / 渲染 / 小型 Markdown 渲染器 / 详情浮层
feed.json      快照数据（Action 生成）
feed.xml       RSS
.github/workflows/sync.yml      定时同步
.github/scripts/snapshot.py     同步脚本
```

## 许可

设定内容版权归各位作者所有；站点代码 MIT。欢迎随便改样式和逻辑，把它变成你自己的世界。
