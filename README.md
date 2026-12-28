# 我的博客 · ykms

极简 Markdown 博客，托管在 GitHub Pages：**不用构建、不用装环境、没有第三方 CDN**。
风格是白底单列 720px，支持卡片预览、点击读全文、模糊搜索、新内容自动同步。

- 线上地址：https://lzhaini.github.io/ykms/
- 仓库：https://github.com/LZHaini/ykms

## 目录结构

```
.
├─ index.html          # 页面骨架
├─ assets/
│  ├─ bg.jpg           # 全屏背景图（可直接换掉）
│  ├─ style.css        # 样式
│  └─ app.js           # 读 md、渲染、搜索、轮询更新
├─ posts/
│  ├─ index.json       # 文章清单（页面按它加载，改动后即刷新）
│  ├─ categories.json  # 类型清单（面板里增删改，决定首页的标签页）
│  ├─ hello-world.md
│  ├─ 2026-12-27-search.md
│  └─ 2026-12-26-write.md
├─ admin/              # 本地可视化管理面板（见下一节，只在你自己电脑上跑）
│  ├─ server.py        # 标准库 HTTP 服务：读写仓库 + git/gh
│  ├─ ui.html          # 界面骨架
│  ├─ ui.css           # 界面样式
│  └─ ui.js            # 界面逻辑
├─ 启动管理界面.bat      # 双击启动，自动打开 http://127.0.0.1:8787/
├─ p/                  # 【自动生成】每篇文章一个真路径静态页 p/<文章名>/index.html
├─ 404.html            # 未找到页面（GitHub Pages 会自动用它接管 404）
├─ robots.txt          # 抓取规则 + 指向 sitemap
├─ sitemap.xml         # 页面清单（面板每次重建文章索引时自动刷新）
├─ .github/workflows/deploy.yml   # 可选：开了 workflow 权限后用它自动生成清单
└─ .nojekyll           # 关闭 Jekyll 处理
```

## 本地可视化管理面板

不想敲 git 命令时，双击仓库根目录的 `启动管理界面.bat`（Windows，需要本机有 Python 3），浏览器会自动打开 `http://127.0.0.1:8787/`。

界面从左到右是三块：**项目结构**（文章 / 资源 / 其他文件，点一下就打开）、**编辑器**（类型、标题、日期 + Markdown 正文）、**底栏**（待提交改动 + 提交说明 + 同步按钮）。

| 操作 | 效果 |
|---|---|
| 选类型 | 首页 / 学习资料 / 收藏…（可自己加），写进文章 front-matter 的 `category`，直接决定它出现在哪个标签页 |
| 类型增删改查 | 左下「类型」区：`＋ 新增` 加类型；`✎` 改名（该类型下的文章一起改到新类型）；`✕` 删除（有文章就一起迁到「首页」）；每个类型后面跟着它下面的文章数 |
| 新建 / 编辑 / 删除 | 直接改工作区里的 `posts/*.md`，并自动重建 `posts/index.json`；删除后同步即下线 |
| 预览 | 右侧实时渲染 Markdown，`Ctrl+S` 保存 |
| 同步到 GitHub | `git add -A` → `commit` → `push`，然后自动轮询 Pages 构建状态，构建完成提示「已上线」并给出线上地址 |

要点：

- **同步失败怎么看**：底栏日志只留一行摘要，具体的失败原因和网络自检结果（`github.com:443` / `api.github.com:443` 通不通）会展开在底栏下方那块浅红提示里。推送本身最多退避重试 4 次；**提交已经在本地仓库里，重试失败也不丢内容**——网络恢复后再点一次「同步」会自动补推（`rev-list origin/main..HEAD` 还有余量就补推），不会重复提交。
- 类型清单存在 `posts/categories.json`，前端标签页就按它渲染（「首页」「关于」固定存在，其余按顺序排）；改了类型要同步一次线上才会变。
- 文章用了一个不存在的类型也没关系：保存或新建时会自动补进类型清单，标签不会丢。
- 服务只监听 `127.0.0.1`，不会被局域网其他机器访问；它不做任何鉴权，因为默认只有你自己在这台机器上用。
- 面板读写的就是这个仓库工作区，所以随时还能用命令行的 git 接管，不会有两套数据。
- 仓库里也带了这份面板代码（`admin/`），但它是本地工具，线上 `/admin/` 只是一份静态文件，没有服务端能力。

## 一篇文章就是一个 `.md` 文件，顶部写 front-matter

```yaml
---
title: 文章标题          # 必填（没有就用正文的第一个 # 标题）
date: 2026-12-29 10:30:00  # 排序和展示用；不写时间也行
category: 学习资料        # 可选，对应顶部「学习资料 / 收藏」标签；默认「首页」
tags: [随笔, 工具]        # 可选
summary: 一句话摘要       # 可选，缺省自动截取正文前 120 字
---
```

## 当前部署方式

Pages 的 Source 是 **Deploy from a branch → main / (root)**，也就是仓库内容原样发布，不需要 CI。
修改推送后约 30–60 秒生效。

## 发一篇新文章

