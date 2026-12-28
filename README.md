# 我的博客（GitHub Pages 极简版）

一个不用构建、没有依赖的帖子博客：写 `.md` → push → 自动上线。
风格极简（白底、单列、720px），支持**卡片预览**、**点击读全文**、**模糊搜索**、**新文章自动同步**。

## 目录结构

```
.
├─ index.html                 # 页面骨架
├─ assets/
│  ├─ style.css               # 样式（含深色模式、移动端适配）
│  └─ app.js                  # 读取 md、渲染、搜索、轮询更新
├─ posts/
│  ├─ index.json              # 文章清单（由 Action 自动生成，也可手改）
│  ├─ hello-world.md
│  ├─ 2026-12-27-search.md
│  └─ 2026-12-26-write.md
├─ .github/workflows/deploy.yml   # push 后生成清单并部署 Pages
└─ .nojekyll                  # 关闭 Jekyll 处理，加快发布
```

一篇文章就是一个 `.md` 文件，标题、日期、标签写在文件顶部的 front-matter 里：

```yaml
---
title: 文章标题        # 必填（没有就用正文的第一个 # 标题）
date: 2026-12-29       # 排序用；缺省时从文件名取
tags: [随笔, 工具]     # 可选
summary: 一句话摘要    # 可选，缺省自动截取正文前 120 字
---
```

## 三步上线

1. **建仓库**：新建一个仓库，比如 `myblog`（想用主域名就命名成 `你的用户名.github.io`）。
2. **传文件**：把这个目录里的全部内容（含 `.github`、`.nojekyll`）推到 `main` 分支。
3. **开 Pages**：仓库 **Settings → Pages → Source** 选 **GitHub Actions**（不要选分支）。

推完等 Actions 跑完（约 30–60 秒），地址是：

- 仓库名为 `用户名.github.io` → `https://用户名.github.io`
- 其他仓库名 → `https://用户名.github.io/仓库名/`

以后写文章只要：

```bash
git add . && git commit -m "新文章" && git push
```

Action 会重新生成 `posts/index.json` 并部署；页面每 45 秒静默检查一次清单，发现变化会自动刷新列表并提示「已同步最新文章」，不用手动刷新。

## 功能说明

| 功能 | 实现方式 |
|---|---|
| 卡片预览 | 列表显示标题、日期、标签、两行摘要；点击进全文页，URL 带 `#/文件名.md`，可直接分享 |
| 模糊搜索 | 纯前端：按顺序匹配即可命中（输入「模搜」能找到「模糊搜索」），标题权重最高，其次标签，最后正文；命中处高亮 |
| 实时同步 | 轮询 `posts/index.json`（走 Pages CDN，不消耗 API 配额），只比对清单签名，有变化才重新拉文章 |
| 写作预览 | 本地直接双击 `index.html?demo=1` 可看样式与排版效果（演示数据） |
| 无依赖 | 自带的极简 Markdown 渲染器，不引任何 CDN，国内访问不受影响 |

## 想改成自己的

打开 `assets/app.js` 顶部：

```js
var CFG = {
  siteTitle: '我的博客',   // 站点名
  owner: '',              // 留空自动从域名推断
  repo: '',               // 留空自动推断
  branch: 'main',
  dir: 'posts',           // 文章目录
  pollMs: 45000           // 同步检查间隔
};
```

- 改用 `docs/` 目录：把文章挪进去，并把 `dir` 改成 `docs`，同时改 `deploy.yml` 里的 `glob('posts/*.md')`。
- 站点部署在子路径（`用户名.github.io/仓库名/`）时无需改配置，页面内部全是相对路径。

## 自定义域名

1. 仓库根目录加文件 `CNAME`，内容写裸域名，例如 `blog.example.com`。
2. DNS 里给该域名加一条 `CNAME` 记录指向 `你的用户名.github.io`。
3. Settings → Pages → Custom domain 填入域名，勾选 **Enforce HTTPS**。

## 常见问题

- **页面 404**：Pages 的 Source 必须是 **GitHub Actions**，且第一次部署完成后才有地址（Actions 页签能看到进度）。
- **样式没生效**：确认 `assets/` 目录一起上传了，且文件名大小写一致（Linux 构建区分大小写）。
- **新文章不出现**：看 Actions 是否成功、`posts/index.json` 里是否有该文件名；若没开 Action，就手动把文件名加进 `index.json` 的数组。
- **仓库必须 public**：免费账号的 Pages 只对公开仓库开放（私有仓库需要 Pro/Team）。
- **不想用 Action**：删掉 `.github` 目录，每次加文章时手动编辑 `posts/index.json`；若连 `index.json` 都不想维护，页面会退化为调用 GitHub API 列目录（每小时 60 次的匿名限额，够个人博客用）。

## 本地预览

想本地看真实效果（而不是演示数据），任选一种起个静态服务：

```bash
python -m http.server 8000      # 然后访问 http://localhost:8000
npx serve .
```

直接双击 `index.html` 时浏览器会拦截 `file://` 的 fetch，所以只能用 `?demo=1` 看排版；要加载真实文章请用上面的方式。
