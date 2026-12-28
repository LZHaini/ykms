/* Yk'm 博客本地管理界面 —— 前端逻辑 */
const $ = (id) => document.getElementById(id);
const els = {
  repo: $('repo'), pages: $('pages'), site: $('openSite'), tree: $('tree'),
  fCat: $('fCat'), fTitle: $('fTitle'), fDate: $('fDate'), fPath: $('fPath'),
  md: $('md'), preview: $('preview'), dirty: $('dirty'),
  btnNew: $('btnNew'), btnSave: $('btnSave'), btnDelete: $('btnDelete'),
  btnPreview: $('btnPreview'), btnSync: $('btnSync'),
  changes: $('changes'), msg: $('msg'), log: $('log'), errHint: $('errHint'),
  mask: $('mask'), nTitle: $('nTitle'), nCat: $('nCat'), nDate: $('nDate'),
  nOk: $('nOk'), nCancel: $('nCancel'), toast: $('toast'),
  catChips: $('catChips'), catNum: $('catNum'), btnCatAdd: $('btnCatAdd'),
};

const ST = {
  cats: ['首页', '学习资料', '收藏'],
  tree: { posts: [], assets: [], others: [] },
  pages: {},
  cur: null,          // { path, mode:'md'|'raw', meta:[[k,v]], body, raw }
  previewing: false,
  syncing: false,
};

/* ---------- 基础 ---------- */
let toastTimer = null;
function toast(text, isErr) {
  const t = els.toast;
  t.textContent = text;
  t.className = 'toast show' + (isErr ? ' err' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = 'toast'; }, 2600);
}

async function api(path, opts) {
  let res;
  try {
    res = await fetch(path, opts);
  } catch (e) {
    // 面板服务被关掉/重启时 fetch 会直接抛，不能让按钮卡在「同步中…」
    return { ok: false, offline: true, error: '连不上本地管理服务（面板可能已关闭或重启）：' + String((e && e.message) || e) };
  }
  let data = {};
  try { data = await res.json(); } catch (e) { data = { ok: false, error: '响应解析失败（服务可能不是管理面板，检查 8787 端口是否被别的程序占用）' }; }
  if (!res.ok && data.ok !== false) data = { ok: false, error: 'HTTP ' + res.status };
  return data;
}
const postJSON = (path, body) => api(path, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {})
});

function fmtSize(n) {
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
  return (n / 1048576).toFixed(2) + ' MB';
}

/* ---------- front-matter ---------- */
function parsePost(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!m) return { meta: [], body: text };
  const meta = [];
  m[1].split(/\r?\n/).forEach((line) => {
    const mm = /^([A-Za-z_]+)\s*[:：]\s*(.*)$/.exec(line);
    if (mm) meta.push([mm[1], mm[2].trim()]);
  });
  return { meta, body: text.slice(m[0].length) };
}
const metaGet = (meta, k, d) => {
  const hit = meta.find((p) => p[0].toLowerCase() === k);
  return hit ? hit[1] : (d || '');
};
function metaSet(meta, k, v) {
  const hit = meta.find((p) => p[0].toLowerCase() === k);
  if (hit) hit[1] = v;
  else meta.push([k, v]);
  return meta;
}
function buildPost(meta, body) {
  const lines = meta.filter((p) => p[0] && p[1] !== '').map((p) => p[0] + ': ' + p[1]);
  return '---\n' + lines.join('\n') + '\n---\n\n' + body.replace(/^\n+/, '');
}