1. 新建 `posts/2026-12-30-标题.md`，写好 front-matter 和正文；
2. 把文件名加进 `posts/index.json` 的数组：

   ```json
   { "posts": ["hello-world.md", "2026-12-27-search.md", "2026-12-26-write.md", "2026-12-30-标题.md"] }
   ```

3. 提交推送：

   ```bash
   git add . && git commit -m "新文章" && git push
   ```

页面每 45 秒静默比对一次清单，发现变化会自动刷新并提示「已同步最新文章」。

> 只想写文章、不想手动维护清单？往下看「开启自动清单」。

## 开启自动清单（可选，需要 workflow 权限）

仓库里已经带了 `.github/workflows/deploy.yml`，它会在每次 push 后扫描 `posts/*.md` 自动生成 `posts/index.json`，并把站点用 GitHub Actions 部署。
当前 gh 登录的 token 只有 `repo` 权限，推送 workflow 文件需要额外的 `workflow` 权限，所以这份文件暂时没纳入仓库（本机用 `.git/info/exclude` 忽略）。

要启用：

```bash
gh auth refresh -h github.com -s workflow     # 按提示在浏览器授权一次
# 允许推送 workflow 文件
git add .github/workflows/deploy.yml
git commit -m "ci: enable pages workflow"
git push
```

然后在 **Settings → Pages → Source** 改成 **GitHub Actions** 即可，以后加文章就不用再改 `index.json` 了。

## 功能说明

| 功能 | 实现 |
|---|---|
| 卡片预览 | 列表显示标题、日期、标签、两行摘要；点击进全文，URL 形如 `#/文件名.md`，可直接分享 |
| 文章目录 | 阅读页按正文里的 `## / ###` 自动生成右侧悬浮目录（宽屏固定在右上、跟随滚动高亮当前小节；窄屏折叠成正文上方的一块），点小节直接跳转，标题少于一节时自动隐藏 |
| 模糊搜索 | 纯前端顺序匹配（输入「模搜」能命中「模糊搜索」），标题权重最高、其次标签、最后正文，命中高亮；`/` 聚焦、`Esc` 清空 |
| 分页 | 列表底部「首页 / 上一页 / 总 x/y 页 / 下一页 / 尾页」，每页默认 10 篇（`listPageSize`），切类型、改搜索词自动回第 1 页；页数只有 1 页时按钮置灰 |
| 文章封面 | 文章页标题上方一张 16:9 封面，地址取 `CFG.coverApi`（默认 `https://api.elaina.cat/random/`，每次打开随机一张）；图挂了自动隐藏、不留空框。改成本地图或关掉都只改这一个配置 |
| 列表缩略图 | 列表每张卡片左侧一张 118×84 小图（窄屏 92×66），同样取 `CFG.coverApi`，懒加载、挂了自动隐藏；`CFG.cardThumb: false` 可整体关掉 |
| 响应式 | 三档：电脑（>1024，右侧目录常驻）、平板（≤1024，目录落到正文上方；≤720 卡片两列、标签横向滑动）、手机（≤560 卡片单列、搜索框占满、分页「总 x/y 页」独占一行、目录收成 34vh 可滚动小块、封面改 3:2 少占屏）；触屏设备自动加大点击区并关闭悬停位移，刘海屏左右留安全区 |
| 回到顶部 | 滚过 400px 后右下角出现圆形 ↑，点了平滑回顶 |
| 收藏 | 每张卡片右上角一颗 ☆、文章页标题下方一颗「☆ 收藏」按钮，点一下变 ★ 即收藏；顶部「收藏」标签专收这些文章（不再按 `category` 过滤，标签上带数量），在收藏页再点一次 ★ 卡片立即消失。收藏名单存在本机 `localStorage['ykms.favs']`，不经过服务器，换浏览器/清缓存会丢；想改成分类归档就把 `category: 收藏` 写进文章 |
| 阅读进度条 | 顶部 2px 细线，随阅读进度增长，只在文章页出现 |
| 上一篇 / 下一篇 | 文章正文底部左右两格卡片，按清单顺序上下篇；静态页 `p/<名字>/` 也一并生成。键盘 `←` / `→` 可直接翻 |
| 返回原位 | 从文章点「返回文章列表」回到原来那一页、原来那个滚动高度；搜索框回车直接打开第一条结果 |
| 实时同步 | 轮询 `posts/index.json`（走 Pages CDN，不耗 API 配额），只比对清单签名，有变化才重新拉文章 |
| 无依赖 | 自带极简 Markdown 渲染器，不引任何 CDN，国内访问不受影响 |
| 写作预览 | 本地打开 `index.html?demo=1` 可看排版效果（演示数据） |

## 改成自己的

`assets/app.js` 顶部：

