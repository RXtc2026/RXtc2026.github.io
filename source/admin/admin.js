(() => {
  'use strict';

  const OWNER = 'RXtc2026';
  const REPO = 'RXtc2026.github.io';
  const BRANCH = 'main';
  const POSTS_DIR = 'source/_posts';
  const DRAFTS_DIR = 'source/_drafts';
  const TOKEN_KEY = 'rxtc_admin_token';
  const API = 'https://api.github.com';

  const state = {
    token: '',
    user: null,
    repo: null,
    posts: [],
    activePath: '',
    loading: false,
    toastTimer: 0
  };

  const $ = (id) => document.getElementById(id);

  const loginView = $('login-view');
  const dashboardView = $('dashboard-view');
  const loginForm = $('login-form');
  const tokenInput = $('token');
  const toggleTokenBtn = $('toggle-token');
  const loginBtn = $('login-btn');
  const loginError = $('login-error');
  const userLabel = $('user-label');
  const listStatus = $('list-status');
  const postList = $('post-list');
  const refreshBtn = $('refresh-btn');
  const logoutBtn = $('logout-btn');
  const detailEmpty = $('detail-empty');
  const detail = $('detail');
  const detailTitle = $('detail-title');
  const detailMeta = $('detail-meta');
  const detailBadge = $('detail-badge');
  const detailBody = $('detail-body');
  const detailRaw = $('detail-raw');
  const toast = $('toast');

  // ---------- 存储 ----------

  function getSavedToken() {
    try { return sessionStorage.getItem(TOKEN_KEY) || ''; } catch (_) { return ''; }
  }

  function saveToken(token) {
    try { sessionStorage.setItem(TOKEN_KEY, token); } catch (_) { /* 隐私模式下忽略 */ }
  }

  function clearSavedToken() {
    try { sessionStorage.removeItem(TOKEN_KEY); } catch (_) { /* 忽略 */ }
  }

  // ---------- 工具 ----------

  function encodePath(path) {
    return path.split('/').map(encodeURIComponent).join('/');
  }

  function decodeBase64(value) {
    const clean = String(value).replace(/\s/g, '');
    const binary = atob(clean);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8').decode(bytes);
  }

  function normalizeList(value) {
    if (value == null) return [];
    const source = Array.isArray(value) ? value.flat(Infinity) : String(value).split(/[,，]/);
    return source.map((item) => String(item).trim()).filter(Boolean);
  }

  function parseFrontMatter(raw) {
    const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
    if (!match) return { data: {}, body: raw, frontMatterText: '' };

    let data = {};
    try {
      data = window.jsyaml.load(match[1]) || {};
    } catch (error) {
      console.warn('front-matter 解析失败', error);
    }

    return {
      data,
      body: raw.slice(match[0].length),
      frontMatterText: match[1]
    };
  }

  function rawDate(frontMatterText) {
    if (!frontMatterText) return '';
    const match = frontMatterText.match(/^date:\s*(.+?)\s*$/m);
    if (!match) return '';
    return match[1].replace(/^['"]|['"]$/g, '').trim();
  }

  // js-yaml 会把无时区的 YAML 时间按 UTC 解析，这里用 UTC 分量还原写下的时间
  function formatDate(value) {
    if (!value) return '';
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      const pad = (n) => String(n).padStart(2, '0');
      return [
        value.getUTCFullYear(),
        pad(value.getUTCMonth() + 1),
        pad(value.getUTCDate())
      ].join('-') + ' ' + pad(value.getUTCHours()) + ':' + pad(value.getUTCMinutes());
    }
    return String(value);
  }

  function sortableDate(value) {
    if (!value) return 0;
    if (value instanceof Date) return value.getTime();
    const time = Date.parse(String(value).trim().replace(' ', 'T'));
    return Number.isNaN(time) ? 0 : time;
  }

  function showError(message) {
    loginError.textContent = message || '';
    loginError.hidden = !message;
  }

  function toastMessage(message, type = '') {
    clearTimeout(state.toastTimer);
    toast.textContent = message;
    toast.className = 'toast' + (type ? ' is-' + type : '');
    toast.hidden = false;
    state.toastTimer = window.setTimeout(() => {
      toast.hidden = true;
    }, 3200);
  }

  function errorText(error) {
    if (error.status === 401) return 'Token 无效或已经过期，请重新生成一个。';
    if (error.status === 403 && error.rateLimited) {
      const reset = error.resetTime ? '，' + error.resetTime.toLocaleTimeString() + ' 后重置' : '';
      return 'GitHub API 速率限制已用完' + reset + '。';
    }
    if (error.status === 404) return '找不到仓库或没有访问权限，请检查 Token 的仓库授权。';
    return error.message || '请求失败，请稍后重试。';
  }

  // ---------- GitHub API ----------

  async function api(path, options = {}) {
    const headers = {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.headers || {})
    };

    if (state.token) headers.Authorization = 'Bearer ' + state.token;
    if (options.body) headers['Content-Type'] = 'application/json';

    const response = await fetch(API + path, { ...options, headers });

    if (!response.ok) {
      let message = response.status + ' ' + response.statusText;
      try {
        const data = await response.json();
        if (data && data.message) message = data.message;
      } catch (_) { /* 忽略非 JSON 错误体 */ }

      const error = new Error(message);
      error.status = response.status;
      error.rateLimited = response.headers.get('x-ratelimit-remaining') === '0';
      const reset = response.headers.get('x-ratelimit-reset');
      error.resetTime = reset ? new Date(Number(reset) * 1000) : null;
      throw error;
    }

    if (response.status === 204) return null;
    return response.json();
  }

  async function connect() {
    const [user, repo] = await Promise.all([
      api('/user'),
      api('/repos/' + OWNER + '/' + REPO)
    ]);
    state.user = user;
    state.repo = repo;
    return { user, repo };
  }

  // ---------- 登录 / 退出 ----------

  function setLoginBusy(busy, label) {
    loginBtn.disabled = busy;
    tokenInput.disabled = busy;
    toggleTokenBtn.disabled = busy;
    loginBtn.textContent = busy ? (label || '正在验证…') : '连接 GitHub';
  }

  function showLogin(message = '') {
    dashboardView.hidden = true;
    loginView.hidden = false;
    showError(message);
    window.setTimeout(() => tokenInput.focus(), 30);
  }

  function enterDashboard(user, repo) {
    loginView.hidden = true;
    dashboardView.hidden = false;
    userLabel.textContent = '@' + user.login;
    $('repo-label').textContent = repo.full_name;
    showError('');
    loadPosts();
  }

  function logout(message = '') {
    state.token = '';
    state.user = null;
    state.repo = null;
    state.posts = [];
    state.activePath = '';
    clearSavedToken();
    resetDetail();
    postList.textContent = '';
    listStatus.textContent = '';
    listStatus.classList.remove('is-error');
    tokenInput.value = '';
    showLogin(message);
  }

  async function handleLogin(event) {
    event.preventDefault();
    const token = tokenInput.value.trim();

    if (!token) {
      showError('请先填入 GitHub Token。');
      tokenInput.focus();
      return;
    }

    showError('');
    setLoginBusy(true, '正在验证…');
    state.token = token;

    try {
      const { user, repo } = await connect();
      saveToken(token);
      tokenInput.value = '';
      enterDashboard(user, repo);

      if (repo.permissions && repo.permissions.push === false) {
        toastMessage('当前 Token 只有读取权限，P2 的保存功能会失败。', 'warn');
      }
    } catch (error) {
      state.token = '';
      clearSavedToken();
      showError(errorText(error));
    } finally {
      setLoginBusy(false);
    }
  }

  // ---------- 读取文章 ----------

  async function listDirectory(dir) {
    try {
      const entries = await api(
        '/repos/' + OWNER + '/' + REPO + '/contents/' + encodePath(dir) + '?ref=' + BRANCH
      );
      if (!Array.isArray(entries)) return [];
      return entries.filter((entry) => entry.type === 'file' && /\.md$/i.test(entry.name));
    } catch (error) {
      if (error.status === 404) return [];
      throw error;
    }
  }

  async function readPost(entry, draft) {
    const data = await api(
      '/repos/' + OWNER + '/' + REPO + '/contents/' + encodePath(entry.path) + '?ref=' + BRANCH
    );

    if (!data.content) {
      throw new Error('文件内容为空或过大：' + entry.path);
    }

    const raw = decodeBase64(data.content);
    const parsed = parseFrontMatter(raw);
    const name = entry.name.replace(/\.md$/i, '');
    const writtenDate = rawDate(parsed.frontMatterText);

    return {
      path: entry.path,
      name,
      dir: draft ? DRAFTS_DIR : POSTS_DIR,
      draft,
      sha: data.sha,
      raw,
      body: parsed.body,
      data: parsed.data,
      title: String(parsed.data.title || name),
      dateText: writtenDate || formatDate(parsed.data.date),
      dateValue: sortableDate(writtenDate || parsed.data.date),
      categories: normalizeList(parsed.data.categories),
      tags: normalizeList(parsed.data.tags),
      description: typeof parsed.data.description === 'string' ? parsed.data.description : ''
    };
  }

  async function loadPosts() {
    if (state.loading) return;

    state.loading = true;
    refreshBtn.disabled = true;
    listStatus.classList.remove('is-error');
    listStatus.textContent = '正在读取文章…';
    postList.textContent = '';

    try {
      const [publishedEntries, draftEntries] = await Promise.all([
        listDirectory(POSTS_DIR),
        listDirectory(DRAFTS_DIR)
      ]);

      const queue = [
        ...publishedEntries.map((entry) => ({ entry, draft: false })),
        ...draftEntries.map((entry) => ({ entry, draft: true }))
      ];

      const posts = [];
      for (const item of queue) {
        try {
          posts.push(await readPost(item.entry, item.draft));
        } catch (error) {
          console.warn('读取文章失败：' + item.entry.path, error);
        }
      }

      posts.sort((a, b) => (b.dateValue || 0) - (a.dateValue || 0));
      state.posts = posts;

      if (state.activePath) {
        const active = posts.find((post) => post.path === state.activePath);
        if (active) renderDetail(active);
        else resetDetail();
      }

      renderList();
    } catch (error) {
      if (error.status === 401) {
        logout('登录已失效，请重新输入 Token。');
        return;
      }
      listStatus.textContent = errorText(error);
      listStatus.classList.add('is-error');
    } finally {
      state.loading = false;
      refreshBtn.disabled = false;
    }
  }

  // ---------- 列表渲染 ----------

  function createPostRow(post) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'post-row' + (post.path === state.activePath ? ' is-active' : '');
    row.dataset.path = post.path;

    const top = document.createElement('span');
    top.className = 'post-row-top';

    const title = document.createElement('span');
    title.className = 'post-row-title';
    title.textContent = post.title;
    top.appendChild(title);

    if (post.draft) {
      const badge = document.createElement('span');
      badge.className = 'draft-badge';
      badge.textContent = '草稿';
      top.appendChild(badge);
    }

    const meta = document.createElement('span');
    meta.className = 'post-row-meta';
    meta.textContent = [
      post.dateText ? post.dateText.slice(0, 10) : '',
      post.categories[0] || ''
    ].filter(Boolean).join(' · ');

    row.appendChild(top);
    row.appendChild(meta);
    row.addEventListener('click', () => selectPost(post.path));
    return row;
  }

  function appendSection(label, posts) {
    if (!posts.length) return;

    const heading = document.createElement('div');
    heading.className = 'list-section';
    heading.textContent = label + ' · ' + posts.length;
    postList.appendChild(heading);

    posts.forEach((post) => postList.appendChild(createPostRow(post)));
  }

  function renderList() {
    postList.textContent = '';

    const published = state.posts.filter((post) => !post.draft);
    const drafts = state.posts.filter((post) => post.draft);
    const count = state.posts.length;

    listStatus.textContent = count
      ? '共 ' + count + ' 篇 · 草稿 ' + drafts.length + ' 篇'
      : '还没有文章';

    if (!count) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = '还没有文章。P2 会在这里加入「新建文章」。';
      postList.appendChild(empty);
      return;
    }

    appendSection('已发布', published);
    appendSection('草稿', drafts);
  }

  // ---------- 详情渲染 ----------

  function addChip(container, text, className) {
    const chip = document.createElement('span');
    chip.className = 'chip' + (className ? ' ' + className : '');
    chip.textContent = text;
    container.appendChild(chip);
  }

  function rewriteImages(container, post) {
    const assetDir = post.dir + '/' + post.name;

    container.querySelectorAll('img').forEach((img) => {
      const original = img.getAttribute('src') || '';
      if (!original || /^(https?:|data:|\/\/)/i.test(original)) return;

      let src = original;
      try { src = decodeURI(src); } catch (_) { /* 保留原值 */ }
      src = src.replace(/^\.\//, '');

      let repoPath;
      if (src.startsWith('/')) {
        repoPath = 'source' + src;
      } else {
        repoPath = assetDir + '/' + src;
      }
      repoPath = repoPath.replace(/^\/+/, '');

      img.src = 'https://raw.githubusercontent.com/' + OWNER + '/' + REPO + '/' + BRANCH + '/' + encodePath(repoPath);
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
    });
  }

  function renderDetail(post) {
    detailEmpty.hidden = true;
    detail.hidden = false;

    detailTitle.textContent = post.title;
    detailMeta.textContent = '';

    if (post.dateText) addChip(detailMeta, post.dateText);
    post.categories.forEach((category) => addChip(detailMeta, '分类: ' + category));
    post.tags.forEach((tag) => addChip(detailMeta, '标签: ' + tag));
    addChip(detailMeta, post.path, 'chip-code');

    detailBadge.className = post.draft ? 'draft-badge-lg' : 'published-badge';
    detailBadge.textContent = post.draft ? '草稿' : '已发布';

    if (!post.body.trim()) {
      detailBody.textContent = '（正文为空）';
      detailBody.classList.add('is-empty');
    } else {
      detailBody.classList.remove('is-empty');
      const html = window.marked.parse(post.body, { gfm: true, breaks: false });
      detailBody.innerHTML = window.DOMPurify.sanitize(html, {
        USE_PROFILES: { html: true },
        FORBID_ATTR: ['style']
      });
      rewriteImages(detailBody, post);

      detailBody.querySelectorAll('a').forEach((link) => {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      });
    }

    detailRaw.textContent = post.raw;

    const panel = document.querySelector('.detail-panel');
    if (panel) panel.scrollTop = 0;
  }

  function resetDetail() {
    detail.hidden = true;
    detailEmpty.hidden = false;
    detailTitle.textContent = '';
    detailMeta.textContent = '';
    detailBadge.textContent = '';
    detailBody.textContent = '';
    detailRaw.textContent = '';
  }

  function selectPost(path) {
    const post = state.posts.find((item) => item.path === path);
    if (!post) return;

    state.activePath = path;
    document.querySelectorAll('.post-row').forEach((row) => {
      row.classList.toggle('is-active', row.dataset.path === path);
    });
    renderDetail(post);
  }

  // ---------- 事件 ----------

  function bindEvents() {
    loginForm.addEventListener('submit', handleLogin);

    toggleTokenBtn.addEventListener('click', () => {
      const visible = tokenInput.type === 'text';
      tokenInput.type = visible ? 'password' : 'text';
      toggleTokenBtn.textContent = visible ? '显示' : '隐藏';
      toggleTokenBtn.setAttribute('aria-pressed', visible ? 'false' : 'true');
      tokenInput.focus();
    });

    refreshBtn.addEventListener('click', () => loadPosts());

    logoutBtn.addEventListener('click', () => logout());
  }

  async function init() {
    bindEvents();

    const saved = getSavedToken();
    if (!saved) {
      tokenInput.focus();
      return;
    }

    state.token = saved;
    setLoginBusy(true, '正在恢复会话…');

    try {
      const { user, repo } = await connect();
      enterDashboard(user, repo);
    } catch (error) {
      state.token = '';
      clearSavedToken();
      showLogin(errorText(error));
    } finally {
      setLoginBusy(false);
    }
  }

  // 仅本地开发时暴露，方便在没有 Token 的情况下验证列表 UI
  if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
    window.AdminDebug = {
      setPosts(posts) {
        state.posts = posts;
        state.activePath = '';
        renderList();
      },
      selectPost,
      loadPosts
    };
  }

  init();
})();