/* ---------- 极简 Markdown 预览 ---------- */
function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function renderMarkdown(md) {
  const codeBlocks = [];
  let text = md.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
    codeBlocks.push('<pre><code>' + escapeHtml(code.replace(/\n$/, '')) + '</code></pre>');
    return '\u0000CODE' + (codeBlocks.length - 1) + '\u0000';
  });
  const inline = (s) => {
    s = escapeHtml(s);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>');
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1">');
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    return s;
  };
  const out = [];
  const lines = text.split(/\r?\n/);
  let inList = null, para = [];
  const flushPara = () => { if (para.length) { out.push('<p>' + inline(para.join(' ')) + '</p>'); para = []; } };
  const closeList = () => { if (inList) { out.push('</' + inList + '>'); inList = null; } };
  lines.forEach((raw) => {
    const line = raw.replace(/\s+$/, '');
    if (/^\u0000CODE\d+\u0000$/.test(line.trim())) { flushPara(); closeList(); out.push(line.trim()); return; }
    if (!line.trim()) { flushPara(); closeList(); return; }
    let m;
    if ((m = /^(#{1,4})\s+(.*)$/.exec(line))) {
      flushPara(); closeList();
      const lv = Math.min(m[1].length + (m[1].length === 1 ? 0 : 0), 4);
      out.push('<h' + lv + '>' + inline(m[2]) + '</h' + lv + '>');
      return;
    }
    if (/^(-{3,}|\*{3,})$/.test(line.trim())) { flushPara(); closeList(); out.push('<hr>'); return; }
    if (/^>\s?/.test(line)) {
      flushPara(); closeList();
      out.push('<blockquote>' + inline(line.replace(/^>\s?/, '')) + '</blockquote>');
      return;
    }
    if ((m = /^\s*([-*+])\s+(.*)$/.exec(line))) {
      flushPara();
      if (inList !== 'ul') { closeList(); out.push('<ul>'); inList = 'ul'; }
      out.push('<li>' + inline(m[2]) + '</li>');
      return;
    }
    if ((m = /^\s*(\d+)\.\s+(.*)$/.exec(line))) {
      flushPara();
      if (inList !== 'ol') { closeList(); out.push('<ol>'); inList = 'ol'; }
      out.push('<li>' + inline(m[2]) + '</li>');
      return;
    }
    para.push(line);
  });
  flushPara(); closeList();
  return out.join('\n').replace(/\u0000CODE(\d+)\u0000/g, (_, i) => codeBlocks[+i]);
}

/* ---------- 渲染 ---------- */
function renderTree() {
  const t = ST.tree;
  const html = [];
  html.push('<div class="group">文章 · ' + t.posts.length + '</div>');
  if (!t.posts.length) html.push('<div class="item"><span class="name">（暂无）</span></div>');
  t.posts.forEach((p) => {
    const active = ST.cur && ST.cur.path === p.file ? ' active' : '';
    html.push('<div class="item' + active + '" data-path="' + p.file + '" data-mode="md">' +
      '<span class="name" title="' + escapeHtml(p.file) + '">' + escapeHtml(p.title) + '</span>' +
      '<span class="cat">' + escapeHtml(p.category) + '</span></div>');
  });
  html.push('<div class="group">资源 · ' + t.assets.length + '</div>');
  t.assets.forEach((f) => {
    const active = ST.cur && ST.cur.path === f.path ? ' active' : '';
    const bin = /\.(jpg|jpeg|png|gif|webp|ico)$/i.test(f.path) ? ' bin' : '';
    html.push('<div class="item' + active + bin + '" data-path="' + f.path + '" data-mode="raw">' +
      '<span class="name" title="' + escapeHtml(f.path) + '">' + escapeHtml(f.path) + '</span>' +
      '<span class="cat">' + fmtSize(f.size) + '</span></div>');
  });
  html.push('<div class="group">其他 · ' + t.others.length + '</div>');
  t.others.forEach((f) => {
    const active = ST.cur && ST.cur.path === f.path ? ' active' : '';
    html.push('<div class="item' + active + '" data-path="' + f.path + '" data-mode="raw">' +
      '<span class="name" title="' + escapeHtml(f.path) + '">' + escapeHtml(f.path) + '</span>' +
      '<span class="cat">' + fmtSize(f.size) + '</span></div>');
  });
  els.tree.innerHTML = html.join('');
  els.tree.querySelectorAll('.item[data-path]').forEach((node) => {
    node.addEventListener('click', () => openFile(node.dataset.path, node.dataset.mode));
  });
}

function renderCats() {
  const opts = ST.cats.map((c) => '<option value="' + escapeHtml(c) + '">' + escapeHtml(c) + '</option>').join('');
  els.fCat.innerHTML = opts;
  els.nCat.innerHTML = opts;
}

/* ---------- 类型管理（增 / 删 / 改 / 查） ---------- */
function catUsage() {
  const m = {};
  (ST.tree.posts || []).forEach((p) => { m[p.category] = (m[p.category] || 0) + 1; });
  return m;
}

function renderCatChips() {
  const use = catUsage();
  const html = ST.cats.map((c) => {
    const n = use[c] || 0;
    const fixed = c === '首页';
    const btn = fixed ? '' :
      '<i data-act="rename" data-cat="' + escapeHtml(c) + '" title="重命名">✎</i>' +
      '<i class="del" data-act="remove" data-cat="' + escapeHtml(c) + '" title="删除">✕</i>';
    return '<span class="chip' + (fixed ? ' fixed' : '') + '" title="' + escapeHtml(c) + ' · ' + n + ' 篇">' +
      '<span class="name">' + escapeHtml(c) + '</span><span class="n">' + n + '</span>' + btn + '</span>';
  }).join('');
  els.catChips.innerHTML = html || '<span class="n" style="font-size:12px;color:#939aa4">还没有类型</span>';
  els.catNum.textContent = ST.cats.length;
  els.catChips.querySelectorAll('i[data-act]').forEach((node) => {
    node.addEventListener('click', (e) => {
      e.stopPropagation();
      const cat = node.dataset.cat;
      if (node.dataset.act === 'rename') renameCat(cat);
      else removeCat(cat);
    });
  });
}

async function catPost(body) {
  const r = await postJSON('/api/categories', body);
  if (!r.ok) { toast(r.error || '操作失败', true); return null; }
  ST.cats = r.categories || ST.cats;
  await loadState(true);
  renderCatChips();
  return r;
}

async function addCat() {
  const name = (prompt('新增类型名称（会显示成首页的标签页）') || '').trim();
  if (!name) return;
  if (ST.cats.includes(name)) { toast('类型「' + name + '」已存在', true); return; }
  const r = await catPost({ action: 'add', name });
  if (r) toast('已新增类型「' + name + '」');
}

async function renameCat(name) {
  const input = prompt('重命名「' + name + '」\n（该类型下的文章会一起改到新类型）', name);
  const nv = (input || '').trim();
  if (!nv || nv === name) return;
  const r = await catPost({ action: 'rename', name, newName: nv });
  if (!r) return;
  const cnt = (r.renamed || []).length;
  toast('已改名「' + nv + '」' + (cnt ? '，同时更新了 ' + cnt + ' 篇文章' : ''));
  if (ST.cur && cnt && ST.cur.mode === 'md' && !ST.cur.dirty) await openFile(ST.cur.path, 'md');
}

async function removeCat(name) {
  const use = catUsage()[name] || 0;
  const tip = use
    ? '「' + name + '」下还有 ' + use + ' 篇文章，删除后这些文章会移到「首页」。\n确定删除这个类型？'
    : '确定删除类型「' + name + '」？';
  if (!confirm(tip)) return;
  const r = await catPost({ action: 'remove', name, moveTo: '首页' });
  if (!r) return;
  toast('已删除类型「' + name + '」' + (r.moved && r.moved.length ? '，' + r.moved.length + ' 篇文章移到首页' : ''));
  if (ST.cur && r.moved && r.moved.includes(ST.cur.path) && !ST.cur.dirty) await openFile(ST.cur.path, 'md');
}

function paintToolbar() {
  const cur = ST.cur;
  const isMd = cur && cur.mode === 'md';
  els.fTitle.disabled = !isMd;
  els.fDate.disabled = !isMd;
  els.fCat.disabled = !isMd;
  els.btnSave.disabled = !cur;
  els.btnDelete.disabled = !cur;
  els.btnPreview.disabled = !cur;
  els.fPath.textContent = cur ? cur.path : '未选择文件';
}

function markDirty(on) {
  els.dirty.hidden = !on;
  if (ST.cur) ST.cur.dirty = on;
}

/* ---------- 读取状态 ---------- */
function shortChange(line) {
  // "M  posts/a.md" / "?? admin/" → "posts/a.md"
  return line.replace(/^.{1,2}\s+/, '').replace(/^"|"$/g, '');
}

async function loadState(silent) {
  const s = await api('/api/state');
  if (!s.ok) { if (!silent) toast(s.error || '读取状态失败', true); return; }
  ST.cats = s.categories && s.categories.length ? s.categories : ST.cats;
  ST.tree = s.tree;
  ST.pages = s.pages || {};
  els.repo.textContent = s.owner ? s.owner + '/' + s.repo : '未配置 origin';
  if (s.pages && s.pages.url) { els.site.href = s.pages.url; }
  const pst = (s.pages && (s.pages.build || s.pages.status)) || 'unknown';
  els.pages.dataset.s = pst === 'built' ? 'built' : (pst === 'building' ? 'building' : (pst === 'errored' || pst === 'error' ? 'error' : 'idle'));
  els.pages.textContent = '构建状态 · ' + (pst === 'built' ? '已上线' : pst === 'building' ? '构建中' : (pst === 'errored' ? '构建失败' : '未知'));
  const g = s.git || {};
  const lines = g.changes || [];
  els.changes.textContent = g.dirty
    ? '待提交：' + lines.length + ' 个文件 · ' + lines.slice(0, 2).map(shortChange).join('，') + (lines.length > 2 ? ' …' : '')
    : '无未提交改动（' + (g.lastCommit || '—') + '）';
  els.changes.title = lines.join('\n');
  renderCats();
  renderCatChips();
  renderTree();
  if (ST.cur) {
    els.fCat.value = ST.cur.mode === 'md' ? (metaGet(ST.cur.meta, 'category') || ST.cats[0]) : '';
  }
}

/* ---------- 打开文件 ---------- */
async function openFile(path, mode) {
  if (ST.cur && ST.cur.dirty) {
    if (!confirm('当前文件有未保存的修改，确定要切换吗？')) return;
  }
  const r = await api('/api/file?path=' + encodeURIComponent(path));
  if (!r.ok) { toast(r.error || '打开失败', true); return; }
  const isMd = path.toLowerCase().endsWith('.md');
  if (r.binary) {
    ST.cur = { path, mode: 'binary', meta: [], body: '', dirty: false };
    els.fTitle.value = '';
    els.fDate.value = '';
    els.md.value = '［二进制文件 ' + fmtSize(r.size) + '，不支持文本编辑］';
    els.md.readOnly = true;
    els.preview.hidden = true;
    els.md.hidden = false;
    paintToolbar();
    renderTree();
    return;
  }
  els.md.readOnly = false;
  if (isMd) {
    const { meta, body } = parsePost(r.content);
    ST.cur = { path, mode: 'md', meta, body, dirty: false };
    els.fTitle.value = metaGet(meta, 'title');
    els.fDate.value = metaGet(meta, 'date');
    const cat = metaGet(meta, 'category');
    if (cat && !ST.cats.includes(cat)) {
      ST.cats.push(cat);
      renderCats();
    }
    els.fCat.value = cat || ST.cats[0];
    els.md.value = body;
  } else {
    ST.cur = { path, mode: 'raw', meta: [], body: r.content, dirty: false };
    els.fTitle.value = '';
    els.fDate.value = '';
    els.md.value = r.content;
  }
  markDirty(false);
  paintToolbar();
  renderTree();
  refreshPreview();
}

/* ---------- 保存 ---------- */
async function saveCurrent() {
  const cur = ST.cur;
  if (!cur) return;
  let content;
  if (cur.mode === 'md') {
    metaSet(cur.meta, 'title', els.fTitle.value.trim() || '未命名');
    metaSet(cur.meta, 'date', els.fDate.value.trim());
    metaSet(cur.meta, 'category', els.fCat.value);
    content = buildPost(cur.meta, els.md.value);
  } else if (cur.mode === 'raw') {
    content = els.md.value;
  } else {
    toast('二进制文件不能保存', true);
    return;
  }
  const r = await postJSON('/api/save', { path: cur.path, content });
  if (!r.ok) { toast(r.error || '保存失败', true); return; }
  cur.dirty = false;
  markDirty(false);
  toast('已保存 ' + cur.path);
  await loadState(true);
  renderTree();
  refreshPreview();
}

/* ---------- 删除 ---------- */
async function deleteCurrent() {
  const cur = ST.cur;
  if (!cur) return;
  if (!confirm('确定删除 ' + cur.path + ' ？\n（会立即从本地仓库移除，需点「同步」才会删掉线上文件）')) return;
  const r = await postJSON('/api/delete', { path: cur.path });
  if (!r.ok) { toast(r.error || '删除失败', true); return; }
  ST.cur = null;
  els.md.value = '';
  els.fTitle.value = '';
  els.fDate.value = '';
  paintToolbar();
  toast('已删除 ' + r.deleted);
  await loadState(true);
}

/* ---------- 新建 ---------- */
function openNew() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  els.nDate.value = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()) +
    ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds());
  els.nTitle.value = '';
  els.nCat.value = ST.cats[0] || '首页';
  els.mask.hidden = false;
  setTimeout(() => els.nTitle.focus(), 30);
}

