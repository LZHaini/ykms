/* Yk'm · 博客前端
 * 内容：仓库里 posts/*.md（Markdown + 可选 front-matter）
 * 数据源：posts/index.json（Pages 同源，轮询成本为零）→ 退化为 GitHub API
 * 无构建、无依赖，push 即发布
 */
(function () {
  'use strict';

  /* ================= 可改配置 ================= */
  var CFG = {
    siteTitle: "Yk'm",
    tagline: '人生如逆旅，我亦是行人。',
    about: "这里是 Yk'm 的个人博客，用来存放学习资料、收藏与随手记下的想法。\n\n- 内容用 Markdown 写作，改完 push 即生效\n- 站点托管在 GitHub Pages\n- 源码仓库：[LZHaini/ykms](https://github.com/LZHaini/ykms)",
    footerLinks: [
      { label: '友情链接1', url: '#' },
      { label: '友情链接2', url: '#' }
    ],
    copyright: "© 2025 Yk'm 保留所有权利",
    icp: '备案号：待填写',
    owner: '',            // 留空：自动从 xxx.github.io 推断
    repo: '',             // 留空：同上
    branch: 'main',
    dir: 'posts',
    pollMs: 45000,        // 清单轮询间隔（走 CDN，不消耗 API 配额）
    apiPollMs: 300000,    // 退化为 GitHub API 时的轮询间隔
    summaryLen: 120,
    tabs: [
      { key: '', label: '首页' },
      { key: '学习资料', label: '学习资料' },
      { key: '收藏', label: '收藏' },
      { key: 'about', label: '关于' }
    ]
  };
  /* =========================================== */

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var state = {
    source: '',
    files: [],
    posts: [],
    byFile: {},
    q: '',
    cat: '',
    view: 'list',
    stamp: '',
    loading: false,
    lastApi: 0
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

  function setSync(st) {
    var box = $('#sync');
    if (box) box.setAttribute('data-state', st || 'ok');
  }

  function fmtDate(d) {
    if (!d) return '';
    d = String(d).trim();
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/.exec(d);
    if (!m) return d;
    var out = m[1] + '/' + ('0' + m[2]).slice(-2) + '/' + ('0' + m[3]).slice(-2);
    if (m[4]) out += ' ' + ('0' + m[4]).slice(-2) + ':' + ('0' + m[5]).slice(-2) + ':' + ('0' + (m[6] || '00')).slice(-2);
    return out;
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

  function readTime(body) {
    var n = String(body).replace(/\s/g, '').length;
    return Math.max(1, Math.round(n / 400));
  }

  function parsePost(file, raw) {
    var body = raw, fm = /^---\n([\s\S]*?)\n---\n?/.exec(raw);
    var title = '', date = '', tags = [], summary = '', category = '';

    if (fm) {
      body = raw.slice(fm[0].length);
      fm[1].split('\n').forEach(function (line) {
        var m = /^([A-Za-z_]+)\s*[:：]\s*(.*)$/.exec(line);
        if (!m) return;
        var k = m[1].toLowerCase();
        var v = m[2].trim().replace(/^["']|["']$/g, '');
        if (k === 'title') title = v;
        else if (k === 'date') date = v;
        else if (k === 'category' || k === '分类') category = v;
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
      category: category || '首页',
      summary: summary, body: body, raw: raw, htm: renderMd(body),
      minutes: readTime(body),
      key: (title + ' ' + (category || '') + ' ' + tags.join(' ') + ' ' + body).toLowerCase()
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

  // 文章原文与清单同源（都在 Pages 上），相对路径最快也最稳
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

  // 单篇失败重试一次；再退到 raw.githubusercontent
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

  // 1) 清单：posts/index.json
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

  // 2) 退化：GitHub Contents API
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
  function renderTabs() {
    var html = CFG.tabs.map(function (t) {
      var active = (t.key === 'about')
        ? state.view === 'about'
        : (state.view === 'list' && state.cat === t.key);
      var href = t.key === 'about' ? '#/about' : (t.key ? '#/c/' + encodeURIComponent(t.key) : '#/');
      return '<a class="tab' + (active ? ' active' : '') + '" href="' + href + '">' + esc(t.label) + '</a>';
    }).join('');
    $('#tabs').innerHTML = html;
  }

  function metaLine(p, q) {
    var parts = [
      '分类：' + esc(p.category),
      '发布时间：' + esc(fmtDate(p.date) || '未标注'),
      '阅读 ' + p.minutes + ' 分钟'
    ];
    return parts.map(function (t) { return '<span>' + highlight(t, q) + '</span>'; })
      .join('<span class="sep">·</span>');
  }

  function cardHtml(p, q) {
    return '<li>' +
      '<a class="post-card" href="#/' + encodeURIComponent(p.file) + '">' +
      '<h2 class="post-title">' + highlight(esc(p.title), q) + '</h2>' +
      '<div class="post-meta">' + metaLine(p, q) + '</div>' +
      '<p class="post-sum">' + highlight(esc(p.summary), q) + '</p>' +
      '</a></li>';
  }

  function renderList() {
    var q = state.q.trim();
    var list = state.posts.filter(function (p) {
      return !state.cat || p.category === state.cat;
    });

    if (q) {
      list = list.map(function (p) {
        var best = Math.max(
          fuzzyScore(q, p.title) * 3,
          fuzzyScore(q, p.category) * 2,
          fuzzyScore(q, p.tags.join(' ')) * 2,
          fuzzyScore(q, p.summary),
          fuzzyScore(q, p.key) * 0.6
        );
        return { p: p, score: best };
      }).filter(function (x) { return x.score > 0; })
        .sort(function (a, b) { return b.score - a.score; })
        .map(function (x) { return x.p; });
    }

    $('#posts').innerHTML = list.map(function (p) { return cardHtml(p, q); }).join('');
    $('#empty').hidden = list.length > 0;
    if (!list.length) {
      $('#empty').textContent = q ? '没有匹配「' + q + '」的文章'
        : (state.cat ? '「' + state.cat + '」里还没有文章' : '这里还没有文章');
    }

    $('#listMeta').textContent = q
      ? '找到 ' + list.length + ' 篇'
      : (state.cat ? state.cat + ' · ' + list.length + ' 篇' : '共 ' + list.length + ' 篇');
  }

  function openPost(file) {
    var p = state.byFile[file];
    if (!p) { location.hash = '#/'; return; }

    document.title = p.title + " - " + CFG.siteTitle;
    var crumb = [
      '<a href="#/">首页</a>',
      '<span class="bar">|</span>',
      '<span>' + esc(fmtDate(p.date) || '未标注时间') + '</span>',
      '<span class="bar">|</span>',
      '<span>阅读 ' + p.minutes + ' 分钟</span>'
    ].join('');

    $('#postView').innerHTML =
      '<div class="post-head">' +
      '<h1>' + esc(p.title) + '</h1>' +
      '<div class="crumb">' + crumb + '</div>' +
      '</div>' +
      '<div class="post-body">' + p.htm + '</div>' +
      '<a class="btn-back" href="#/">返回文章列表</a>';

    $('#listView').hidden = true;
    $('#postView').hidden = false;
    window.scrollTo(0, 0);
  }

  function showAbout() {
    document.title = '关于 - ' + CFG.siteTitle;
    $('#postView').innerHTML = '<div class="about-box"><h1>关于</h1>' + renderMd(CFG.about) + '</div>';
    $('#listView').hidden = true;
    $('#postView').hidden = false;
    window.scrollTo(0, 0);
  }

  function showList() {
    document.title = CFG.siteTitle;
    $('#postView').hidden = true;
    $('#postView').innerHTML = '';
    $('#listView').hidden = false;
    renderList();
  }

  function route() {
    var h = decodeURIComponent(location.hash.replace(/^#/, ''));
    if (!h || h === '/') {
      state.view = 'list'; state.cat = '';
      showList();
    } else if (h === '/about') {
      state.view = 'about';
      showAbout();
    } else if (h.indexOf('/c/') === 0) {
      state.view = 'list'; state.cat = h.slice(3);
      showList();
    } else if (/\.md$/i.test(h)) {
      state.view = 'post';
      openPost(h.replace(/^\/+/, ''));
    } else {
      state.view = 'list'; state.cat = '';
      showList();
    }
    renderTabs();
  }

  /* ---------------- 主流程 ---------------- */
  function loadDemo() {
    return new Promise(function (resolve) {
      state.source = 'demo';
      state.posts = DEMO.map(function (p) { return parsePost(p.file, p.raw); });
      state.files = DEMO.map(function (p) { return p.file; });
      state.byFile = {};
      state.posts.forEach(function (p) { state.byFile[p.file] = p; });
      state.loading = false;
      setSync('ok');
      route();
      resolve();
    });
  }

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
      return fetchAll(files).then(function (posts) {
        state.posts = posts;
        state.files = files;
        state.byFile = {};
        posts.forEach(function (p) { state.byFile[p.file] = p; });
        state.loading = false;
        setSync('ok');
        route();
        if (!posts.length && files.length) {
          $('#loadErr').hidden = false;
          $('#loadErr').innerHTML = '清单里有 ' + files.length +
            ' 个文件，但一个都没取到。<br>请确认 <code>' + esc(CFG.dir) +
            '/</code> 下的 .md 文件名与清单完全一致（含大小写）。';
        }
      });
    }).catch(function (e) {
      state.loading = false;
      setSync('err');
      $('#loadErr').hidden = false;
      $('#loadErr').innerHTML =
        '读不到文章列表。<br>请确认仓库里有 <code>' + esc(CFG.dir) + '/index.json</code>' +
        '，并确认 Pages 已部署到该仓库。';
      console.error(e);
    });
  }

  function check() {
    if (state.source === 'demo' || state.source === '' || state.loading) return;
    if (document.hidden) return;
    if (state.source === 'api' && Date.now() - state.lastApi < CFG.apiPollMs) return;

    var p = state.source === 'api' ? fetchApiFiles() : fetchManifestFiles();
    p.then(function (files) {
      if (state.source === 'api') state.lastApi = Date.now();
      var stamp = JSON.stringify(files);
      if (stamp !== state.stamp) {
        state.stamp = stamp;
        setSync('busy');
        state.loading = false;
        load();
      } else {
        setSync('ok');
      }
    }).catch(function () {
      setSync('err');
    });
  }

  function bind() {
    $('#brand').textContent = CFG.siteTitle;
    document.title = CFG.siteTitle;
    $('#tagline').textContent = CFG.tagline;
    $('#copyright').textContent = CFG.copyright;
    $('#icp').textContent = CFG.icp;
    $('#footLinks').innerHTML = CFG.footerLinks.map(function (l) {
      return '<a href="' + safeUrl(l.url) + '"' + (/^https?:/i.test(l.url) ? ' target="_blank" rel="noopener"' : '') + '>' +
        esc(l.label) + '</a>';
    }).join('');

    $('#q').addEventListener('input', function (e) {
      state.q = e.target.value;
      if (state.view !== 'list') location.hash = '#/';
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

    window.addEventListener('hashchange', route);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) check();
    });
  }

  /* ---------------- 演示数据（?demo=1） ---------------- */
  var DEMO = [
    {
      file: 'hello-world.md',
      raw: '---\ntitle: 你好，世界\ndate: 2026-12-28 10:20:00\ncategory: 首页\ntags: [开始, 说明]\n---\n\n' +
        '这是第一篇文章，也是这个博客的模板。整站只有三个文件：\n\n' +
        '- `index.html` 页面骨架\n- `assets/style.css` 样式\n- `assets/app.js` 逻辑\n\n' +
        '> 写新文章只需要在 `posts/` 里加一个 `.md` 文件，push 上去就发布了。\n\n' +
        '## 支持的写法\n\n' +
        '**粗体**、*斜体*、~~删除线~~、`行内代码`、[链接](https://pages.github.com)。\n\n' +
        '```js\nconst hello = "world";\n```\n\n1. 有序列表\n2. 第二项\n\n- 无序列表\n- 第二项\n\n---\n\n最后一段普通文字。'
    },
    {
      file: '2026-12-27-search.md',
      raw: '---\ntitle: 关于模糊搜索\ndate: 2026-12-27 09:12:00\ncategory: 学习资料\ntags: [功能, 搜索]\n---\n\n' +
        '搜索框支持模糊匹配：输入的字不必连续，只要按顺序出现就能命中。\n\n' +
        '比如输入「模搜」可以找到这篇文章。\n\n按 `/` 可以快速聚焦搜索框，`Esc` 清空。'
    },
    {
      file: '2026-12-26-write.md',
      raw: '---\ntitle: 写作与发布流程\ndate: 2026-12-26 21:40:00\ncategory: 学习资料\ntags: [流程, Markdown]\n---\n\n' +
        '1. 新建 `posts/2026-12-29-标题.md`\n2. 顶部写 front-matter\n3. 下面写 Markdown\n4. push 上去\n\n' +
        '推送后 `posts/index.json` 更新，页面自动加载新文章。'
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
    renderTabs();
    load();
    setInterval(check, CFG.pollMs);
  }
})();
