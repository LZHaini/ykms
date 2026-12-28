#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Yk'm 博客本地管理后台
- 前端 ui.html 由本服务托管（仅监听 127.0.0.1）
- 所有操作直接作用在本仓库工作区：读/写/删除文章，再 git commit + push
- 同步后查询 GitHub Pages 构建状态，返回是否已上线

用法：在本目录双击 ../启动管理界面.bat，或 python admin/server.py
"""
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
import webbrowser
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlparse, parse_qs, unquote, quote

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ADMIN = os.path.join(ROOT, "admin")
POSTS = os.path.join(ROOT, "posts")
PORT = 8787
HOST = "127.0.0.1"

DEFAULT_CATEGORIES = ["首页", "学习资料", "收藏"]
CATS_FILE = os.path.join(POSTS, "categories.json")
SKIP_DIRS = {".git", "admin", "node_modules", "__pycache__", ".github", "p"}


# ---------------- 基础工具 ----------------
def run(cmd, timeout=180):
    try:
        p = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True,
                           encoding="utf-8", errors="replace", timeout=timeout)
        return p.returncode, (p.stdout or "").strip(), (p.stderr or "").strip()
    except FileNotFoundError:
        return 127, "", "找不到命令：%s" % cmd[0]
    except subprocess.TimeoutExpired:
        return 124, "", "命令超时：%s" % " ".join(cmd)


def git(*args, **kw):
    # -c core.quotePath=false：中文文件名在 git status 里按原样输出
    return run(["git", "-c", "core.quotePath=false"] + list(args), **kw)


def safe_path(rel):
    """把相对路径限制在仓库内。"""
    rel = (rel or "").replace("\\", "/").strip().lstrip("/")
    full = os.path.abspath(os.path.join(ROOT, rel))
    if not full.startswith(ROOT + os.sep) and full != ROOT:
        raise ValueError("路径越界")
    return full


def read_text(path):
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        return f.read()


def write_text(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)


# ---------------- 文章 front-matter ----------------
FM_RE = re.compile(r"^---\n(.*?)\n---\n?", re.S)


def parse_post(text):
    """返回 (meta 有序字典, body)"""
    meta = []
    body = text
    m = FM_RE.match(text)
    if m:
        body = text[m.end():]
        for line in m.group(1).split("\n"):
            mm = re.match(r"^([A-Za-z_]+)\s*[:：]\s*(.*)$", line)
            if mm:
                meta.append([mm.group(1), mm.group(2).strip()])
    return meta, body


def meta_get(meta, key, default=""):
    for k, v in meta:
        if k.lower() == key:
            return v
    return default


def meta_set(meta, key, value):
    for pair in meta:
        if pair[0].lower() == key:
            pair[1] = value
            return meta
    meta.append([key, value])
    return meta


def build_post(meta, body):
    lines = ["%s: %s" % (k, v) for k, v in meta if k and v != ""]
    return "---\n" + "\n".join(lines) + "\n---\n\n" + body.lstrip("\n")


def list_posts():
    out = []
    if not os.path.isdir(POSTS):
        return out
    for name in sorted(os.listdir(POSTS)):
        if not name.lower().endswith(".md"):
            continue
        p = os.path.join(POSTS, name)
        try:
            meta, body = parse_post(read_text(p))
        except Exception:
            meta, body = [], ""
        out.append({
            "file": "posts/" + name,
            "name": name,
            "title": meta_get(meta, "title") or name[:-3],
            "category": meta_get(meta, "category") or "首页",
            "date": meta_get(meta, "date"),
            "size": os.path.getsize(p),
            "mtime": int(os.path.getmtime(p)),
            "words": len(re.sub(r"\s", "", body)),
        })
    out.sort(key=lambda x: (x["date"], x["name"]), reverse=True)
    return out


def reindex():
    """按当前 posts/*.md 重写 posts/index.json（文章列表没变就不动 updated，避免无谓的脏文件）"""
    files = sorted([n for n in os.listdir(POSTS) if n.lower().endswith(".md")])
    idx_path = os.path.join(POSTS, "index.json")
    prev = {}
    if os.path.isfile(idx_path):
        try:
            prev = json.loads(read_text(idx_path) or "{}")
        except Exception:
            prev = {}
    same = prev.get("posts") == files
    stamp = prev.get("updated") if (same and prev.get("updated")) else time.strftime("%Y-%m-%dT%H:%M:%S")
    data = {"updated": stamp, "posts": files}
    write_text(idx_path, json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    try:
        write_pages()       # 每篇文章的静态页 p/<名字>/index.html
    except Exception as e:
        print("静态页生成失败：%s" % e)
    write_sitemap()
    return files


def slugify(title):
    s = re.sub(r"[^\w\u4e00-\u9fa5\- ]+", "", title).strip().replace(" ", "-")
    return s[:40] or "post"


# ---------------- SEO 附属文件：sitemap.xml / robots.txt / p/<文章>/index.html ----------------
ASSET_VER = "20261228z9"
PAGES_DIR = "p"
COVER_API = "https://api.elaina.cat/random/"   # 文章页封面随机图（与 assets/app.js 的 CFG.coverApi 保持一致）


def site_base():
    owner, repo = repo_info()
    if owner and repo:
        return "https://%s.github.io/%s/" % (owner.lower(), repo)
    return "/"


def post_slug(p):
    """posts/xxx.md → xxx（目录名也用它）"""
    return re.sub(r"\.md$", "", p["name"], flags=re.I)


def page_url(p):
    return site_base() + PAGES_DIR + "/" + quote(post_slug(p)) + "/"


def html_esc(s):
    return (str(s or "").replace("&", "&amp;").replace("<", "&lt;")
            .replace(">", "&gt;").replace('"', "&quot;"))


def describe(md_text, n=120):
    t = re.sub(r"```[\s\S]*?```", " ", md_text)
    t = re.sub(r"^#{1,6}\s+", "", t, flags=re.M)
    t = re.sub(r"!\[[^\]]*\]\([^)]*\)", " ", t)
    t = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", t)
    t = re.sub(r"^\s*>\s?", "", t, flags=re.M)
    t = re.sub(r"^\s*(?:[-*+]|\d+[.)])\s+", "", t, flags=re.M)
    t = re.sub(r"[*_~`]", "", t)
    t = re.sub(r"\s+", " ", t).strip()
    return (t[:n].rstrip() + "…") if len(t) > n else t


RE_BLOCK = re.compile(r"^(#{1,6}\s|```|>\s?|[-*+]\s|\d+[.)]\s|\|)")
RE_TABLE_SEP = re.compile(r"^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$")


def md_split_row(line):
    """表格行拆单元格：去掉首尾竖线，按未转义的 | 切开（与 app.js 的 splitRow 一致）。"""
    s = str(line).strip().strip("|")
    cells, cur, k = [], "", 0
    while k < len(s):
        ch = s[k]
        if ch == "\\" and k + 1 < len(s) and s[k + 1] == "|":
            cur += "|"
            k += 2
            continue
        if ch == "|":
            cells.append(cur.strip())
            cur = ""
        else:
            cur += ch
        k += 1
    cells.append(cur.strip())
    return cells


def md_table_html(head, rows, aligns):
    def cell(tag, txt, idx):
        al = aligns[idx] if idx < len(aligns) else ""
        style = ' style="text-align:%s"' % al if al else ""
        return "<%s%s>%s</%s>" % (tag, style, md_inline(txt), tag)

    parts = ['<div class="tbl"><table><thead><tr>']
    parts += [cell("th", c, idx) for idx, c in enumerate(head)]
    parts.append("</tr></thead><tbody>")
    for r in rows:
        parts.append("<tr>")
        for idx in range(len(head)):
            parts.append(cell("td", r[idx] if idx < len(r) else "", idx))
        parts.append("</tr>")
    parts.append("</tbody></table></div>")
    return "".join(parts)


def md_inline(text):
    codes = []
    s = html_esc(text)

    def save(m):
        codes.append(m.group(1))
        return "\x00%d\x00" % (len(codes) - 1)

    s = re.sub(r"`([^`]+)`", save, s)
    s = re.sub(r"!\[([^\]]*)\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)",
               lambda m: '<img src="%s" alt="%s" loading="lazy">' % (m.group(2), m.group(1)), s)
    s = re.sub(r"\[([^\]]+)\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)",
               lambda m: '<a href="%s" target="_blank" rel="noopener">%s</a>' % (m.group(2), m.group(1)), s)
    s = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", s)
    s = re.sub(r"(^|[^*])\*([^*\s][^*]*)\*", r"\1<em>\2</em>", s)
    s = re.sub(r"~~([^~]+)~~", r"<del>\1</del>", s)
    s = re.sub(r"\x00(\d+)\x00", lambda m: "<code>%s</code>" % codes[int(m.group(1))], s)
    return s


def md_to_html(md_text):
    """与 assets/app.js 里的 renderMd 同一套规则（自带渲染，不依赖任何三方库）。

    早前用 python-markdown，但 .bat 里跑的是 Python 3.10，没装这个库，
    静态页就退化成一坨 <pre>，所以这里改成纯标准库实现。
    """
    lines = str(md_text).replace("\r\n", "\n").replace("\r", "\n").split("\n")
    out, lst, i = [], None, 0

    def close_list():
        if lst:
            out.append("</%s>" % lst)
            return True
        return False

    while i < len(lines):
        line = lines[i]

        if line.startswith("```"):
            if lst:
                out.append("</%s>" % lst)
                lst = None
            lang = line[3:].strip()
            buf = []
            i += 1
            while i < len(lines) and not lines[i].startswith("```"):
                buf.append(lines[i])
                i += 1
            i += 1
            out.append('<pre%s><code>%s</code></pre>' % (
                (' data-lang="%s"' % html_esc(lang)) if lang else "",
                html_esc("\n".join(buf))))
            continue

        if not line.strip():
            if close_list():
                lst = None
            i += 1
            continue

        if "|" in line and i + 1 < len(lines) and RE_TABLE_SEP.match(lines[i + 1]) and "-" in lines[i + 1]:
            if close_list():
                lst = None
            head = md_split_row(line)
            aligns = []
            for c in md_split_row(lines[i + 1]):
                left, right = c.startswith(":"), c.endswith(":")
                aligns.append("center" if left and right else ("right" if right else ("left" if left else "")))
            i += 2
            rows = []
            while i < len(lines) and "|" in lines[i] and lines[i].strip():
                rows.append(md_split_row(lines[i]))
                i += 1
            out.append(md_table_html(head, rows, aligns))
            continue

        m = re.match(r"^(#{1,6})\s+(.*)$", line)
        if m:
            if close_list():
                lst = None
            n = len(m.group(1))
            out.append("<h%d>%s</h%d>" % (n, md_inline(m.group(2)), n))
            i += 1
            continue

        if re.match(r"^\s*(?:\*\s*\*\s*\*|---|___)\s*$", line):
            if close_list():
                lst = None
            out.append("<hr>")
            i += 1
            continue

        if re.match(r"^>\s?", line):
            if close_list():
                lst = None
            q = []
            while i < len(lines) and re.match(r"^>\s?", lines[i]):
                q.append(re.sub(r"^>\s?", "", lines[i]))
                i += 1
            out.append("<blockquote>%s</blockquote>" % "<br>".join(md_inline(x) for x in q))
            continue

        m = re.match(r"^(?:[-*+])\s+(.*)$", line)
        if m:
            if lst != "ul":
                if close_list():
                    pass
                out.append("<ul>")
                lst = "ul"
            out.append("<li>%s</li>" % md_inline(m.group(1)))
            i += 1
            continue

        m = re.match(r"^\d+[.)]\s+(.*)$", line)
        if m:
            if lst != "ol":
                if close_list():
                    pass
                out.append("<ol>")
                lst = "ol"
            out.append("<li>%s</li>" % md_inline(m.group(1)))
            i += 1
            continue

        if close_list():
            lst = None
        para = [line]
        i += 1
        while i < len(lines) and lines[i].strip() and not RE_BLOCK.match(lines[i]):
            para.append(lines[i])
            i += 1
        out.append("<p>%s</p>" % "<br>".join(md_inline(x) for x in para))

    if lst:
        out.append("</%s>" % lst)
    return "\n".join(out)



PAGE_TPL = """<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} - Yk'm</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Yk'm">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta name="twitter:card" content="summary">
<meta property="article:section" content="{cat_esc}">
<meta property="article:published_time" content="{iso}">
<script type="application/ld+json">{ldjson}</script>
<link rel="stylesheet" href="../../assets/style.css?v={ver}">
<script>(function(){{try{{if(localStorage.getItem('ykms.theme')==='dark'){{document.documentElement.setAttribute('data-theme','dark');}}}}catch(e){{}}}})();</script>
</head>
<body>
<div class="bg" aria-hidden="true"></div>
<div class="progress" id="progress"></div>

<header class="topbar">
  <div class="topbar-in">
    <a class="brand" id="brand" href="../../">Yk'm</a>
    <div class="search">
      <input id="q" type="search" placeholder="搜索文章..." autocomplete="off" spellcheck="false" aria-label="搜索文章">
      <button class="theme-btn" id="themeBtn" type="button" aria-label="切换深色/浅色" title="切换深色/浅色">☾</button>
      <span class="dot" id="sync" title="同步状态"></span>
    </div>
  </div>
</header>

<section class="hero">
  <p class="tagline" id="tagline"></p>
</section>

<main class="wrap">
  <nav class="tabs" id="tabs"></nav>

  <section id="listView" hidden>
    <p class="list-meta" id="listMeta"></p>
    <ul class="posts" id="posts"></ul>
    <nav class="pager" id="pager" hidden></nav>
    <p class="empty" id="empty" hidden>这里还没有文章</p>
    <p class="empty" id="loadErr" hidden></p>
  </section>

  <article id="postView">
    <div class="post-wrap">
      <div class="post-main">
        <figure class="post-cover"><img class="cover" data-file="{slug}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"></figure>
        <div class="post-head">
          <p class="post-kicker"><a class="post-cat" href="../../#/c/{catq}">{cat}</a></p>
          <h1>{title}</h1>
          <div class="post-meta-row">
            <span class="pm-date">{when}</span>
            <span class="pm-sep">·</span>
            <span class="pm-time">阅读 {minutes} 分钟</span>
            <span class="pm-sep">·</span>
            <a class="pm-home" href="../../">返回列表</a>
          </div>
        </div>
        <div class="post-body">
{body}
        </div>
        {postnav}
        <a class="btn-back" href="../../">返回文章列表</a>
      </div>
      <aside class="post-aside" id="postAside"><nav class="toc" id="toc"></nav></aside>
    </div>
  </article>
</main>

<footer class="foot">
  <p class="foot-links" id="footLinks"></p>
  <p id="copyright"></p>
  <p id="icp"></p>
</footer>

<script>window.__POST__ = {meta};</script>
<script src="../../assets/app.js?v={ver}"></script>
</body>
</html>
"""


def post_nav_html(posts, idx):
    """静态页底部的「上一篇 / 下一篇」；没有相邻文章时留空位保持两栏对齐。"""
    def cell(p, cls, label):
        if not p:
            return '<span class="pn ' + cls + ' pn-empty"></span>'
        return ('<a class="pn ' + cls + '" href="../' + post_slug(p) + '/">'
                '<span class="pn-dir">' + label + '</span>'
                '<span class="pn-t">' + html_esc(p.get("title") or post_slug(p)) + '</span></a>')

    prev = posts[idx - 1] if idx > 0 else None
    nxt = posts[idx + 1] if idx + 1 < len(posts) else None
    if not prev and not nxt:
        return ""
    return ('<nav class="postnav">' + cell(prev, "prev", "← 上一篇")
            + cell(nxt, "next", "下一篇 →") + '</nav>')


def write_pages():
    """每篇文章生成 p/<名字>/index.html：真路径、200、自带 title/description/canonical。

    这样搜索引擎能按文章单独收录；站点里的 #/xxx.md 旧链接照旧可用。
    已删除文章留下的目录会一起清掉，内容没变则不重写（避免无谓的脏改动）。
    """
    posts = list_posts()
    root_pages = os.path.join(ROOT, PAGES_DIR)
    for idx, p in enumerate(posts):
        try:
            meta, body = parse_post(read_text(safe_path(p["file"])))
        except Exception:
            continue
        slug = post_slug(p)
        title = p.get("title") or slug
        desc = meta_get(meta, "summary") or meta_get(meta, "description") or describe(body)
        when = (p.get("date") or "").strip()
        if when:
            d10 = when[:10]
            if re.match(r"^\d{4}-\d{2}-\d{2}$", d10):
                when = d10.replace("/", "-")
                when = when.replace("-", "/") + (p.get("date") or "").strip()[10:]
            # 和前端一致：只到分钟，不显示秒
            when = re.sub(r"^(\d{4}/\d{2}/\d{2} \d{2}:\d{2}):\d{2}$", r"\1", when)
        minutes = max(1, round(p.get("words", 0) / 400.0))
        cat = (p.get("category") or "文章").strip() or "文章"
        # 结构化数据（schema.org）：让搜索引擎把每篇当成一篇规范的博客文章
        mm = re.match(r"(\d{4})/(\d{2})/(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?", when or "")
        iso = ("%s-%s-%sT%02d:%02d:%02d+08:00" % (
            mm.group(1), mm.group(2), mm.group(3),
            int(mm.group(4) or 0), int(mm.group(5) or 0), int(mm.group(6) or 0))) if mm else ""
        ldjson = json.dumps({
            "@context": "https://schema.org",
            "@type": "BlogPosting",
            "headline": title,
            "description": desc,
            "inLanguage": "zh-CN",
            "articleSection": cat,
            "url": page_url(p),
            "mainEntityOfPage": {"@type": "WebPage", "@id": page_url(p)},
            "datePublished": iso,
            "dateModified": iso,
            "author": {"@type": "Person", "name": "Yk'm"},
            "publisher": {"@type": "Organization", "name": "Yk'm"},
        }, ensure_ascii=False)
        text = PAGE_TPL.format(
            title=html_esc(title), desc=html_esc(desc), url=page_url(p),
            when=html_esc(when or "未标注时间"), minutes=minutes,
            cat=html_esc(cat), catq=quote(cat), cat_esc=html_esc(cat), iso=iso or "",
            ldjson=ldjson,
            body=md_to_html(body), ver=ASSET_VER,
            # 每篇静态页给 cover 带上自己的 key，免得同 URL 被 CDN/浏览器缓存成同一张图
            cover=COVER_API + ("&" if "?" in COVER_API else "?") + "k=" + post_slug(p),
            slug=post_slug(p),
            postnav=post_nav_html(posts, idx),
            meta=json.dumps({"file": p["file"], "slug": slug}, ensure_ascii=False),
        )
        full = os.path.join(root_pages, slug, "index.html")
        old = read_text(full) if os.path.isfile(full) else ""
        if old != text:
            write_text(full, text)

    # 清掉已删除文章留下的目录
    keep = set(post_slug(p) for p in posts)
    if os.path.isdir(root_pages):
        for name in os.listdir(root_pages):
            if name in keep:
                continue
            victim = os.path.join(root_pages, name)
            if os.path.isdir(victim):
                shutil.rmtree(victim, ignore_errors=True)
            else:
                try:
                    os.remove(victim)
                except OSError:
                    pass
    return len(posts)


def write_sitemap():
    """按当前文章清单重建根目录 sitemap.xml（内容不变就不改写，避免每次都脏文件）。

    文章地址一律用真路径 p/<名字>/（由 write_pages 生成静态页），
    不再用 #/xxx.md 这种带片段的形式——Sitemap 协议不接受 # 后面的部分。
    """
    base = site_base()
    today = time.strftime("%Y-%m-%d")
    rows = [(base, today, "1.0")]
    for p in list_posts():
        last = (p.get("date") or "")[:10] or today
        rows.append((page_url(p), last, "0.8"))

    lines = ['<?xml version="1.0" encoding="UTF-8"?>',
             '<!-- 由 admin/server.py 自动生成；文章地址为 p/<名字>/ 的真静态页 -->',
             '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for loc, last, pri in rows:
        lines += ["  <url>",
                  "    <loc>%s</loc>" % loc.replace("&", "&amp;"),
                  "    <lastmod>%s</lastmod>" % last,
                  "    <changefreq>daily</changefreq>",
                  "    <priority>%s</priority>" % pri,
                  "  </url>"]
    lines.append("</urlset>")
    text = "\n".join(lines) + "\n"

    path = os.path.join(ROOT, "sitemap.xml")
    old = read_text(path) if os.path.isfile(path) else ""
    if old != text:
        write_text(path, text)

    # robots.txt 缺失时补一份（已存在就不动，留给用户自己改）
    robots = os.path.join(ROOT, "robots.txt")
    if not os.path.isfile(robots):
        owner, repo = repo_info()
        disallow = "/%s/admin/" % repo if repo else "/admin/"
        write_text(robots, "User-agent: *\nAllow: /\nDisallow: %s\n\nSitemap: %ssitemap.xml\n"
                   % (disallow, base))
    return len(rows)


# ---------------- 类型（分类）增删改查 ----------------
def load_categories():
    """读 posts/categories.json；「首页」恒定排第一，且一定有分类。"""
    cats = []
    if os.path.isfile(CATS_FILE):
        try:
            data = json.loads(read_text(CATS_FILE) or "{}")
            arr = data.get("categories") if isinstance(data, dict) else data
            if isinstance(arr, list):
                cats = [str(c).strip() for c in arr if str(c).strip()]
        except Exception:
            cats = []
    if not cats:
        cats = [c for c in DEFAULT_CATEGORIES if c != "首页"]
    cats = [c for c in cats if c != "首页"]
    return ["首页"] + cats


def save_categories(cats):
    cats = [c for c in cats if c and c != "首页"]
    out = ["首页"] + cats
    data = {"updated": time.strftime("%Y-%m-%dT%H:%M:%S"), "categories": out}
    write_text(CATS_FILE, json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    return out


def ensure_category(name):
    """文章用了列表里没有的分类时，顺手补进去（面板和线上标签才不会丢）。"""
    name = (name or "").strip()
    if not name:
        return None
    cats = load_categories()
    if name not in cats:
        cats = save_categories(cats + [name])
    return cats


def move_posts_category(old, new):
    """把某分类下的所有文章 front-matter 改成新分类，返回改过的文件。"""
    changed = []
    for p in list_posts():
        if p["category"] != old:
            continue
        full = safe_path(p["file"])
        meta, body = parse_post(read_text(full))
        meta_set(meta, "category", new)
        write_text(full, build_post(meta, body))
        changed.append(p["file"])
    return changed


# ---------------- 仓库信息 ----------------
def repo_info():
    code, out, _ = git("remote", "get-url", "origin")
    if code == 0 and out:
        m = re.search(r"github\.com[:/]([^/]+)/([^/.]+?)(?:\.git)?$", out.strip())
        if m:
            return m.group(1), m.group(2)
    return None, None


_PAGES_CACHE = {"t": 0, "key": "", "val": None}


def pages_status(owner, repo):
    """查 Pages 构建状态。gh api 一次要 1 秒多，60 秒内复用上次结果。"""
    if not owner:
        return {"status": "unknown", "url": ""}
    key = owner + "/" + repo
    now = time.time()
    if _PAGES_CACHE["val"] is not None and _PAGES_CACHE["key"] == key and now - _PAGES_CACHE["t"] < 60:
        return _PAGES_CACHE["val"]
    code, out, err = run(["gh", "api", "repos/%s/%s/pages" % (owner, repo),
                          "--jq", '.status + "|" + .html_url'], timeout=20)
    if code != 0:
        return {"status": "unknown", "url": "", "error": (err or "")[:200]}
    status, _, url = out.partition("|")
    code, out2, _ = run(["gh", "api", "repos/%s/%s/pages/builds/latest" % (owner, repo),
                         "--jq", ".status + \"|\" + (.commit // \"\")"], timeout=20)
    build = out2.split("|")[0] if code == 0 else ""
    val = {"status": status or build or "unknown", "build": build, "url": url}
    _PAGES_CACHE.update({"t": now, "key": key, "val": val})
    return val


def tree():
    """项目结构：文章 / 资源 / 其他"""
    posts, assets, others = [], [], []
    for base, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
        relbase = os.path.relpath(base, ROOT).replace("\\", "/")
        for name in sorted(files):
            rel = (relbase + "/" + name) if relbase != "." else name
            if rel.startswith("posts/"):
                continue
            item = {"path": rel, "name": name, "size": os.path.getsize(os.path.join(base, name))}
            (assets if rel.startswith("assets/") else others).append(item)
    assets.sort(key=lambda x: x["path"])
    others.sort(key=lambda x: x["path"])
    return {"posts": list_posts(), "assets": assets, "others": others}


def git_state():
    # 一次拿到分支名 + 改动列表，少一个 git 进程
    code, out, _ = git("status", "--porcelain", "--branch")
    changes, branch = [], "main"
    if code == 0:
        for line in out.split("\n"):
            if line.startswith("## "):
                branch = line[3:].split("...")[0].strip() or "main"
            elif line.strip():
                changes.append(line)
    else:
        changes = []
    code2, log, _ = git("log", "-1", "--pretty=%h %s")
    return {
        "changes": changes,
        "lastCommit": log if code2 == 0 else "",
        "branch": branch,
        "dirty": len(changes) > 0,
    }


# ---------------- 请求处理 ----------------
class Handler(SimpleHTTPRequestHandler):
    server_version = "YkmsAdmin/1.0"

    def log_message(self, fmt, *args):
        sys.stderr.write("[admin] " + fmt % args + "\n")

    # ---- 静态 ----
    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        if path.startswith("/api/"):
            return self.api_get(path, parse_qs(parsed.query))
        if path in ("/", "/index.html"):
            return self.send_file(os.path.join(ADMIN, "ui.html"), "text/html; charset=utf-8")
        name = path.lstrip("/")
        full = os.path.abspath(os.path.join(ADMIN, name))
        if full.startswith(ADMIN + os.sep) and os.path.isfile(full):
            ctype = "text/css" if full.endswith(".css") else \
                    "application/javascript" if full.endswith(".js") else "application/octet-stream"
            if full.endswith(".css"):
                ctype = "text/css; charset=utf-8"
            elif full.endswith(".js"):
                ctype = "application/javascript; charset=utf-8"
            return self.send_file(full, ctype)
        self.send_error(404, "not found")

    def do_POST(self):
        if not self.path.startswith("/api/"):
            return self.send_error(404, "not found")
        length = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(length) if length else b"{}"
        try:
            data = json.loads(raw.decode("utf-8") or "{}")
        except Exception:
            data = {}
        try:
            return self.api_post(urlparse(self.path).path, data)
        except Exception as e:
            return self.send_json({"ok": False, "error": str(e)}, 500)

    # ---- 工具 ----
    def send_file(self, full, ctype):
        try:
            with open(full, "rb") as f:
                body = f.read()
        except OSError:
            return self.send_error(404, "not found")
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def send_json(self, obj, code=200):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    # ---- API: GET ----
    def api_get(self, path, qs):
        if path == "/api/state":
            owner, repo = repo_info()
            return self.send_json({
                "ok": True,
                "root": ROOT,
                "owner": owner,
                "repo": repo,
                "categories": load_categories(),
                "git": git_state(),
                "pages": pages_status(owner, repo),
                "tree": tree(),
            })
        if path == "/api/file":
            rel = (qs.get("path") or [""])[0]
            try:
                full = safe_path(rel)
            except ValueError as e:
                return self.send_json({"ok": False, "error": str(e)}, 400)
            if not os.path.isfile(full):
                return self.send_json({"ok": False, "error": "文件不存在"}, 404)
            if full.lower().endswith((".jpg", ".jpeg", ".png", ".gif", ".webp", ".ico", ".exe", ".zip")):
                return self.send_json({"ok": True, "path": rel, "binary": True,
                                       "size": os.path.getsize(full)})
            return self.send_json({"ok": True, "path": rel, "content": read_text(full)})
        if path == "/api/pages":
            owner, repo = repo_info()
            return self.send_json({"ok": True, "pages": pages_status(owner, repo)})
        if path == "/api/netcheck":
            # 同步报错时用来判断到底是网络不通还是认证问题
            import socket
            res = {"ok": True}
            for host in ("github.com", "api.github.com"):
                t0 = time.time()
                try:
                    sock = socket.create_connection((host, 443), timeout=5)
                    sock.close()
                    res[host] = {"ok": True, "ms": int((time.time() - t0) * 1000)}
                except Exception as e:
                    res[host] = {"ok": False, "error": str(e)[:140]}
            return self.send_json(res)
        return self.send_json({"ok": False, "error": "未知接口"}, 404)

    # ---- API: POST ----
    def api_categories(self, data):
        """类型增删改：action = add / rename / remove / move"""
        action = (data.get("action") or "").strip()
        name = (data.get("name") or "").strip()
        new = (data.get("newName") or "").strip()
        cats = load_categories()

        if action == "add":
            if not name:
                return self.send_json({"ok": False, "error": "类型名不能为空"}, 400)
            if len(name) > 20:
                return self.send_json({"ok": False, "error": "类型名太长（最多 20 字）"}, 400)
            if name in cats:
                return self.send_json({"ok": False, "error": "类型「%s」已存在" % name}, 409)
            cats = save_categories(cats + [name])
            return self.send_json({"ok": True, "categories": cats})

        if action == "rename":
            if name == "首页":
                return self.send_json({"ok": False, "error": "「首页」是固定分类，不能改名"}, 400)
            if name not in cats:
                return self.send_json({"ok": False, "error": "类型「%s」不存在" % name}, 404)
            if not new:
                return self.send_json({"ok": False, "error": "新类型名不能为空"}, 400)
            if new in cats and new != name:
                return self.send_json({"ok": False, "error": "类型「%s」已存在" % new}, 409)
            idx = cats.index(name)
            cats[idx] = new
            moved = move_posts_category(name, new)
            cats = save_categories(cats)
            index = reindex()
            return self.send_json({"ok": True, "categories": cats, "renamed": moved, "index": index})

        if action == "remove":
            if name == "首页":
                return self.send_json({"ok": False, "error": "「首页」是固定分类，不能删除"}, 400)
            if name not in cats:
                return self.send_json({"ok": False, "error": "类型「%s」不存在" % name}, 404)
            target = (data.get("moveTo") or "首页").strip()
            if target == name:
                return self.send_json({"ok": False, "error": "迁往的分类不能是被删的分类"}, 400)
            if target not in cats and target != "首页":
                return self.send_json({"ok": False, "error": "迁往的分类不存在"}, 400)
            moved = move_posts_category(name, target)
            cats = [c for c in cats if c != name]
            cats = save_categories(cats)
            index = reindex()
            return self.send_json({"ok": True, "categories": cats, "moved": moved,
                                   "moveTo": target, "index": index})

        if action == "move":
            # 调整顺序：direction = up / down（首页固定第一）
            direction = (data.get("direction") or "").strip()
            if name not in cats or name == "首页":
                return self.send_json({"ok": False, "error": "该分类不能移动"}, 400)
            i = cats.index(name)
            j = i - 1 if direction == "up" else i + 1
            if j <= 0 or j >= len(cats):
                return self.send_json({"ok": True, "categories": cats, "noop": True})
            cats[i], cats[j] = cats[j], cats[i]
            cats = save_categories(cats)
            return self.send_json({"ok": True, "categories": cats})

        return self.send_json({"ok": False, "error": "未知的 action"}, 400)

    def api_post(self, path, data):
        if path == "/api/categories":
            return self.api_categories(data)

        if path == "/api/save":
            rel = data.get("path") or ""
            full = safe_path(rel)
            write_text(full, data.get("content") or "")
            extra = {}
            if rel.startswith("posts/") and rel.lower().endswith(".md"):
                meta, _body = parse_post(data.get("content") or "")
                ensure_category(meta_get(meta, "category"))
                extra["index"] = reindex()
            return self.send_json({"ok": True, "path": rel, **extra})

        if path == "/api/new":
            title = (data.get("title") or "").strip()
            if not title:
                return self.send_json({"ok": False, "error": "标题不能为空"}, 400)
            category = (data.get("category") or "首页").strip()
            ensure_category(category)
            date = (data.get("date") or time.strftime("%Y-%m-%d %H:%M:%S")).strip()
            fname = data.get("file") or (re.sub(r"[^\d]", "", date)[:8] or time.strftime("%Y%m%d"))
            fname = "%s-%s.md" % (fname, slugify(title))
            rel = "posts/" + fname
            full = safe_path(rel)
            if os.path.exists(full):
                return self.send_json({"ok": False, "error": "同名文章已存在：" + rel}, 409)
            meta = [["title", title], ["date", date], ["category", category], ["tags", "[]"]]
            write_text(full, build_post(meta, data.get("content") or "开始写正文…\n"))
            index = reindex()
            return self.send_json({"ok": True, "path": rel, "index": index})

        if path == "/api/delete":
            rel = data.get("path") or ""
            full = safe_path(rel)
            if not os.path.isfile(full):
                return self.send_json({"ok": False, "error": "文件不存在"}, 404)
            os.remove(full)
            extra = {}
            if rel.startswith("posts/") and rel.lower().endswith(".md"):
                extra["index"] = reindex()
            return self.send_json({"ok": True, "deleted": rel, **extra})

        if path == "/api/rename":
            old = safe_path(data.get("from") or "")
            new_rel = data.get("to") or ""
            new = safe_path(new_rel)
            if not os.path.isfile(old):
                return self.send_json({"ok": False, "error": "源文件不存在"}, 404)
            if os.path.exists(new):
                return self.send_json({"ok": False, "error": "目标已存在"}, 409)
            os.makedirs(os.path.dirname(new), exist_ok=True)
            os.replace(old, new)
            extra = {}
            if new_rel.startswith("posts/") and new_rel.lower().endswith(".md"):
                extra["index"] = reindex()
            return self.send_json({"ok": True, "path": new_rel, **extra})

        if path == "/api/sync":
            steps = []
            code, out, err = git("add", "-A")
            steps.append(("git add", code, out or err))
            state = git_state()
            if state["changes"]:
                msg = (data.get("message") or "").strip() or "update: 通过管理界面发布"
                code, out, err = git("commit", "-m", msg)
                steps.append(("git commit", code, out or err))
                if code != 0:
                    return self.send_json({"ok": False, "error": out + err, "steps": steps})
                state = git_state()
            else:
                # 没东西可提交时，若本地领先远端（上次推送失败），仍然补推
                code, ahead, _ = git("rev-list", "--count", "origin/%s..HEAD" % state["branch"])
                if not (code == 0 and ahead.strip() not in ("", "0")):
                    return self.send_json({"ok": True, "noop": True,
                                           "message": "没有需要提交的改动",
                                           "steps": steps, "git": state})
                steps.append(("git push (补推本地领先的提交)", 0, "ahead=" + ahead.strip()))
            code, out, err = git("push", timeout=300)
            steps.append(("git push", code, out or err))
            tries = 0
            while code != 0 and tries < 4:
                # github.com:443 经常被重置：退避重试，间隔逐步拉长
                tries += 1
                wait = 5 if tries == 1 else (10 if tries == 2 else 15)
                steps.append(("wait", 0, "第 %d 次重试前等 %d 秒" % (tries, wait)))
                time.sleep(wait)
                code, out, err = git("push", timeout=300)
                steps.append(("git push (retry %d)" % tries, code, out or err))
                if code == 0:
                    break

            hint = ""
            if code != 0:
                text = (out + err).lower()
                if ("could not resolve host" in text or "connection was reset" in text
                        or "failed to connect" in text or "timed out" in text
                        or "recv failure" in text or "connection timed out" in text):
                    hint = ("连不上 github.com（DNS 污染或连接被重置）。"
                            "先在浏览器打开 https://github.com/ 确认能访问，再点一次「同步」——"
                            "内容已经提交到本地仓库，下一次同步会自动补推，不会丢。")
                elif "authentication failed" in text or "permission denied" in text or "403" in text:
                    hint = "认证失败：在终端运行 gh auth login 重新登录，或检查 git 凭据里的 GitHub 令牌是否过期。"
                elif "non-fast-forward" in text or "rejected" in text or "fetch first" in text:
                    hint = "远端有你本地没有的提交：先执行 git pull --rebase，再点同步。"
                else:
                    hint = "推送失败，本地提交已保留，稍后再点一次「同步」即可补推。"

            owner, repo = repo_info()
            result = {
                "ok": code == 0,
                "error": "" if code == 0 else (out + err),
                "hint": hint,
                "steps": steps,
                "git": git_state(),
                "pages": pages_status(owner, repo) if code == 0 else {},
            }
            return self.send_json(result)

        return self.send_json({"ok": False, "error": "未知接口"}, 404)


def main():
    port = PORT
    if len(sys.argv) > 1:
        try:
            port = int(sys.argv[1])
        except ValueError:
            pass
    srv = ThreadingHTTPServer((HOST, port), Handler)
    try:
        write_pages()
    except Exception as e:
        print("静态页生成失败：%s" % e)
    try:
        write_sitemap()
    except Exception as e:
        print("sitemap 生成失败：%s" % e)
    url = "http://%s:%d/" % (HOST, port)
    print("Yk'm 博客管理界面：%s" % url)
    print("仓库目录：%s" % ROOT)
    print("按 Ctrl+C 结束")
    threading.Timer(0.8, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\n已停止")


if __name__ == "__main__":
    main()