async function createPost() {
  const title = els.nTitle.value.trim();
  if (!title) { toast('请填写标题', true); return; }
  const r = await postJSON('/api/new', {
    title, category: els.nCat.value, date: els.nDate.value.trim(),
  });
  if (!r.ok) { toast(r.error || '创建失败', true); return; }
  els.mask.hidden = true;
  toast('已创建 ' + r.path);
  await loadState(true);
  await openFile(r.path, 'md');
}

/* ---------- 预览 ---------- */
let previewTimer = 0;
function refreshPreviewSoon() {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(refreshPreview, 120);   // 长文连打不卡：预览轻微防抖
}

function refreshPreview() {
  if (!ST.previewing || !ST.cur) { els.preview.hidden = true; els.md.hidden = false; return; }
  els.preview.hidden = false;
  els.preview.innerHTML = ST.cur.mode === 'binary'
    ? '<p>' + escapeHtml(els.md.value) + '</p>'
    : renderMarkdown(els.md.value);
}

function togglePreview() {
  ST.previewing = !ST.previewing;
  els.btnPreview.textContent = ST.previewing ? '关闭预览' : '预览';
  els.md.style.flex = ST.previewing ? '1 1 50%' : '1 1 100%';
  refreshPreview();
  if (!ST.previewing) { els.md.hidden = false; }
}