```js
var CFG = {
  siteTitle: "Yk'm",                       // 站点名（顶栏和标题）
  tagline: '人生如逆旅，我亦是行人。',        // quotes 为空时的固定标语
  quotes: ['句子 —— 作者', ...],            // 本地兜底的每日一言（接口不通时按天轮换）
  quoteApi: 'https://v.api.aa1.cn/api/api-wenan-mingrenmingyan/index.php?aa1=json',  // 名人名言接口，'' 关闭
  about: '关于页的正文，支持 Markdown',       // 「关于」标签的内容
  footerLinks: [{ label: '友情链接1', url: '#' }],
  copyright: "© 2025 Yk'm 保留所有权利",
  icp: '备案号：待填写',
  owner: '',              // 留空自动从域名推断
  repo: '',               // 留空自动推断
  branch: 'main',
  dir: 'posts',           // 文章目录
  pollMs: 45000           // 同步检查间隔
  listPageSize: 10        // 列表每页文章数（临时想按 3 篇一页看效果：地址后加 ?per=3）
};
```

- 换背景图：直接替换 `assets/bg.jpg`（建议 1920×1080 左右，横版风景）。
- 换主色：`assets/style.css` 里的 `--accent`（默认 `#4a90d9`）。
- 每日一言：先读远端名人名言接口 `CFG.quoteApi`（`https://v.api.aa1.cn/api/api-wenan-mingrenmingyan/index.php?aa1=json`，返回 `[{"mingrenmingyan":"句子——作者"}]`，超时 `quoteApiTimeout` 默认 5 秒），**一天只认一句**并存进浏览器 `localStorage`，页面先显示本地 `CFG.quotes` 里的当日那句、接口回来再替换；接口不通或超时就一直用本地那句。本地 `CFG.quotes` 格式「句子 —— 作者」，按天取号、一轮之内不重复（85 句就是 85 天一轮）→ 把 `quoteApi` 设成 `''` 就退回纯本地轮换。
- 增删顶部标签：改 `CFG.tabs`，`key` 就是文章的 `category` 值；`about` 这一项是固定名字。

页面内部全是相对路径，部署在 `/ykms/` 这类子路径下也不用改配置。

## 搜索收录：sitemap / robots / 404 / 真路径文章页

四个东西跟着仓库一起发布：

| 文件 | 作用 | 谁维护 |
|---|---|---|
| `sitemap.xml` | 告诉搜索引擎有哪些页面：首页 + 每篇文章（指向 `p/<文章名>/`） | **自动**：面板每次重建 `posts/index.json` 时同步重写（新建、保存、删除、改名文章都会触发），内容不变就不改动 |
| `p/<文章名>/index.html` | 每篇文章的独立静态页：状态码 200、自带 `title` / `description` / `canonical` / OG 标签、正文服务端渲染好 | **自动**：同一次重建里批量生成；文章删掉后对应目录会一起清掉 |
| `robots.txt` | `Allow: /`、屏蔽 `/ykms/admin/`、末尾 `Sitemap:` 指向 sitemap.xml | 手写；若被删掉，面板下次生成 sitemap 时会补一份默认的 |
| `404.html` | 访问不存在的路径时由 GitHub Pages 显示；带站点同色系的卡片、404 大字、「回首页 / 去搜索」按钮，路径自适应 `/<repo>/` | 手写，样式全部内联，深链下也不会掉图 |

为什么当初 sitemap 会被判「无法解析」：

- 早先文章是 hash 路由，`<loc>` 写成 `https://lzhaini.github.io/ykms/#/2026-12-27-search.md`。`#` 后面是片段标识符，Sitemap 协议不允许出现在 `<loc>` 里，爬虫会把它当成首页本身，于是后台报「网址无效 / 无法解析」，也只收录到一个首页。
- 现在 `write_pages()` 为每篇文章生成真路径页，`<loc>` 变成 `.../p/2026-12-27-search/`，是合法、可独立收录的地址。

站点内部仍然用 `#/文件名.md` 跳转（离线也能用、改名字不会 404），两种地址并存互不影响：

- 站内点文章 → `#/xxx.md`，前端渲染；
- 搜索引擎 / 外部分享 → `/p/xxx/`，静态页直接出内容。

> 静态页只在管理面板里改文章时重生成；如果你直接手改 md 再 `git push`，记得先在面板点一次「同步」或重启面板（启动时会重建一遍），否则 `/p/` 里还是旧内容。


## 自定义域名

1. 仓库根目录加文件 `CNAME`，内容写裸域名，如 `blog.example.com`；
2. DNS 给该域名加 `CNAME` 记录指向 `lzhaini.github.io`；
3. Settings → Pages → Custom domain 填入域名，勾选 **Enforce HTTPS**。

## 常见问题

- **404 / 打开是 README**：确认 Pages 的 Source 是 `main` 分支的 `/ (root)`，且状态是 built。
- **样式没生效**：确认 `assets/` 已推送，文件名大小写一致（Pages 构建区分大小写）。
- **新文章不出现**：检查 `posts/index.json` 里是否有该文件名；清单没更新，页面就不会加载它。
- **仓库必须 public**：免费账号的 Pages 只对公开仓库开放。

## 本地预览

```bash
python -m http.server 8000      # 访问 http://localhost:8000
```

直接双击 `index.html` 时浏览器会拦截 `file://` 的 fetch，那种情况只能用 `?demo=1` 看排版。
