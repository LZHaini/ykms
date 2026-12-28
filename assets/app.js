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
    // 每日一言：写法是「句子 —— 作者」。一轮走完才会重复，列表越长重复周期越久。
    // 想加句子直接往数组里加一行即可；把 quotes 清空则固定显示 tagline。
    quotes: [
      '人生如逆旅，我亦是行人。 —— 苏轼',
      '且将新火试新茶，诗酒趁年华。 —— 苏轼',
      '竹杖芒鞋轻胜马，谁怕？一蓑烟雨任平生。 —— 苏轼',
      '不识庐山真面目，只缘身在此山中。 —— 苏轼',
      '博观而约取，厚积而薄发。 —— 苏轼',
      '人间有味是清欢。 —— 苏轼',
      '腹有诗书气自华。 —— 苏轼',
      '行到水穷处，坐看云起时。 —— 王维',
      '明月松间照，清泉石上流。 —— 王维',
      '大漠孤烟直，长河落日圆。 —— 王维',
      '采菊东篱下，悠然见南山。 —— 陶渊明',
      '盛年不重来，一日难再晨。 —— 陶渊明',
      '奇文共欣赏，疑义相与析。 —— 陶渊明',
      '学而不思则罔，思而不学则殆。 —— 孔子',
      '君子和而不同，小人同而不和。 —— 孔子',
      '三人行，必有我师焉。 —— 孔子',
      '知之为知之，不知为不知，是知也。 —— 孔子',
      '上善若水，水善利万物而不争。 —— 老子',
      '千里之行，始于足下。 —— 老子',
      '天下难事，必作于易；天下大事，必作于细。 —— 老子',
      '知人者智，自知者明。 —— 老子',
      '吾生也有涯，而知也无涯。 —— 庄子',
      '相濡以沫，不如相忘于江湖。 —— 庄子',
      '天地有大美而不言。 —— 庄子',
      '人生天地之间，若白驹之过隙，忽然而已。 —— 庄子',
      '富贵不能淫，贫贱不能移，威武不能屈。 —— 孟子',
      '尽信书，则不如无书。 —— 孟子',
      '不积跬步，无以至千里；不积小流，无以成江海。 —— 荀子',
      '锲而舍之，朽木不折；锲而不舍，金石可镂。 —— 荀子',
      '路漫漫其修远兮，吾将上下而求索。 —— 屈原',
      '沉舟侧畔千帆过，病树前头万木春。 —— 刘禹锡',
      '世之奇伟、瑰怪，非常之观，常在于险远。 —— 王安石',
      '不畏浮云遮望眼，自缘身在最高层。 —— 王安石',
      '问渠那得清如许？为有源头活水来。 —— 朱熹',
      '读书之法，在循序而渐进，熟读而精思。 —— 朱熹',
      '纸上得来终觉浅，绝知此事要躬行。 —— 陆游',
      '山重水复疑无路，柳暗花明又一村。 —— 陆游',
      '会当凌绝顶，一览众山小。 —— 杜甫',
      '读书破万卷，下笔如有神。 —— 杜甫',
      '尔曹身与名俱灭，不废江河万古流。 —— 杜甫',
      '天生我材必有用，千金散尽还复来。 —— 李白',
      '长风破浪会有时，直挂云帆济沧海。 —— 李白',
      '文章合为时而著，歌诗合为事而作。 —— 白居易',
      '同是天涯沦落人，相逢何必曾相识。 —— 白居易',
      '业精于勤，荒于嬉；行成于思，毁于随。 —— 韩愈',
      '师者，所以传道受业解惑也。 —— 韩愈',
      '书山有路勤为径，学海无涯苦作舟。 —— 韩愈',
      '千磨万击还坚劲，任尔东西南北风。 —— 郑板桥',
      '世事洞明皆学问，人情练达即文章。 —— 曹雪芹',
      '非淡泊无以明志，非宁静无以致远。 —— 诸葛亮',
      '静以修身，俭以养德。 —— 诸葛亮',
      '岁月不居，时节如流。 —— 孔融',
      '天行健，君子以自强不息。 —— 周易',
      '苟日新，日日新，又日新。 —— 礼记',
      '博学之，审问之，慎思之，明辨之，笃行之。 —— 礼记',
      '玉不琢，不成器；人不学，不知道。 —— 礼记',
      '世上本没有路，走的人多了，也便成了路。 —— 鲁迅',
      '愿中国青年都摆脱冷气，只是向上走。 —— 鲁迅',
      '我来不及认真地年轻，待明白过来时，只能选择认真地老去。 —— 三毛',
      '如果有来生，要做一棵树，站成永恒，没有悲欢的姿势。 —— 三毛',
      '世界以痛吻我，要我报之以歌。 —— 泰戈尔',
      '天空没有留下翅膀的痕迹，但我已飞过。 —— 泰戈尔',
      '假如生活欺骗了你，不要悲伤，不要心急。 —— 普希金',
      '一切都会过去，而那过去的，就会变成亲切的怀恋。 —— 普希金',
      '冬天来了，春天还会远吗？ —— 雪莱',
      '一个人并不是生来要给打败的，你尽可以消灭他，可就是打不败他。 —— 海明威',
      '世界上只有一种真正的英雄主义，就是认清生活的真相后依然热爱生活。 —— 罗曼·罗兰',
      '我们都在阴沟里，但仍有人仰望星空。 —— 王尔德',
      '一个人知道自己为什么而活，就可以忍受任何一种生活。 —— 尼采',
      '要么庸俗，要么孤独。 —— 叔本华',
      '人生实如钟摆，在痛苦与无聊之间摆动。 —— 叔本华',
      '人生而自由，却无往不在枷锁之中。 —— 卢梭',
      '世界上最宽阔的是海洋，比海洋更宽阔的是天空，比天空更宽阔的是人的胸怀。 —— 雨果',
      '幸福的家庭都是相似的，不幸的家庭各有各的不幸。 —— 托尔斯泰',
      '我思故我在。 —— 笛卡尔',
      '知识就是力量。 —— 培根',
      '读史使人明智，读诗使人灵秀。 —— 培根',
      '想象力比知识更重要。 —— 爱因斯坦',
      '天才是百分之一的灵感加百分之九十九的汗水。 —— 爱迪生',
      '我唯一知道的，就是我一无所知。 —— 苏格拉底',
      '人是万物的尺度。 —— 普罗泰戈拉',
      '求知若饥，虚心若愚。 —— 乔布斯',
      '把每一天当作生命中的最后一天来过。 —— 乔布斯',
      '当你想要某种东西时，整个宇宙会合力助你实现愿望。 —— 保罗·柯艾略'
    ],
    about: "这里是 Yk'm 的个人博客，用来存放学习资料、收藏与随手记下的想法。\n\n- 内容用 Markdown 写作，改完 push 即生效\n- 站点托管在 GitHub Pages\n- 源码仓库：[LZHaini/ykms](https://github.com/LZHaini/ykms)",
    footerLinks: [],       // 页脚友情链接：[{ label:'名字', url:'https://…' }]；空数组 = 不显示这一行
    copyright: '',         // 留空 = 自动显示「© 2025–今年 Yk'm 保留所有权利」
    icp: '',               // 留空 = 不显示备案行；有备案号再填
    owner: '',            // 留空：自动从 xxx.github.io 推断
    repo: '',             // 留空：同上
    branch: 'main',
    dir: 'posts',
    pollMs: 45000,        // 清单轮询间隔（走 CDN，不消耗 API 配额）
    apiPollMs: 300000,    // 退化为 GitHub API 时的轮询间隔
    listPageSize: 5,      // 列表每页文章数（分页：首页/上一页/下一页/尾页）
    coverApi: 'https://api.elaina.cat/random/',   // 文章页封面随机图接口（改成 '' 就关掉封面）
    coverApiFalls: [],    // 备用图源（数组）；主接口挂了按顺序再试，全挂了用「渐变 + 标题首字」占位
    cardThumb: true,      // 列表卡片左侧的封面小图（沿用 coverApi，false 关掉）
    // 每日一言：名人名言接口（返回 [{"mingrenmingyan":"句子——作者"}]）。
    // 一天只取一次并存在本机，接口不通/超时就退回本地 quotes 按日轮换；改成 '' 则只用本地 quotes。
    quoteApi: 'https://v.api.aa1.cn/api/api-wenan-mingrenmingyan/index.php?aa1=json',
    quoteApiTimeout: 5000,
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

  // 封面地址：同一个 coverApi 加上每篇文章自己的 key，避免所有卡片撞成同一张（同一 URL 会被浏览器缓存）
  var LOAD_TAG = Math.random().toString(36).slice(2, 8);
  function hashKey(s) {
    var h = 0;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return Math.abs(h).toString(36);
  }
  function coverUrl(seed) {
    return coverUrlFrom(CFG.coverApi, seed);
  }
  // 备用图源：CFG.coverApiFalls 是可选数组，主接口挂了按顺序再试
  function coverUrlFrom(src, seed) {
    if (!src) return '';
    var sep = src.indexOf('?') >= 0 ? '&' : '?';
    return src + sep + 'k=' + (seed ? hashKey(String(seed)) + '_' : '') + LOAD_TAG;
  }
  function coverSources() {
    var a = [];
    if (CFG.coverApi) a.push(CFG.coverApi);
    (CFG.coverApiFalls || []).forEach(function (u) { if (u) a.push(u); });
    // 上次所有图源都挂了：6 小时内不再发请求，直接用本地渐变，省掉每张图 8 秒的等待
    return coverBlocked() ? [] : a;
  }

  var COVER_BLOCK_KEY = 'ykms.coverBlock', COVER_BLOCK_MS = 6 * 3600 * 1000;
  function coverBlocked() {
    try { return Date.now() < (parseInt(localStorage.getItem(COVER_BLOCK_KEY) || '0', 10) || 0); } catch (e) { return false; }
  }
  function coverBlock() {
    try { localStorage.setItem(COVER_BLOCK_KEY, String(Date.now() + COVER_BLOCK_MS)); } catch (e) {}
  }
  function coverUnblock() {
    try { localStorage.removeItem(COVER_BLOCK_KEY); } catch (e) {}
  }
  // 图源可用时才写 src（不可用时连请求都不发，直接本地占位）
  function coverSrcAttr(file) {
    return coverSources().length ? ' src="' + coverUrl(file) + '"' : '';
  }

  /* 封面图统一兜底：加载慢就超时重试一次；彻底失败就把图片收掉，
     换一块「按文章算出来的渐变 + 首字」占位，避免出现灰白空白块。 */
  var COVER_TIMEOUT = 8000;

  function coverFallback(box, img) {
    box.classList.add('fail');
    var host = box.parentNode || box;
    var t = host.querySelector ? host.querySelector('.post-title, h1') : null;
    var ch = t ? String(t.textContent || '').trim().charAt(0) : '';
    if (ch) box.setAttribute('data-ch', ch);
    var seed = (img && img.getAttribute('data-file')) || ch || 'ykms';
    var hue = parseInt(hashKey(String(seed)), 36) % 360;
    box.style.background = 'linear-gradient(135deg, hsl(' + hue + ',54%,90%), hsl(' +
      ((hue + 26) % 360) + ',46%,79%))';
  }

  function armCovers(root) {
    if (!root || !root.querySelectorAll) return;
    var imgs = root.querySelectorAll('img.cover');
    Array.prototype.forEach.call(imgs, function (img) {
      var box = img.parentNode, done = false, timer = null;

      // 图源整体不可用（连续失败被记住）：不发请求，直接上渐变
      if (!coverSources().length) {
        if (img.getAttribute('src')) img.removeAttribute('src');
        coverFallback(box, img);
        return;
      }

      function stop() {
        done = true;
        clearTimeout(timer);
      }
      function retry() {
        if (done) return;
        clearTimeout(timer);
        var srcs = coverSources();
        var tried = parseInt(img.getAttribute('data-try') || '0', 10);
        if (tried >= srcs.length) {        // 所有图源都不行 → 用渐变 + 首字兜底
          stop();
          img.removeAttribute('src');
          coverBlock();                     // 记住这次失败，之后一段时间不再空等
          coverFallback(box, img);
          return;
        }
        img.setAttribute('data-try', String(tried + 1));
        img.src = coverUrlFrom(srcs[tried], img.getAttribute('data-file') || '') +
          '&r=' + Math.random().toString(36).slice(2, 6);
        timer = setTimeout(retry, COVER_TIMEOUT);
      }

      img.addEventListener('load', function () {
        if (img.naturalWidth > 0) { stop(); coverUnblock(); } else retry();
      });
      img.addEventListener('error', retry);

      if (!img.getAttribute('src')) {     // 静态页只在 JS 里挂图（图源不可用时就不发请求）
        img.setAttribute('data-try', '1');
        img.src = coverUrlFrom(coverSources()[0], img.getAttribute('data-file') || '');
      }
      if (img.complete && img.naturalWidth > 0) stop();
      else if (img.complete) retry();
      else timer = setTimeout(retry, COVER_TIMEOUT);
    });
  }

  var state = {
    source: '',
    files: [],
    posts: [],
    byFile: {},
    q: '',
    cat: '',
    page: 1,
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
    if (m[4]) out += ' ' + ('0' + m[4]).slice(-2) + ':' + ('0' + m[5]).slice(-2);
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

  var RE_BLOCK = /^(#{1,6}\s|```|>\s?|[-*+]\s|\d+[.)]\s|\|)/;

  // 表格单元格拆分：去掉首尾竖线，按未转义的 | 切开
  function splitRow(line) {
    var s = String(line).trim().replace(/^\|/, '').replace(/\|$/, '');
    var cells = [], cur = '';
    for (var k = 0; k < s.length; k++) {
      var ch = s[k];
      if (ch === '\\' && s[k + 1] === '|') { cur += '|'; k++; continue; }
      if (ch === '|') { cells.push(cur.trim()); cur = ''; continue; }
      cur += ch;
    }
    cells.push(cur.trim());
    return cells;
  }

  // 第二行是 |---|:--:| 这类分隔行才算表格
  function isTableSep(line) {
    return /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(line) && line.indexOf('-') >= 0;
  }

  function tableHtml(head, rows, aligns) {
    function cell(tag, txt, idx) {
      var al = aligns[idx] || '';
      return '<' + tag + (al ? ' style="text-align:' + al + '"' : '') + '>' + inline(txt) + '</' + tag + '>';
    }
    var html = ['<div class="tbl"><table><thead><tr>'];
    head.forEach(function (c, idx) { html.push(cell('th', c, idx)); });
    html.push('</tr></thead><tbody>');
    rows.forEach(function (r) {
      html.push('<tr>');
      for (var c = 0; c < head.length; c++) html.push(cell('td', r[c] == null ? '' : r[c], c));
      html.push('</tr>');
    });
    html.push('</tbody></table></div>');
    return html.join('');
  }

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

      // 表格：当前行有 | 且下一行是分隔行
      if (line.indexOf('|') >= 0 && i + 1 < lines.length && isTableSep(lines[i + 1])) {
        closeList();
        var head = splitRow(line);
        var aligns = splitRow(lines[i + 1]).map(function (c) {
          var l = c.charAt(0) === ':', r = c.charAt(c.length - 1) === ':';
          return l && r ? 'center' : (r ? 'right' : (l ? 'left' : ''));
        });
        i += 2;
        var rows = [];
        while (i < lines.length && lines[i].indexOf('|') >= 0 && !/^\s*$/.test(lines[i])) {
          rows.push(splitRow(lines[i]));
          i++;
        }
        out.push(tableHtml(head, rows, aligns));
        continue;
      }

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

  // 站点根：在 /p/<名字>/ 这种静态文章页里，相对路径会指到 /p/<名字>/posts/…，得回到根上取数据
  function siteRoot() {
    var p = location.pathname;
    var i = p.indexOf('/p/');
    return i >= 0 ? p.slice(0, i + 1) : p.replace(/[^/]*$/, '');
  }

  // 文章原文与清单同源（都在 Pages 上），相对根路径最快也最稳
  function rawUrl(file) {
    return siteRoot() + CFG.dir + '/' + encodeURI(file);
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
    return fetchText(bust(siteRoot() + CFG.dir + '/index.json')).then(function (txt) {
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
  /* ---------------- 收藏（存在本机 localStorage，不依赖后端） ---------------- */
  var FAV_KEY = 'ykms.favs';
  var FAV_TAB = '收藏';
  var FAVS = (function () {
    try {
      var a = JSON.parse(localStorage.getItem(FAV_KEY) || '[]');
      return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string'; }) : [];
    } catch (e) { return []; }
  })();

  function favHas(file) { return FAVS.indexOf(file) >= 0; }

  function favToggle(file) {
    var i = FAVS.indexOf(file);
    if (i >= 0) FAVS.splice(i, 1); else FAVS.unshift(file);
    try { localStorage.setItem(FAV_KEY, JSON.stringify(FAVS)); } catch (e) {}
    return i < 0;   // true = 现在已收藏
  }

  function paintFavBtn(btn, on) {
    if (!btn) return;
    btn.classList.toggle('on', on);
    btn.innerHTML = on ? '★ 已收藏' : '☆ 收藏';
    btn.title = on ? '取消收藏' : '收藏';
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }

  function renderTabs() {
    var html = CFG.tabs.map(function (t) {
      var active = (t.key === 'about')
        ? state.view === 'about'
        : (state.view === 'list' && state.cat === t.key);
      var href = t.key === 'about' ? '#/about' : (t.key ? '#/c/' + encodeURIComponent(t.key) : '#/');
      var label = esc(t.label);
      if (t.key === FAV_TAB && FAVS.length) label += '<em class="tab-num">' + FAVS.length + '</em>';
      return '<a class="tab' + (active ? ' active' : '') + '" href="' + href + '">' + label + '</a>';
    }).join('');
    $('#tabs').innerHTML = html;
  }

  // 相对时间：今天 / 昨天 / N 天前（只对近 30 天给，太久远的直接看日期）
  function relTag(d) {
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(d || '').trim());
    if (!m) return '';
    var then = new Date(+m[1], +m[2] - 1, +m[3]);
    if (isNaN(then.getTime())) return '';
    var now = new Date();
    var zero = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var days = Math.round((zero - then) / 86400000);
    if (days === 0) return '今天';
    if (days === 1) return '昨天';
    if (days > 1 && days < 30) return days + ' 天前';
    return '';
  }

  function metaLine(p, q) {
    var full = fmtDate(p.date) || '未标注';
    var rel = relTag(p.date);
    var parts = [
      '分类：' + esc(p.category),
      '发布时间：' + esc(full),
      '阅读 ' + p.minutes + ' 分钟'
    ];
    return parts.map(function (t, idx) {
      var s = highlight(t, q);
      if (idx === 1 && rel) s += '<em class="rel">' + rel + '</em>';
      return '<span>' + s + '</span>';
    }).join('<span class="sep">·</span>');
  }

  function cardHtml(p, q) {
    var thumb = (CFG.cardThumb && CFG.coverApi)
      ? '<span class="card-thumb"><img class="cover" data-file="' + esc(p.file) + '"' + coverSrcAttr(p.file) +
        ' alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"></span>'
      : '';
    return '<li class="card-line">' +
      '<a class="post-card' + (thumb ? ' has-thumb' : '') + '" href="#/' + encodeURIComponent(p.file) + '">' +
      thumb +
      '<span class="card-main">' +
      '<h2 class="post-title">' + highlight(esc(p.title), q) + '</h2>' +
      '<div class="post-meta">' + metaLine(p, q) + '</div>' +
      '<p class="post-sum">' + highlight(esc(p.summary), q) + '</p>' +
      '</span>' +
      '</a>' +
      '<button class="fav-btn' + (favHas(p.file) ? ' on' : '') + '" type="button" data-fav="' + esc(p.file) + '"' +
      ' title="' + (favHas(p.file) ? '取消收藏' : '收藏') + '"' +
      ' aria-pressed="' + (favHas(p.file) ? 'true' : 'false') + '"' +
      ' aria-label="' + (favHas(p.file) ? '取消收藏' : '收藏') + '">' +
      (favHas(p.file) ? '★' : '☆') + '</button>' +
      '</li>';
  }

  // 每页文章数：默认取配置里的 listPageSize，可用 ?per=3 临时覆盖（方便本地验证分页）
  var PAGE_SIZE = (function () {
    var m = /[?&]per=(\d+)/.exec(location.search);
    var n = m ? Number(m[1]) : Number(CFG.listPageSize || 5);
    if (!n || n < 1) n = 5;
    return Math.min(50, n);
  })();

  function pageTotal(n) { return Math.max(1, Math.ceil(n / PAGE_SIZE)); }

  function goPage(p, total) {
    var np = Math.min(Math.max(1, p), Math.max(1, Number(total) || 1));
    if (np === state.page) return;
    state.page = np;
    renderList();
    window.scrollTo(0, 0);
  }

  function renderPager(n) {
    var box = $('#pager');
    if (!box) return;
    var total = pageTotal(n), cur = Math.min(state.page, total);
    var all = '' +
      '<button class="pg" type="button" data-pg="first"' + (cur <= 1 ? ' disabled' : '') + '>首页</button>' +
      '<button class="pg" type="button" data-pg="prev"' + (cur <= 1 ? ' disabled' : '') + '>上一页</button>' +
      '<span class="pg-info">总 ' + cur + '/' + total + ' 页</span>' +
      '<button class="pg" type="button" data-pg="next"' + (cur >= total ? ' disabled' : '') + '>下一页</button>' +
      '<button class="pg" type="button" data-pg="last"' + (cur >= total ? ' disabled' : '') + '>尾页</button>';
    box.innerHTML = all;
    box.hidden = n === 0;
    box.dataset.total = total;
  }

  function renderList() {
    var q = state.q.trim();
    var favMode = state.cat === FAV_TAB;
    var list = state.posts.filter(function (p) {
      if (favMode) return favHas(p.file);          // 收藏页：只看自己收藏过的
      return !state.cat || p.category === state.cat;
    });
    if (favMode) {
      list = list.slice().sort(function (a, b) {
        return FAVS.indexOf(a.file) - FAVS.indexOf(b.file);   // 最近收藏的排前面
      });
    }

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

    var total = pageTotal(list.length);
    if (state.page > total) state.page = total;
    if (state.page < 1) state.page = 1;
    var from = (state.page - 1) * PAGE_SIZE;
    var pageItems = list.slice(from, from + PAGE_SIZE);

    $('#posts').innerHTML = pageItems.map(function (p) { return cardHtml(p, q); }).join('');
    armCovers($('#posts'));
    $('#empty').hidden = list.length > 0;
    if (!list.length) {
      $('#empty').textContent = q ? '没有匹配「' + q + '」的文章'
        : (favMode ? '还没有收藏的文章 —— 点卡片右上角的 ☆ 就能收藏，再点 ★ 取消'
          : (state.cat ? '「' + state.cat + '」里还没有文章' : '这里还没有文章'));
    }

    var head = q
      ? '找到 ' + list.length + ' 篇'
      : (favMode ? '收藏 · ' + list.length + ' 篇'
        : (state.cat ? state.cat + ' · ' + list.length + ' 篇' : '共 ' + list.length + ' 篇'));
    if (list.length > PAGE_SIZE) {
      head += '（第 ' + state.page + '/' + total + ' 页，本页 ' + pageItems.length + ' 篇）';
    }
    $('#listMeta').textContent = head;
    renderPager(list.length);
  }

  /* ---------------- 文章目录（h2/h3 自动生成 + 滚动高亮） ---------------- */
  var tocOnScroll = null;

  function tocSlug(text, used) {
    var base = String(text).trim().toLowerCase()
      .replace(/[^\w\u4e00-\u9fa5\- ]+/g, '').replace(/\s+/g, '-').slice(0, 40) || 'sec';
    var id = base, n = 2;
    while (used[id] || document.getElementById(id)) { id = base + '-' + n++; }
    used[id] = 1;
    return id;
  }

  function buildToc() {
    var nav = $('#toc');
    var body = $('.post-body');
    if (!body) return;
    if (!nav) {
      // 老模板的静态页里没有目录容器：现搭一个左右布局，再填目录
      var art = $('#postView');
      if (!art) return;
      var wrap = document.createElement('div');
      var main = document.createElement('div');
      var aside = document.createElement('aside');
      nav = document.createElement('nav');
      wrap.className = 'post-wrap';
      main.className = 'post-main';
      aside.className = 'post-aside';
      aside.id = 'postAside';
      nav.className = 'toc';
      nav.id = 'toc';
      aside.appendChild(nav);
      while (art.firstChild) main.appendChild(art.firstChild);
      wrap.appendChild(main);
      wrap.appendChild(aside);
      art.appendChild(wrap);
      body = $('.post-body');
      if (!body) return;
    }
    var hs = [].slice.call(body.querySelectorAll('h2, h3'));
    var used = {}, items = [];
    hs.forEach(function (h) {
      if (!h.id) h.id = tocSlug(h.textContent, used);
      items.push({ id: h.id, el: h, lv: h.tagName === 'H3' ? 3 : 2, text: h.textContent.trim() });
    });
    aside = aside || $('#postAside');
    if (!items.length) { if (aside) aside.hidden = true; return; }
    if (aside) aside.hidden = false;
    if (!nav.children.length) {
      nav.innerHTML = '<button class="toc-toggle" type="button" aria-expanded="false">' +
        '<span class="toc-toggle-t">本文目录</span><span class="toc-caret">▾</span></button>' +
        '<p class="toc-title">本文目录</p><ul>' + items.map(function (it) {
        return '<li' + (it.lv === 3 ? ' class="lv3"' : '') + '><a href="#' + it.id + '">' +
          esc(it.text) + '</a></li>';
      }).join('') + '</ul>';
    }
    var tg = nav.querySelector('.toc-toggle');
    if (tg && aside && !tg.__bound) {
      tg.__bound = 1;
      tg.addEventListener('click', function () {
        var open = aside.classList.toggle('open');
        tg.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }

    var links = {};
    [].slice.call(nav.querySelectorAll('a')).forEach(function (a) {
      var id = (a.getAttribute('href') || '').replace(/^#/, '');
      links[id] = a;
      a.addEventListener('click', function (e) {
        var t = document.getElementById(id);
        if (!t) return;
        e.preventDefault();
        window.scrollTo(0, t.getBoundingClientRect().top + window.pageYOffset - 78);
        // 不写地址栏：hash 路由下写进去的锚点刷新后会变成「页面不存在」
        setTimeout(paint, 80);
      });
    });

    var raf = 0, cur = '';
    function paint() {
      raf = 0;
      var active = items[0];
      for (var i = 0; i < items.length; i++) {
        if (items[i].el.getBoundingClientRect().top <= 120) active = items[i]; else break;
      }
      if (active.id !== cur) {
        cur = active.id;
        for (var k in links) links[k].className = (k === cur ? 'active' : '');
      }
    }
    if (tocOnScroll) window.removeEventListener('scroll', tocOnScroll);
    tocOnScroll = function () {
      if (document.getElementById('postView').hidden) return;
      clearTimeout(raf);
      raf = setTimeout(paint, 60);   // 用定时器而不是 rAF：后台标签页里 rAF 不跑
    };
    window.addEventListener('scroll', tocOnScroll, { passive: true });
    paint();
  }

  var listMem = null;   // 离开列表时记住 { cat, page, y }，返回列表时还原

  function paintProgress() {
    var box = $('#progress');
    var top = $('#toTop');
    if (top) top.hidden = window.pageYOffset < 400;   // 滚过一屏才给「回到顶部」
    if (!box) return;
    if (state.view !== 'post') { box.hidden = true; box.style.width = '0'; return; }
    box.hidden = false;
    var h = document.documentElement.scrollHeight - window.innerHeight;
    var r = h > 0 ? window.pageYOffset / h : 0;
    r = Math.min(1, Math.max(0, r));
    box.style.width = (r * 100).toFixed(2) + '%';
  }

  function openPost(file) {
    var p = state.byFile[file];
    if (!p) { showNotFound(file); return; }

    document.title = p.title + " - " + CFG.siteTitle;
    // 记住列表的位置，返回列表时回到原来那一页、原来那个滚动高度（要在算返回地址之前）
    if ($('#listView') && !$('#listView').hidden) {
      listMem = { cat: state.cat, page: state.page, y: window.pageYOffset || 0, q: state.q.trim() };
    }
    var catName = p.category || '文章';
    try { localStorage.setItem('ykms.last', p.file); } catch (e) {}
    // 从某个分类点进来的，返回就回那个分类；直接从首页进来的，回首页
    var backHref = (listMem && listMem.cat) ? '#/c/' + encodeURIComponent(listMem.cat) : '#/';
    var headMeta =
      '<div class="post-meta-row">' +
      '<span class="pm-date">' + esc(fmtDate(p.date) || '未标注时间') + '</span>' +
      '<span class="pm-sep">·</span>' +
      '<span class="pm-time">阅读 ' + p.minutes + ' 分钟</span>' +
      '<span class="pm-sep">·</span>' +
      '<a class="pm-home" href="' + backHref + '">返回列表</a>' +
      '<button class="fav-btn post-fav' + (favHas(p.file) ? ' on' : '') + '" type="button"' +
      ' data-fav="' + esc(p.file) + '" aria-pressed="' + (favHas(p.file) ? 'true' : 'false') + '">' +
      (favHas(p.file) ? '★ 已收藏' : '☆ 收藏') + '</button>' +
      '</div>';

    var idx = -1, i;
    for (i = 0; i < state.posts.length; i++) {
      if (state.posts[i].file === p.file) { idx = i; break; }
    }
    var prevP = idx > 0 ? state.posts[idx - 1] : null;
    var nextP = (idx >= 0 && idx < state.posts.length - 1) ? state.posts[idx + 1] : null;
    var navCell = function (it, cls, label) {
      if (!it) return '<span class="pn ' + cls + ' pn-empty"></span>';
      return '<a class="pn ' + cls + '" href="#/' + encodeURIComponent(it.file) + '">' +
        '<span class="pn-dir">' + label + '</span>' +
        '<span class="pn-t">' + esc(it.title) + '</span></a>';
    };
    var postnav = (prevP || nextP)
      ? '<nav class="postnav">' + navCell(prevP, 'prev', '← 上一篇') + navCell(nextP, 'next', '下一篇 →') + '</nav>'
      : '';

    $('#postView').innerHTML =
      '<div class="post-wrap">' +
      '<div class="post-main">' +
      '<figure class="post-cover"><img class="cover" data-file="' + esc(p.file) + '"' + coverSrcAttr(p.file) +
      ' alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"></figure>' +
      '<div class="post-head">' +
      '<p class="post-kicker"><a class="post-cat" href="#/c/' + encodeURIComponent(catName) + '">' +
      esc(catName) + '</a></p>' +
      '<h1>' + esc(p.title) + '</h1>' +
      headMeta +
      '</div>' +
      '<div class="post-body">' + p.htm + '</div>' +
      postnav +
      '<a class="btn-back" href="' + backHref + '">返回文章列表</a>' +
      '</div>' +
      '<aside class="post-aside" id="postAside"><nav class="toc" id="toc"></nav></aside>' +
      '</div>';

    $('#listView').hidden = true;
    $('#postView').hidden = false;
    armCovers($('#postView'));
    window.scrollTo(0, 0);
    buildToc();
    paintProgress();
  }

  function showNotFound(what) {
    document.title = '页面不存在 - ' + CFG.siteTitle;
    $('#postView').innerHTML =
      '<div class="about-box notfound">' +
      '<h1>页面不存在</h1>' +
      '<p>没有找到「' + esc(what || '这个地址') + '」。可能是链接写错，或者文章改过名字。</p>' +
      '<p>可以去 <a href="#/">首页</a> 看看，或者用右上角的搜索框找一下。</p>' +
      '</div>';
    $('#listView').hidden = true;
    $('#postView').hidden = false;
    window.scrollTo(0, 0);
    paintProgress();
  }

  function showAbout() {
    document.title = '关于 - ' + CFG.siteTitle;
    $('#postView').innerHTML = '<div class="about-box"><h1>关于</h1>' + renderMd(CFG.about) + '</div>';
    $('#listView').hidden = true;
    $('#postView').hidden = false;
    window.scrollTo(0, 0);
    paintProgress();
  }

  function showList() {
    document.title = CFG.siteTitle;
    $('#postView').hidden = true;
    $('#postView').innerHTML = '';
    $('#listView').hidden = false;
    var restore = listMem && listMem.cat === state.cat && !state.q.trim();
    state.page = restore ? (listMem.page || 1) : 1;
    renderList();
    if (restore && listMem.y) {
      var y = listMem.y;
      setTimeout(function () { window.scrollTo(0, y); }, 0);
    }
    paintProgress();
  }

  var staticPost = false;   // p/<名字>/index.html 的真路径静态页

  function route() {
    var h = decodeURIComponent(location.hash.replace(/^#/, ''));
    // 老链接里遗留的纯锚点（#2-token-xxx）：不该当成路径去 404
    var bareAnchor = h && h.charAt(0) !== '/';
    if (bareAnchor) {
      var el = document.getElementById(h);
      if (el) {                            // 有这个锚点：滚过去（静态页正文已在，SPA 列表页也通用）
        window.scrollTo(0, el.getBoundingClientRect().top + window.pageYOffset - 78);
        return;
      }
      if (window.__POST__) return;         // 静态页：锚点对不上就忽略，别把正文换成 404
      if (!window.__POST__) {
        var last = '';
        try { last = localStorage.getItem('ykms.last') || ''; } catch (e) {}
        if (last && state.byFile[last]) {   // SPA：先回到上次读的那篇，再定位
          state.view = 'post';
          openPost(last);
          renderTabs();
          if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.pageYOffset - 78);
          return;
        }
        state.view = 'list'; state.cat = '';
        showList();
        renderTabs();
        return;
      }
    }
    // 静态文章页已经预渲染了正文：首屏不要被列表覆盖；点「首页」之后再照常走路由
    if (window.__POST__ && !staticPost && (!h || h === '/')) {
      staticPost = true;
      state.view = 'post';
      renderTabs();
      buildToc();
      return;
    }
    staticPost = true;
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
      // 认不出的地址：给个 404 视图，而不是静默跳回列表
      state.view = '404';
      showNotFound(h);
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

  /* ---------------- 分类（posts/categories.json，管理面板可增删改） ---------------- */
  function applyCategories(cats) {
    var keys = (cats || []).filter(function (c) { return c && c !== '首页'; });
    if (!keys.length) return;   // 文件里没分类就沿用 CFG.tabs
    CFG.tabs = [{ key: '', label: '首页' }]
      .concat(keys.map(function (c) { return { key: c, label: c }; }))
      .concat([{ key: 'about', label: '关于' }]);
    renderTabs();
  }

  function fetchCategories() {
    return fetchText(bust(siteRoot() + CFG.dir + '/categories.json')).then(function (txt) {
      var data = JSON.parse(txt);
      applyCategories(Array.isArray(data) ? data : (data.categories || []));
    }).catch(function () { /* 没有这个文件不影响阅读 */ });
  }

  /* ---------------- 正文本地缓存：回访先把上次的内容画出来，再后台校验 ------------- */
  var CACHE_KEY = 'ykms.posts.v1', CACHE_MAX = 30, CACHE_BYTES = 2500000;
  function cacheSave(files, posts) {
    try {
      var slim = posts.slice(0, CACHE_MAX).map(function (p) { return { f: p.file, r: p.raw }; });
      var js = JSON.stringify({ t: Date.now(), files: files, posts: slim });
      if (js.length > CACHE_BYTES) return;
      localStorage.setItem(CACHE_KEY, js);
    } catch (e) { /* 隐私模式 / 配额满：不影响正常阅读 */ }
  }
  function cacheLoad() {
    try {
      var o = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (!o || !Array.isArray(o.files) || !Array.isArray(o.posts) || !o.posts.length) return null;
      var posts = o.posts
        .filter(function (x) { return x && x.f && typeof x.r === 'string'; })
        .map(function (x) { return parsePost(x.f, x.r); });
      if (!posts.length) return null;
      posts.sort(function (a, b) {
        return String(b.date).localeCompare(String(a.date)) || b.file.localeCompare(a.file);
      });
      return { files: o.files, posts: posts };
    } catch (e) { return null; }
  }

  function load() {
    if (state.loading) return;
    state.loading = true;
    $('#loadErr').hidden = true;

    var isDemo = /(?:^|[?&])demo=1/.test(location.search);
    if (isDemo) return loadDemo();

    var cached = cacheLoad();     // 有缓存：先出内容（首屏几乎瞬时），再去校验有没有更新
    if (cached) {
      state.source = 'cache';
      state.stamp = JSON.stringify(cached.files);
      state.posts = cached.posts;
      state.files = cached.files;
      state.byFile = {};
      cached.posts.forEach(function (p) { state.byFile[p.file] = p; });
      state.loading = false;
      setSync('busy');
      route();
      state.loading = true;
    }

    var ready = fetchCategories().then(function () {
      return fetchManifestFiles().then(function (files) {
        state.source = 'manifest';
        return files;
      }).catch(function () {
        return fetchApiFiles().then(function (files) {
          state.source = 'api';
          return files;
        });
      });
    });

    ready.then(function (files) {
      var stamp = JSON.stringify(files);
      return fetchAll(files).then(function (posts) {
        cacheSave(files, posts);
        var changed = stamp !== state.stamp;
        state.stamp = stamp;
        state.posts = posts;
        state.files = files;
        state.byFile = {};
        posts.forEach(function (p) { state.byFile[p.file] = p; });
        state.source = state.source === 'cache' ? 'cache' : state.source;
        state.loading = false;
        setSync('ok');
        if (changed) route();      // 内容真的变了才重画，避免回访时闪一下、丢掉滚动位置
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
      if (!state.posts.length) {      // 有本地缓存就先照常读，不弹出「读不到文章列表」
        $('#loadErr').hidden = false;
        $('#loadErr').innerHTML =
          '读不到文章列表。<br>请确认仓库里有 <code>' + esc(CFG.dir) + '/index.json</code>' +
          '，并确认 Pages 已部署到该仓库。';
      }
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

  /* ===== 每日一言：同一天固定一句，一轮走完才重复 ===== */
  function seededShuffle(list, seed) {
    var a = list.slice();
    var s = (seed >>> 0) || 1;
    function rnd() {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    }
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function slotOf(dayNum, list) {
    var n = list.length;
    var order = seededShuffle(list, Math.floor(dayNum / n) + 1);
    var i = ((dayNum % n) + n) % n;
    return { order: order, i: i, val: order[i] };
  }

  function quoteOfDay() {
    var list = (CFG.quotes && CFG.quotes.length) ? CFG.quotes : [CFG.tagline];
    if (list.length < 2) return list[0];
    // 以「本地日期的零点」为一天，避免用 UTC 导致换句时间错位
    var d = new Date();
    var dayNum = Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000);
    var today = slotOf(dayNum, list);
    var yest = slotOf(dayNum - 1, list);
    // 跨轮交界处偶尔会撞上昨天那句，往后挪一位
    if (today.val === yest.val) return today.order[(today.i + 1) % list.length];
    return today.val;
  }

  function paintTagline(raw) {
    var cut = raw.lastIndexOf(' —— ');
    var sep = 4;
    if (cut < 0) { cut = raw.lastIndexOf('——'); sep = 2; }
    var text = cut > 0 ? raw.slice(0, cut) : raw;
    var who = cut > 0 ? raw.slice(cut + sep) : '';
    var el = $('#tagline');
    if (!el) return;
    var qt = esc(text.trim());
    // data-q 供 CSS 伪元素取同一句话做倒影
    el.innerHTML = '<span class="q" data-q="' + qt + '">' + qt + '</span>' +
      (who ? '<span class="who">— ' + esc(who.trim()) + '</span>' : '');
    el.title = '每日一言';
  }

  // ---- 每日一言：优先取远端名人名言接口，一天只认一句（LocalStorage 记当天）----
  function dayKey(offset) {
    var d = new Date();
    var t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + (offset || 0));
    return 'ykms.quote.' + t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate();
  }
  function cacheGet(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function cacheSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  function extractQuote(j) {
    var v = '';
    if (Array.isArray(j)) v = j[0] || '';
    else if (j && typeof j === 'object') v = j.mingrenmingyan || j.content || j.text || j.data || '';
    if (v && typeof v === 'object') v = v.mingrenmingyan || v.content || v.text || '';
    if (typeof v !== 'string') return '';
    v = v.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
    return v.length >= 4 ? v : '';
  }

  function renderQuote() {
    var cached = cacheGet(dayKey(0));
    if (cached) { paintTagline(cached); return; }
    paintTagline(quoteOfDay());            // 先本地秒出，接口回来再替换
    if (!CFG.quoteApi || !window.fetch) return;

    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, CFG.quoteApiTimeout || 5000);
    var opt = { cache: 'no-store' };
    if (ctl) opt.signal = ctl.signal;
    fetch(CFG.quoteApi, opt)
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var s = extractQuote(j);
        if (!s) return;
        if (s === cacheGet(dayKey(-1))) return;      // 跟昨天撞了就不换
        cacheSet(dayKey(0), s);
        paintTagline(s);
      })
      .catch(function () {})                        // 接口挂了就保留本地那句
      .then(function () { clearTimeout(timer); });
  }

  // ——— 主题：浅色 / 深色（记在 localStorage，下次打开还是上次那个） ———
  var THEME_KEY = 'ykms.theme';

  function isDark() { return document.documentElement.getAttribute('data-theme') === 'dark'; }

  function paintThemeBtn() {
    var b = $('#themeBtn');
    if (!b) return;
    var d = isDark();
    b.textContent = d ? '☀' : '☾';
    b.title = d ? '切换到浅色' : '切换到深色';
    b.setAttribute('aria-label', b.title);
    b.setAttribute('aria-pressed', d ? 'true' : 'false');
  }

  function setTheme(t) {
    if (t === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');
    try { localStorage.setItem(THEME_KEY, t); } catch (e) {}
    paintThemeBtn();
  }

  function bind() {
    $('#brand').textContent = CFG.siteTitle;
    // 静态文章页的 <title> 已经由生成器写好（带文章标题），别被覆盖成站名
    if (!window.__POST__) document.title = CFG.siteTitle;
    armCovers(document);          // 静态页的封面也走同一套超时/重试兜底
    paintThemeBtn();
    var tBtn = $('#themeBtn');
    if (tBtn && !tBtn.__bound) {
      tBtn.__bound = 1;
      tBtn.addEventListener('click', function () { setTheme(isDark() ? 'light' : 'dark'); });
    }
    $('#tagline').textContent = '';
    renderQuote();
    $('#copyright').textContent = CFG.copyright ||
      ('© 2025' + (new Date().getFullYear() > 2025 ? '–' + new Date().getFullYear() : '') + " Yk'm 保留所有权利");
    var icpEl = $('#icp');
    if (icpEl) { icpEl.textContent = CFG.icp || ''; icpEl.hidden = !CFG.icp; }
    var fl = $('#footLinks');
    if (fl) {
      var links = CFG.footerLinks || [];
      fl.innerHTML = links.map(function (l) {
        return '<a href="' + safeUrl(l.url) + '"' + (/^https?:/i.test(l.url) ? ' target="_blank" rel="noopener"' : '') + '>' +
          esc(l.label) + '</a>';
      }).join('');
      fl.hidden = !links.length;
    }

    var qTimer = 0;
    $('#q').addEventListener('input', function (e) {
      state.q = e.target.value;
      state.page = 1;
      if (state.view !== 'list') location.hash = '#/';
      clearTimeout(qTimer);
      qTimer = setTimeout(function () { renderList(); }, 90);   // 轻微防抖：连打不出重绘风暴
    });

    var pager = $('#pager');
    if (pager) {
      pager.addEventListener('click', function (e) {
        var btn = e.target.closest('.pg');
        if (!btn || btn.disabled) return;
        var total = Number(pager.dataset.total || 1);
        var to = state.page;
        if (btn.dataset.pg === 'first') to = 1;
        else if (btn.dataset.pg === 'prev') to = state.page - 1;
        else if (btn.dataset.pg === 'next') to = state.page + 1;
        else if (btn.dataset.pg === 'last') to = total;
        goPage(to, total);
      });
    }

    document.addEventListener('keydown', function (e) {
      if (e.key === '/' && document.activeElement !== $('#q')) {
        e.preventDefault();
        $('#q').focus();
      }
      if (e.key === 'Escape' && document.activeElement === $('#q')) {
        $('#q').value = ''; state.q = ''; state.page = 1; renderList(); $('#q').blur();
      }
      // 搜索结果里直接回车打开第一篇（先补一次渲染，避免防抖还没跑）
      if (e.key === 'Enter' && document.activeElement === $('#q') && state.view === 'list') {
        clearTimeout(qTimer);
        renderList();
        var first = $('#posts .post-card');
        if (first) { e.preventDefault(); first.click(); }
      }
      // 阅读页里 ← / → 翻上一篇下一篇
      if (state.view === 'post' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
        var a = document.querySelector('.postnav .pn.' + (e.key === 'ArrowLeft' ? 'prev' : 'next'));
        if (a && a.getAttribute('href')) { e.preventDefault(); location.href = a.getAttribute('href'); }
      }
    });

    window.addEventListener('scroll', paintProgress, { passive: true });

    var toTop = $('#toTop');
    if (toTop) toTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // 收藏 / 取消收藏：列表卡片上的小星和文章页的按钮共用一套逻辑
    document.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.fav-btn') : null;
      if (!btn) return;
      e.preventDefault();
      var file = btn.getAttribute('data-fav');
      var on = favToggle(file);
      if (btn.classList.contains('post-fav')) {
        paintFavBtn(btn, on);
      } else {
        btn.classList.toggle('on', on);
        btn.innerHTML = on ? '★' : '☆';
        btn.title = on ? '取消收藏' : '收藏';
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      }
      renderTabs();
      if (state.view === 'list' && state.cat === FAV_TAB) renderList();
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
