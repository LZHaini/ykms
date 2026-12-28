/* 极简博客 · 单页阅读器
 * 内容：仓库里 posts/*.md（Markdown，可选 front-matter）
 * 数据源：posts/index.json（推荐，由 GitHub Action 自动生成）→ 退化为 GitHub API
 * 无构建、无依赖，纯静态文件，push 即发布
 */
(function () {
  'use strict';

  /* ================= 可改配置 ================= */
  var CFG = {
    siteTitle: '我的博客',
    owner: '',          // 留空：自动从 xxx.github.io 推断；项目页仓库也自动识别
    repo: '',           // 留空：同上
    branch: 'main',
    dir: 'posts',
    pollMs: 45000,      // 清单轮询间隔（走 CDN，不消耗 API 配额）
    apiPollMs: 300000,  // 退化为 GitHub API 时的轮询间隔（省配额）
    summaryLen: 120
  };
  /* =========================================== */

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var state = {
    source: '',        // manifest | api | demo
    files: [],
    posts: [],         // 已解析文章
    byFile: {},
    q: '',
    stamp: '',         // 清单签名，用于判断“是否有更新”
    loading: false
  };

  /* ---------------- 小工具 ---------------- */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function safeUrl(u) {
    u = String(u || '').trim();
    if (/^(https?:|mailto:|#|\/|\.\/|\.\.\/)/i.test(u)) return u;
    return '#';
  }

  function toast(msg) {
    var el = $('.toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  function setSync(text, st) {
    var box = $('#sync');
    if (!box) return;
    $('#syncText').textContent = text;
    box.setAttribute('data-state', st || 'ok');
  }

  /* ---------------- Markdown（够用的子集） ---------------- */
  function inline(text) {
    var codes = [];
    var s = esc(text);
    s = s.replace(/`([^`]+)`/g, function (_, p) {
      codes.push(p);
      return '\u0000' + (codes.length - 1) + '\u0000';
    });
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, function (_, alt, src) {
      return '<img src="' + safeUrl(src.replace(/&amp;/g, '&')) + '" alt="' + alt + '" loading="lazy">';
    });
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, function (_, txt, href) {
      return '<a href="' + safeUrl(href.replace(/&amp;/g, '&')) + '" target="_blank" rel="noopener">' + txt + '</a>';
    });
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
    s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    s = s.replace(/\u0000(\d+)\u0000/g, function (_, i) {
      return '<code>' + codes[+i] + '</code>';
    });
    return s;
  }

  var RE_BLOCK = /^(#{1,6}\s|```|>\s?|[-*+]\s|\d+[.)]\s)/;

  function renderMd(md) {
    var lines = String(md).replace(/\r\n?/g, '\n').split('\n');
    var out = [], list = null, i = 0, m;

    function closeList() {
      if (list) { out.push('</' + list + '>'); list = null; }
    }

    while (i < lines.length) {
      var line = lines[i];

      if (/^```/.test(line)) {
        closeList();
        var lang = line.slice(3).trim(), buf = [];
        i++;
        while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
        i++;
        out.push('<pre' + (lang ? ' data-lang="' + esc(lang) + '"' : '') + '><code>' +
          esc(buf.join('\n')) + '</code></pre>');
        continue;
      }

      if (/^\s*$/.test(line)) { closeList(); i++; continue; }

      if ((m = /^(#{1,6})\s+(.*)$/.exec(line))) {
        closeList();
        out.push('<h' + m[1].length + '>' + inline(m[2]) + '</h' + m[1].length + '>');
        i++; continue;
      }

      if (/^\s*(?:\*\s*\*\s*\*|---|___)\s*$/.test(line)) {
        closeList(); out.push('<hr>'); i++; continue;
      }

      if (/^>\s?/.test(line)) {
        closeList();
        var qbuf = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) qbuf.push(lines[i++].replace(/^>\s?/, ''));
        out.push('<blockquote>' + qbuf.map(inline).join('<br>') + '</blockquote>');
        continue;
      }

      if ((m = /^(?:[-*+])\s+(.*)$/.exec(line))) {
        if (list !== 'ul') { closeList(); out.push('<ul>'); list = 'ul'; }
        out.push('<li>' + inline(m[1]) + '</li>'); i++; continue;
      }

      if ((m = /^\d+[.)]\s+(.*)$/.exec(line))) {
        if (list !== 'ol') { closeList(); out.push('<ol>'); list = 'ol'; }
        out.push('<li>' + inline(m[1]) + '</li>'); i++; continue;
      }

      closeList();
      var p = [line];
      i++;
      while (i < lines.length && !/^\s*$/.test(lines[i]) && !RE_BLOCK.test(lines[i])) p.push(lines[i++]);
      out.push('<p>' + p.map(inline).join('<br>') + '</p>');
    }
    closeList();
    return out.join('\n');
  }

  /* ---------------- 文章解析 ---------------- */
  function extractSummary(text, len) {
    var t = String(text)
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/^\s*>\s?/gm, '')
      .replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, '')
      .replace(/[*_~`]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (t.length > len) t = t.slice(0, len).replace(/[，。、,.]?$/, '') + '…';
    return t;
  }

  function parsePost(file, raw) {
    var body = raw, fm = /^---\n([\s\S]*?)\n---\n?/.exec(raw);
    var title = '', date = '', tags = [], summary = '';

    if (fm) {
      body = raw.slice(fm[0].length);
      fm[1].split('\n').forEach(function (line) {
        var m = /^([A-Za-z_]+)\s*[:：]\s*(.*)$/.exec(line);
        if (!m) return;
        var k = m[1].toLowerCase();
        var v = m[2].trim().replace(/^["']|["']$/g, '');
        if (k === 'title') title = v;
        else if (k === 'date') date = v;
        else if (k === 'tags' || k === 'tag') {
          tags = v.replace(/^\[|\]$/g, '').split(/[,，]/).map(function (x) { return x.trim(); }).filter(Boolean);
        } else if (k === 'summary' || k === 'description') summary = v;
      });
    }

    if (!title) {
      var h = /^#\s+(.+)$/m.exec(body);
      title = h ? h[1].replace(/[*_`]/g, '').trim() : file.replace(/\.md$/i, '');
    }
    if (!date) {
      var d = /(\d{4}-\d{2}-\d{2})/.exec(file);
      if (d) date = d[1];
    }
    if (!summary) summary = extractSummary(body, CFG.summaryLen);

    return {
      file: file, title: title, date: date, tags: tags,
      summary: summary, body: body, raw: raw, htm: renderMd(body),
      key: (title + ' ' + tags.join(' ') + ' ' + body).toLowerCase()
    };
  }

  /* ---------------- 数据获取 ---------------- */
  function repoInfo() {
    if (CFG.owner && CFG.repo) return { owner: CFG.owner, repo: CFG.repo };
    var host = location.hostname;
    if (/\.github\.io$/i.test(host)) {
      var owner = host.split('.')[0];
      var seg = location.pathname.split('/').filter(Boolean)[0];
      return { owner: owner, repo: seg || (owner + '.github.io') };
    }
    return null;
  }

  // 文章原文与清单同源（都在 Pages 上），直接相对路径取，最快也最稳
  function rawUrl(file) {
    return CFG.dir + '/' + encodeURI(file);
  }

  function bust(u) {
    return u + (u.indexOf('?') >= 0 ? '&' : '?') + 't=' + Date.now();
  }

  function fetchText(url, opts) {
    return fetch(url, Object.assign({ cache: 'no-store', credentials: 'omit' }, opts || {}))
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url);
        return r.text();
      });
  }

  // 单篇失败重试两次；再退到 raw.githubusercontent（跨域 CDN 偶尔更稳）
  function fetchBody(file) {
    var url = rawUrl(file);
    return fetchText(url).catch(function () {
      return new Promise(function (res) { setTimeout(res, 300); })
        .then(function () { return fetchText(url); });
    }).catch(function () {
      var info = repoInfo();
      if (!info) throw new Error('body failed');
      return fetchText('https://raw.githubusercontent.com/' + info.owner + '/' + info.repo +
        '/' + CFG.branch + '/' + CFG.dir + '/' + encodeURIComponent(file));
    });
  }

  // 1) 清单：posts/index.json（纯静态，走 Pages CDN，不耗 API 配额）
  function fetchManifestFiles() {
    return fetchText(bust(CFG.dir + '/index.json')).then(function (txt) {
      var data = JSON.parse(txt);
      var arr = Array.isArray(data) ? data : (data.posts || data.files || []);
      var files = arr.map(function (x) { return typeof x === 'string' ? x : (x.file || x.name || ''); })
        .filter(function (x) { return /\.md$/i.test(x); });
      if (!files.length) throw new Error('清单为空');
      return files;
    });
  }

  // 2) 退化：GitHub Contents API（没有清单时兜底）
  function fetchApiFiles() {
    var info = repoInfo();
    if (!info) throw new Error('无法确定仓库');
    var api = 'https://api.github.com/repos/' + info.owner + '/' + info.repo +
      '/contents/' + CFG.dir + '?ref=' + CFG.branch;
    return fetchText(bust(api)).then(function (txt) {
      var arr = JSON.parse(txt);
      if (!Array.isArray(arr)) throw new Error('API 返回异常');
      var files = arr.filter(function (x) { return /\.md$/i.test(x.name); })
        .map(function (x) { return x.name; });
      if (!files.length) throw new Error('目录下没有 .md');
      return files;
    });
  }

  function loadDemo() {
    return new Promise(function (resolve) {
      state.source = 'demo';
      state.posts = DEMO.map(function (p) { return parsePost(p.file, p.raw); });
      state.files = DEMO.map(function (p) { return p.file; });
      state.byFile = {};
      state.posts.forEach(function (p) { state.byFile[p.file] = p; });
      state.loading = false;
      setSync('演示数据', 'ok');
      renderList();
      route();
      resolve();
    });
  }

  function fetchAll(files) {
    var out = [], idx = 0, conc = 3;
    return new Promise(function (resolve) {
      if (!files.length) return resolve([]);
      var done = 0;

      function next() {
        if (idx >= files.length) return;
        var file = files[idx++];
        fetchBody(file)
          .then(function (txt) { out.push(parsePost(file, txt)); })
          .catch(function () { /* 单篇失败不影响整体 */ })
          .then(function () {
            done++;
            if (done === files.length) return finish();
            next();
          });
      }
      function finish() {
        out.sort(function (a, b) {
          return String(b.date).localeCompare(String(a.date)) ||
            b.file.localeCompare(a.file);
        });
        resolve(out);
      }
      for (var k = 0; k < Math.min(conc, files.length); k++) next();
    });
  }

  /* ---------------- 模糊搜索 ---------------- */
  function fuzzyScore(q, s) {
    q = q.toLowerCase().trim();
    s = (s || '').toLowerCase();
    if (!q) return 1;
    var pos = 0, score = 0, run = 0;
    for (var i = 0; i < q.length; i++) {
      var ch = q[i];
      if (ch === ' ') { run = 0; continue; }
      var idx = s.indexOf(ch, pos);
      if (idx < 0) return -1;
      if (idx === pos && pos > 0) { run++; score += 2 + run; }
      else { run = 0; score += 1; }
      if (idx === 0 || /[\s,，。、\-_/|（(【[]/.test(s[idx - 1] || '')) score += 2;
      pos = idx + 1;
    }
    // 连续子串额外加权，让“完全包含”排前面
    if (s.indexOf(q) >= 0) score += 20 + q.length;
    return score;
  }

  function highlight(html, q) {
    if (!q) return html;
    var terms = q.trim().split(/\s+/).filter(function (t) { return t.length > 0; });
    if (!terms.length) return html;
    var re = new RegExp('(' + terms.map(function (t) {
      return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }).join('|') + ')', 'gi');
    return html.replace(re, '<mark>$1</mark>');
  }

  /* ---------------- 渲染 ---------------- */
  function cardHtml(p, q) {
    var meta = [];
    if (p.date) meta.push('<span>' + esc(p.date) + '</span><span class="dot">·</span>');
    p.tags.forEach(function (t) {
      meta.push('<span class="tag">' + highlight(esc(t), q) + '</span>');
    });
    return '<li>' +
      '<a class="post-card" href="#/' + encodeURIComponent(p.file) + '">' +
      '<h2 class="post-title">' + highlight(esc(p.title), q) + '</h2>' +
      '<div class="post-meta">' + meta.join('') + '</div>' +
      '<p class="post-sum">' + highlight(esc(p.summary), q) + '</p>' +
      '</a></li>';
  }

  function renderList() {
    var q = state.q.trim();
    var list = state.posts.slice();

    if (q) {
      list = list.map(function (p) {
        var s = fuzzyScore(q, p.title) * 3;
        var st = fuzzyScore(q, p.tags.join(' '));
        var ss = fuzzyScore(q, p.summary);
        var sb = fuzzyScore(q, p.key);
        var best = Math.max(s, st * 2, ss, sb * 0.6);
        return { p: p, score: best };
      }).filter(function (x) { return x.score > 0; })
        .sort(function (a, b) { return b.score - a.score; })
        .map(function (x) { return x.p; });
    }

    $('#posts').innerHTML = list.map(function (p) { return cardHtml(p, q); }).join('');
    $('#empty').hidden = list.length > 0;

    var meta = q
      ? '找到 ' + list.length + ' 篇匹配「' + esc(q) + '」'
      : '共 ' + state.posts.length + ' 篇';
    $('#listMeta').textContent = meta;
  }

  function openPost(file) {
    var p = state.byFile[file];
    if (!p && state.source === 'demo') {
      var d = DEMO.find(function (x) { return x.file === file; });
      if (d) p = parsePost(d.file, d.raw);
    }
    if (!p) { location.hash = ''; return; }

    document.title = p.title + ' · ' + CFG.siteTitle;
    var meta = [];
    if (p.date) meta.push('<span>' + esc(p.date) + '</span>');
    p.tags.forEach(function (t) { meta.push('<span class="tag">' + esc(t) + '</span>'); });

    $('#postView').innerHTML =
      '<div class="post-head">' +
      '<a class="back" href="#">← 全部文章</a>' +
      '<h1>' + esc(p.title) + '</h1>' +
      '<div class="post-meta">' + meta.join('') + '</div>' +
      '</div>' +
      '<div class="post-body">' + p.htm + '</div>';

    $('#listView').hidden = true;
    $('#postView').hidden = false;
    window.scrollTo(0, 0);
  }

  function showList() {
    document.title = CFG.siteTitle;
    $('#postView').hidden = true;
    $('#listView').hidden = false;
    $('#postView').innerHTML = '';
  }

  function route() {
    var h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    if (h && /\.md$/i.test(h)) openPost(h);
    else showList();
  }

  /* ---------------- 主流程 ---------------- */
  function load() {
    if (state.loading) return;
    state.loading = true;
    $('#loadErr').hidden = true;

    var isDemo = /(?:^|[?&])demo=1/.test(location.search);
    if (isDemo) return loadDemo();

    var ready = fetchManifestFiles().then(function (files) {
      state.source = 'manifest';
      return files;
    }).catch(function () {
      return fetchApiFiles().then(function (files) {
        state.source = 'api';
        return files;
      });
    });

    ready.then(function (files) {
      state.stamp = JSON.stringify(files);
      $('#listMeta').textContent = '加载中…';
      return fetchAll(files).then(function (posts) {
        state.posts = posts;
        state.files = files;
        state.byFile = {};
        posts.forEach(function (p) { state.byFile[p.file] = p; });
        state.loading = false;
        setSync('已同步', 'ok');
        renderList();
        route();
        if (!posts.length && files.length) {
          $('#loadErr').hidden = false;
          $('#loadErr').innerHTML = '清单里有 ' + files.length +
            ' 个文件，但一个都没取到。<br>请确认 <code>' + esc(CFG.dir) +
            '/</code> 目录下的 .md 文件名与清单完全一致（含大小写）。';
        }
      });
    }).catch(function (e) {
      state.loading = false;
      setSync('未同步', 'err');
      $('#loadErr').hidden = false;
      $('#loadErr').innerHTML =
        '读不到文章列表。<br>请确认仓库里有 <code>' + esc(CFG.dir) + '/index.json</code>' +
        '（或按 README 开启自动生成清单的 Action），<br>并确认 Pages 已部署到该仓库。';
      $('#listMeta').textContent = '';
      console.error(e);
    });
  }

  // 静默检查更新：只拉清单，比对签名
  function check() {
    if (state.source === 'demo' || state.source === '' || state.loading) return;
    if (document.hidden) return;
    if (state.source === 'api' && Date.now() - (state.lastApi || 0) < CFG.apiPollMs) return;

    var p = state.source === 'api' ? fetchApiFiles() : fetchManifestFiles();
    p.then(function (files) {
      if (state.source === 'api') state.lastApi = Date.now();
      var stamp = JSON.stringify(files);
      if (stamp !== state.stamp) {
        state.stamp = stamp;
        setSync('有新文章', 'busy');
        state.loading = false;
        load();
        toast('已同步最新文章');
      } else {
        setSync('已同步', 'ok');
      }
    }).catch(function () {
      setSync('同步暂停', 'err');
    });
  }

  function bind() {
    $('#brand').textContent = CFG.siteTitle;
    document.title = CFG.siteTitle;

    $('#q').addEventListener('input', function (e) {
      state.q = e.target.value;
      if ($('#postView').hidden === false) location.hash = '';
      renderList();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === '/' && document.activeElement !== $('#q')) {
        e.preventDefault();
        $('#q').focus();
      }
      if (e.key === 'Escape' && document.activeElement === $('#q')) {
        $('#q').value = ''; state.q = ''; renderList(); $('#q').blur();
      }
    });

    $('#footRight').addEventListener('click', function (e) {
      e.preventDefault();
      location.hash = '';
    });

    window.addEventListener('hashchange', route);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) check();
    });

    $('#footLeft').textContent = '用 Markdown 写作 · 由 GitHub Pages 托管';
  }

  /* ---------------- 演示数据（?demo=1） ---------------- */
  var DEMO = [
    {
      file: 'hello-world.md',
      raw: '---\ntitle: 你好，世界\ndate: 2026-12-28\ntags: [开始, 说明]\n---\n\n' +
        '这是第一篇文章，也是这个博客的模板。整个站点只有三个文件：\n\n' +
        '- `index.html` 页面骨架\n- `assets/style.css` 样式\n- `assets/app.js` 逻辑\n\n' +
        '> 写新文章只需要在 `posts/` 里加一个 `.md` 文件，push 上去就发布了。\n\n' +
        '## 支持的写法\n\n' +
        '**粗体**、*斜体*、~~删除线~~、`行内代码`、[链接](https://pages.github.com)。\n\n' +
        '```js\nconst hello = "world";\nconsole.log(hello);\n```\n\n' +
        '1. 有序列表\n2. 第二项\n\n- 无序列表\n- 第二项\n\n---\n\n最后一段普通文字。'
    },
    {
      file: '2026-12-27-search.md',
      raw: '---\ntitle: 关于模糊搜索\ndate: 2026-12-27\ntags: [功能]\n---\n\n' +
        '搜索框支持模糊匹配：输入的字不必连续，只要按顺序出现就能命中。\n\n' +
        '比如输入「模搜」可以找到这篇文章；输入「git pages」也能命中文中提到 GitHub Pages 的段落。\n\n' +
        '按 `/` 可以快速聚焦搜索框，`Esc` 清空。'
    },
    {
      file: '2026-12-26-write.md',
      raw: '---\ntitle: 写作流程\ndate: 2026-12-26\ntags: [流程, Markdown]\n---\n\n' +
        '1. 新建 `posts/2026-12-29-标题.md`\n2. 顶部写 front-matter（title / date / tags）\n3. 下面直接写 Markdown\n4. `git add . && git commit -m "新文章" && git push`\n\n' +
        '推送后 Action 会重新生成 `posts/index.json`，几十秒后页面自动刷新出这篇。'
    }
  ];

  /* ---------------- 启动 ---------------- */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  function init() {
    bind();
    load();
    setInterval(check, CFG.pollMs);
  }
})();