/* ---------- 同步 ---------- */
function hideSyncError() {
  if (!els.errHint) return;
  els.errHint.hidden = true;
  els.errHint.textContent = '';
}

async function showSyncError(raw, hint, offline) {
  if (!els.errHint) return;
  const parts = ['同步失败：' + String(raw || '').slice(0, 400)];
  if (hint) parts.push('', hint);
  els.errHint.hidden = false;
  els.errHint.textContent = parts.join('\n');
  if (offline) return;   // 面板自己都没响应，没必要再做网络自检
  const net = await api('/api/netcheck').catch(() => ({}));
  const bad = ['github.com', 'api.github.com'].filter((h) => net[h] && net[h].ok === false);
  if (bad.length) {
    parts.push('', '网络自检（刚测的）：');
    bad.forEach((h) => parts.push('· ' + h + ':443 不通 — ' + (net[h].error || '连接失败')));
    parts.push('先确认浏览器能打开 https://github.com/ ，网络恢复后再点一次「同步」，本地提交会自动补推，内容不会丢。');
  } else if (net['github.com'] && net['github.com'].ok) {
    parts.push('', '网络自检：github.com:443 现在能连通（' + net['github.com'].ms + 'ms），属偶发连接重置，直接再点一次「同步」即可。');
  }
  els.errHint.textContent = parts.join('\n');
}

async function syncToGithub() {
  if (ST.syncing) return;
  if (ST.cur && ST.cur.dirty) {
    if (!confirm('当前文件还有未保存的修改，先保存再同步？')) return;
    await saveCurrent();
  }
  ST.syncing = true;
  hideSyncError();
  els.btnSync.disabled = true;
  els.btnSync.textContent = '同步中…';
  els.log.textContent = 'git add / commit / push…';
  const r = await postJSON('/api/sync', { message: els.msg.value.trim() });
  if (r.noop) {
    toast('没有需要提交的改动');
    els.log.textContent = '无改动';
    hideSyncError();
    ST.syncing = false;
    els.btnSync.disabled = false;
    els.btnSync.textContent = '同步到 GitHub';
    await loadState(true);
    return;
  }
  if (!r.ok) {
    const step = (r.steps || []).slice(-1)[0] || [];
    const raw = String(step[2] || r.error || '').replace(/\s+/g, ' ').trim();
    els.log.textContent = '失败：' + (r.offline ? '连不上本地管理服务' : raw.slice(0, 140));
    finishSync();
    const hint = r.offline
      ? '面板服务没有响应（多半是它被关掉或还在重启）。双击仓库目录里的「启动管理界面.bat」重新启动，再刷新 http://127.0.0.1:8787/ 重试。本地文件和已提交的内容都没受影响。'
      : (r.hint || '');
    showSyncError(raw, hint, r.offline);
    toast('同步失败，原因见底部', true);
    await loadState(true);
    return;
  }
  hideSyncError();
  els.msg.value = '';
  els.log.textContent = '已推送，等待 Pages 构建…';
  toast('已推送到 GitHub');
  await loadState(true);
  pollPages(0);
}

async function pollPages(count) {
  const r = await api('/api/pages');
  const st = (r.pages || {}).build || (r.pages || {}).status || 'unknown';
  if (st === 'built') {
    els.log.textContent = '线上已更新（Pages: built）';
    toast('已上线：' + ((r.pages || {}).url || ''));
    finishSync();
    await loadState(true);
    return;
  }
  if (count > 34) {  // ~2.5 分钟
    els.log.textContent = '构建仍在进行，可稍后手动刷新';
    finishSync();
    return;
  }
  els.log.textContent = 'Pages 构建中…（' + (count + 1) + '）';
  setTimeout(() => pollPages(count + 1), 4500);
}

function finishSync() {
  ST.syncing = false;
  els.btnSync.disabled = false;
  els.btnSync.textContent = '同步到 GitHub';
}

/* ---------- 事件 ---------- */
els.md.addEventListener('input', () => markDirty(true));
els.md.addEventListener('input', () => { if (ST.previewing) refreshPreviewSoon(); });
els.fTitle.addEventListener('input', () => markDirty(true));
els.fDate.addEventListener('input', () => markDirty(true));
els.fCat.addEventListener('change', () => markDirty(true));
els.btnSave.addEventListener('click', saveCurrent);
els.btnDelete.addEventListener('click', deleteCurrent);
els.btnNew.addEventListener('click', openNew);
els.btnPreview.addEventListener('click', togglePreview);
els.btnSync.addEventListener('click', syncToGithub);
els.btnCatAdd.addEventListener('click', addCat);
els.nCancel.addEventListener('click', () => { els.mask.hidden = true; });
els.nOk.addEventListener('click', createPost);
els.nTitle.addEventListener('keydown', (e) => { if (e.key === 'Enter') createPost(); });
els.mask.addEventListener('click', (e) => { if (e.target === els.mask) els.mask.hidden = true; });
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveCurrent(); }
});

/* ---------- 启动 ---------- */
(async function boot() {
  renderCats();
  await loadState();
  if (ST.tree.posts.length) openFile(ST.tree.posts[0].file, 'md');
  setInterval(() => { if (!ST.cur || !ST.cur.dirty) loadState(true); }, 30000);
})();
