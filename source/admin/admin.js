(() => {
  'use strict';

  const OWNER = 'RXtc2026';
  const REPO = 'RXtc2026.github.io';
  const BRANCH = 'main';
  const POSTS_DIR = 'source/_posts';
  const DRAFTS_DIR = 'source/_drafts';
  const LINKS_PATH = 'source/_data/link.yml';
  const LINKS_IMAGE_DIR = 'source/images/links';
  const TOKEN_KEY = 'rxtc_admin_token';
  const OAUTH_STATE_KEY = 'rxtc_oauth_state';
  const API = 'https://api.github.com';
  const oauthConfig = window.ADMIN_OAUTH || {};

  const state = {
    token: '',
    user: null,
    repo: null,
    posts: [],
    activePath: '',
    currentPost: null,
    filter: 'all',
    loading: false,
    toastTimer: 0,
    editing: null,
    dirty: false,
    saving: false,
    uploadingCover: false,
    uploadingImage: false,
    uploadingAvatar: false,
    avatarPath: '/img/avatar.svg',
    view: 'posts',
    links: [],
    linksSha: '',
    linksLoaded: false,
    linksLoading: false,
    linksSaving: false,
    linkGroupIndex: -1,
    linkModalMode: '',
    linkEditingIndex: -1,
    uploadingLinkAvatar: false
  };

  const $ = (id) => document.getElementById(id);

  const loginView = $('login-view');
  const dashboardView = $('dashboard-view');
  const loginForm = $('login-form');
  const tokenInput = $('token');
  const toggleTokenBtn = $('toggle-token');
  const loginBtn = $('login-btn');
  const oauthBtn = $('oauth-login-btn');
  const loginError = $('login-error');
  const userLabel = $('user-label');
  const listStatus = $('list-status');
  const postList = $('post-list');
  const refreshBtn = $('refresh-btn');
  const logoutBtn = $('logout-btn');
  const newPostBtn = $('new-post-btn');
  const newDiaryBtn = $('new-diary-btn');
  const importPostBtn = $('import-post-btn');
  const importFileInput = $('import-file');
  const detailEmpty = $('detail-empty');
  const detail = $('detail');
  const detailTitle = $('detail-title');
  const detailMeta = $('detail-meta');
  const detailBadge = $('detail-badge');
  const detailBody = $('detail-body');
  const detailRaw = $('detail-raw');
  const editPostBtn = $('edit-post-btn');
  const deletePostBtn = $('delete-post-btn');
  const editor = $('editor');
  const editorTitle = $('editor-title');
  const editorHint = $('editor-hint');
  const editorError = $('editor-error');
  const editorSave = $('editor-save');
  const editorCancel = $('editor-cancel');
  const slugField = $('slug-field');
  const fieldTitle = $('field-title');
  const fieldSlug = $('field-slug');
  const fieldDate = $('field-date');
  const fieldCategories = $('field-categories');
  const fieldTags = $('field-tags');
  const fieldDescription = $('field-description');
  const fieldMathjax = $('field-mathjax');
  const fieldBody = $('field-body');
  const editorPreview = $('editor-preview');
  const coverPreview = $('cover-preview');
  const coverUploadBtn = $('cover-upload-btn');
  const coverGalleryBtn = $('cover-gallery-btn');
  const coverClearBtn = $('cover-clear-btn');
  const coverFile = $('cover-file');
  const coverUrl = $('cover-url');
  const coverGallery = $('cover-gallery');
  const bodyImageFile = $('body-image-file');
  const avatarBtn = $('avatar-btn');
  const avatarModal = $('avatar-modal');
  const avatarClose = $('avatar-close');
  const avatarUploadBtn = $('avatar-upload-btn');
  const avatarFile = $('avatar-file');
  const avatarStatus = $('avatar-status');
  const toast = $('toast');

  const postsLayout = $('posts-layout');
  const linksLayout = $('links-layout');
  const linkStatus = $('link-status');
  const linkGroupList = $('link-group-list');
  const linkEmpty = $('link-empty');
  const linkGroupView = $('link-group-view');
  const linkGroupTitle = $('link-group-title');
  const linkGroupDescText = $('link-group-desc');
  const linkGroupEditBtn = $('link-group-edit');
  const linkGroupDeleteBtn = $('link-group-delete');
  const linkList = $('link-list');
  const linkNewBtn = $('link-new');
  const linkGroupNewBtn = $('link-group-new');
  const linkRefreshBtn = $('link-refresh');
  const linkModal = $('link-modal');
  const linkModalTitle = $('link-modal-title');
  const linkModalClose = $('link-modal-close');
  const linkModalCancel = $('link-modal-cancel');
  const linkModalSave = $('link-modal-save');
  const linkModalStatus = $('link-modal-status');
  const linkName = $('link-name');
  const linkUrl = $('link-url');
  const linkDescr = $('link-descr');
  const linkAvatarUrl = $('link-avatar-url');
  const linkAvatarPreview = $('link-avatar-preview');
  const linkAvatarUpload = $('link-avatar-upload');
  const linkAvatarFile = $('link-avatar-file');
  const linkGroupName = $('link-group-name');
  const linkGroupDescInput = $('link-group-desc-input');

  let previewTimer = 0;
  let oauthPending = null;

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

  function encodeBase64Utf8(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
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

  function nowDateTimeLocal() {
    const date = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return [
      date.getFullYear(),
      pad(date.getMonth() + 1),
      pad(date.getDate())
    ].join('-') + 'T' + pad(date.getHours()) + ':' + pad(date.getMinutes());
  }

  function toDateTimeLocal(value) {
    const text = String(value || '').trim();
    const match = text.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/);
    if (match) return match[1] + 'T' + match[2];
    const dateOnly = text.match(/^(\d{4}-\d{2}-\d{2})$/);
    if (dateOnly) return dateOnly[1] + 'T00:00';
    return nowDateTimeLocal();
  }

  function frontMatterDate(localValue) {
    if (!localValue) return formatDate(new Date());
    const text = String(localValue).replace('T', ' ');
    return text.length === 16 ? text + ':00' : text;
  }

  function sanitizeSlug(value) {
    return String(value || '')
      .trim()
      .replace(/\.md$/i, '')
      .replace(/[\\/:*?"<>|#%{}^~\[\]`]/g, '-')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^[-.]+|[-.]+$/g, '');
  }

  function makeTimestampSlug() {
    const date = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return 'post-' + date.getFullYear() + pad(date.getMonth() + 1) + pad(date.getDate())
      + '-' + pad(date.getHours()) + pad(date.getMinutes()) + pad(date.getSeconds());
  }

  function safeFileName(name) {
    return String(name || 'image')
      .replace(/\\/g, '/')
      .split('/')
      .pop()
      .replace(/[\\/:*?"<>|#%{}^~\[\]`\s]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^[-.]+|[-.]+$/g, '') || 'image';
  }

  function extFromMime(type) {
    const map = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/gif': 'gif',
      'image/svg+xml': 'svg'
    };
    return map[type] || '';
  }

  function extFromFile(file) {
    const byType = extFromMime(file.type);
    if (byType) return byType;
    const match = String(file.name || '').match(/\.([a-z0-9]+)$/i);
    return match ? match[1].toLowerCase() : 'bin';
  }

  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('图片解码失败'));
      image.src = url;
    });
  }

  function canvasToBlob(canvas, type, quality) {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), type, quality);
    });
  }

  async function prepareImage(file, maxWidth) {
    const originalExt = extFromFile(file);

    if (file.type === 'image/svg+xml' || file.type === 'image/gif' || file.size < 300 * 1024) {
      return { blob: file, ext: originalExt, baseName: file.name };
    }

    const url = URL.createObjectURL(file);
    try {
      const image = await loadImage(url);
      let width = image.naturalWidth || image.width;
      let height = image.naturalHeight || image.height;
      if (!width || !height) return { blob: file, ext: originalExt, baseName: file.name };

      if (width > maxWidth) {
        height = Math.round(height * (maxWidth / width));
        width = maxWidth;
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) return { blob: file, ext: originalExt, baseName: file.name };
      context.drawImage(image, 0, 0, width, height);

      let blob = await canvasToBlob(canvas, 'image/webp', 0.85);
      let ext = 'webp';
      if (!blob || blob.type !== 'image/webp') {
        blob = await canvasToBlob(canvas, 'image/jpeg', 0.85);
        ext = 'jpg';
      }
      if (!blob) return { blob: file, ext: originalExt, baseName: file.name };

      return { blob, ext, baseName: file.name };
    } catch (_) {
      return { blob: file, ext: originalExt, baseName: file.name };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function blobToBase64(blob) {
    const buffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function currentEditorSlug() {
    if (!state.editing) return '';
    if (state.editing.mode === 'edit') return state.editing.name;
    return sanitizeSlug(fieldSlug.value);
  }

  function rawUrlFor(repoPath) {
    return 'https://raw.githubusercontent.com/' + OWNER + '/' + REPO + '/' + BRANCH + '/' + encodePath(repoPath);
  }

  async function uploadImage(file, kind) {
    const isImage = (file.type && file.type.startsWith('image/'))
      || /\.(jpe?g|png|webp|gif|svg)$/i.test(file.name || '');
    if (!isImage) throw new Error('请选择图片文件');
    if (file.size > 10 * 1024 * 1024) throw new Error('图片超过 10MB');

    const prepared = await prepareImage(file, kind === 'cover' ? 1600 : 1400);
    const slug = currentEditorSlug() || 'draft';
    const folder = kind === 'cover' ? 'source/images/covers' : 'source/images/posts/' + slug;
    const stamp = Date.now();
    const safeBase = safeFileName(prepared.baseName).replace(/\.[^.]+$/, '') || 'image';
    const filename = kind === 'cover'
      ? 'cover-' + stamp + '.' + prepared.ext
      : stamp + '-' + safeBase + '.' + prepared.ext;
    const repoPath = folder + '/' + filename;
    const content = await blobToBase64(prepared.blob);

    await api('/repos/' + OWNER + '/' + REPO + '/contents/' + encodePath(repoPath), {
      method: 'PUT',
      body: JSON.stringify({
        message: 'image: ' + filename,
        content,
        branch: BRANCH
      })
    });

    return {
      repoPath,
      sitePath: '/' + repoPath.replace(/^source\//, ''),
      rawUrl: rawUrlFor(repoPath),
      filename
    };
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

  function writeErrorText(error) {
    if (error.status === 401) return 'Token 无效或已过期，请重新登录。';
    if (error.status === 403) {
      if (error.rateLimited) return errorText(error);
      return 'Token 没有写入权限。请重新生成 Token，并把 Contents 设为 Read and write。';
    }
    if (error.status === 404) return '文件不存在，或 Token 没有这个仓库的访问权限。';
    if (error.status === 409) return '文件已被其他人修改，请刷新后重新编辑。';
    if (error.status === 422) return '保存失败：文件名可能已存在，或内容格式不合法。';
    return error.message || '操作失败，请稍后重试。';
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

  // ---------- OAuth 登录 ----------

  function isAllowedUser(user) {
    if (!user) return false;
    const allowed = String(oauthConfig.allowedUserId || '299072149');
    return String(user.id) === allowed;
  }

  function oauthConfigured() {
    return Boolean(String(oauthConfig.workerUrl || '').trim());
  }

  function oauthWorkerOrigin() {
    try { return new URL(String(oauthConfig.workerUrl)).origin; } catch (_) { return ''; }
  }

  function updateOAuthUI() {
    const configured = oauthConfigured();
    oauthBtn.textContent = configured ? '使用 GitHub 登录' : 'GitHub 登录（未配置）';
    oauthBtn.disabled = !configured || loginBtn.disabled;
  }

  function handleOAuthLogin() {
    if (loginBtn.disabled) return;
    if (!oauthConfigured()) {
      showError('OAuth 未配置：请先部署 oauth-worker 并填写 oauth-config.js。');
      return;
    }
    if (oauthPending) return;

    const workerUrl = String(oauthConfig.workerUrl).trim().replace(/\/+$/, '');
    const stateValue = (window.crypto && window.crypto.randomUUID)
      ? window.crypto.randomUUID()
      : Date.now().toString(36) + Math.random().toString(36).slice(2);

    try { sessionStorage.setItem(OAUTH_STATE_KEY, stateValue); } catch (_) {}

    const loginUrl = workerUrl + '/auth?origin=' + encodeURIComponent(location.origin)
      + '&state=' + encodeURIComponent(stateValue);
    const popup = window.open(loginUrl, 'rxtc-oauth', 'width=520,height=680');

    if (!popup) {
      try { sessionStorage.removeItem(OAUTH_STATE_KEY); } catch (_) {}
      showError('登录窗口被浏览器拦截了，请允许本站弹窗后重试。');
      return;
    }

    showError('');
    setLoginBusy(true, '等待 GitHub 授权…');
    oauthPending = { popup, state: stateValue, handled: false, timer: 0 };

    const timer = window.setInterval(() => {
      if (!oauthPending) return;
      if (oauthPending.popup.closed && !oauthPending.handled) {
        window.clearInterval(timer);
        window.setTimeout(() => {
          if (!oauthPending || oauthPending.handled) return;
          oauthPending = null;
          try { sessionStorage.removeItem(OAUTH_STATE_KEY); } catch (_) {}
          setLoginBusy(false);
          showError('GitHub 登录窗口已关闭，未完成授权。');
        }, 800);
      }
    }, 600);
    oauthPending.timer = timer;
  }

  async function completeOAuthLogin(token) {
    showError('');
    setLoginBusy(true, '正在验证…');
    state.token = token;

    try {
      const { user, repo } = await connect();
      if (!isAllowedUser(user)) {
        state.token = '';
        clearSavedToken();
        showError('这个 GitHub 账号不在管理台白名单里。');
        return;
      }
      saveToken(token);
      enterDashboard(user, repo);
    } catch (error) {
      state.token = '';
      clearSavedToken();
      showError(errorText(error));
    } finally {
      setLoginBusy(false);
    }
  }

  async function handleOAuthMessage(event) {
    const workerOrigin = oauthWorkerOrigin();
    if (!workerOrigin || event.origin !== workerOrigin) return;

    const data = event.data || {};
    if (data.type !== 'rxtc-oauth' || typeof data.token !== 'string') return;

    let expected = '';
    try { expected = sessionStorage.getItem(OAUTH_STATE_KEY) || ''; } catch (_) {}
    if (!expected && oauthPending) expected = oauthPending.state;
    if (!expected || data.state !== expected) return;

    if (oauthPending) {
      oauthPending.handled = true;
      window.clearInterval(oauthPending.timer);
      try { oauthPending.popup.close(); } catch (_) {}
      oauthPending = null;
    }
    try { sessionStorage.removeItem(OAUTH_STATE_KEY); } catch (_) {}

    await completeOAuthLogin(data.token);
  }

  // ---------- 登录 / 退出 ----------

  function setLoginBusy(busy, label) {
    loginBtn.disabled = busy;
    tokenInput.disabled = busy;
    toggleTokenBtn.disabled = busy;
    oauthBtn.disabled = busy || !oauthConfigured();
    loginBtn.textContent = busy ? (label || '正在验证…') : '连接 GitHub';
    if (!busy) updateOAuthUI();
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
    loadAvatar();
  }

  function logout(message = '') {
    state.token = '';
    state.user = null;
    state.repo = null;
    state.posts = [];
    state.activePath = '';
    state.currentPost = null;
    clearSavedToken();
    if (oauthPending) {
      window.clearInterval(oauthPending.timer);
      try { oauthPending.popup.close(); } catch (_) {}
      oauthPending = null;
    }
    try { sessionStorage.removeItem(OAUTH_STATE_KEY); } catch (_) {}
    resetEditorState();
    resetDetail();
    closeAvatarModal();
    state.uploadingAvatar = false;
    avatarUploadBtn.disabled = false;
    avatarUploadBtn.textContent = '上传新头像';
    avatarStatus.hidden = true;
    avatarStatus.classList.remove('is-error');
    resetLinksState();
    postList.textContent = '';
    listStatus.textContent = '';
    listStatus.classList.remove('is-error');
    tokenInput.value = '';
    state.filter = 'all';
    document.querySelectorAll('.list-filter button').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.filter === 'all');
    });
    updateOAuthUI();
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
      if (!isAllowedUser(user)) {
        state.token = '';
        clearSavedToken();
        showError('这个 GitHub 账号不在管理台白名单里。');
        return;
      }
      saveToken(token);
      tokenInput.value = '';
      enterDashboard(user, repo);

      if (repo.permissions && repo.permissions.push === false) {
        toastMessage('当前 Token 只有读取权限，保存文章会失败。', 'warn');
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

      if (!state.editing && state.activePath) {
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

  function isDiaryPost(post) {
    return Boolean(post && Array.isArray(post.categories) && post.categories.includes('日记'));
  }

  function setListFilter(filter) {
    state.filter = filter === 'diary' || filter === 'article' ? filter : 'all';
    document.querySelectorAll('.list-filter button').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.filter === state.filter);
    });
    if (!state.loading) renderList();
  }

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

    if (isDiaryPost(post)) {
      const badge = document.createElement('span');
      badge.className = 'diary-badge';
      badge.textContent = '日记';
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

    const filtered = state.posts.filter((post) => {
      if (state.filter === 'diary') return isDiaryPost(post);
      if (state.filter === 'article') return !isDiaryPost(post);
      return true;
    });

    const published = filtered.filter((post) => !post.draft);
    const drafts = filtered.filter((post) => post.draft);
    const count = filtered.length;

    if (state.filter === 'diary') {
      listStatus.textContent = count ? '日记 · ' + count + ' 篇' : '还没有日记';
    } else if (state.filter === 'article') {
      listStatus.textContent = count ? '文章 · ' + count + ' 篇' : '还没有文章';
    } else {
      listStatus.textContent = count
        ? '共 ' + count + ' 篇 · 草稿 ' + drafts.length + ' 篇'
        : '还没有文章';
    }

    if (!count) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = state.filter === 'diary'
        ? '还没有日记。点「写日记」写第一篇。'
        : '还没有文章。点击右上角「新建」写第一篇。';
      postList.appendChild(empty);
      return;
    }

    appendSection('已发布', published);
    appendSection('草稿', drafts);
  }

  function updateActiveRow() {
    document.querySelectorAll('.post-row').forEach((row) => {
      row.classList.toggle('is-active', row.dataset.path === state.activePath);
    });
  }

  // ---------- Markdown 预览 ----------

  function addChip(container, text, className) {
    const chip = document.createElement('span');
    chip.className = 'chip' + (className ? ' ' + className : '');
    chip.textContent = text;
    container.appendChild(chip);
  }

  function rewriteImages(container, post) {
    const baseDir = post && post.dir ? post.dir : POSTS_DIR;
    const name = post && post.name ? post.name : '';

    container.querySelectorAll('img').forEach((img) => {
      const original = img.getAttribute('src') || '';
      if (!original || /^(https?:|data:|\/\/)/i.test(original)) return;

      let src = original;
      try { src = decodeURI(src); } catch (_) { /* 保留原值 */ }
      src = src.replace(/^\.\//, '');

      let repoPath;
      if (src.startsWith('/')) {
        repoPath = 'source' + src;
      } else if (name) {
        repoPath = baseDir + '/' + name + '/' + src;
      } else {
        return;
      }
      repoPath = repoPath.replace(/^\/+/, '');

      img.src = 'https://raw.githubusercontent.com/' + OWNER + '/' + REPO + '/' + BRANCH + '/' + encodePath(repoPath);
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
    });
  }

  function renderMarkdownInto(container, body, post) {
    if (!body || !body.trim()) {
      container.textContent = '（正文为空）';
      return;
    }

    const html = window.marked.parse(body, { gfm: true, breaks: false });
    container.innerHTML = window.DOMPurify.sanitize(html, {
      USE_PROFILES: { html: true },
      FORBID_ATTR: ['style']
    });
    rewriteImages(container, post);

    container.querySelectorAll('a').forEach((link) => {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    });
  }

  function renderDetail(post) {
    state.currentPost = post;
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

    renderMarkdownInto(detailBody, post.body, post);
    detailRaw.textContent = post.raw;

    const panel = document.querySelector('.detail-panel');
    if (panel) panel.scrollTop = 0;
  }

  function resetDetail() {
    state.currentPost = null;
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

    if (state.editing) {
      if (!maybeDiscardEditor()) return;
      closeEditorState();
    }

    state.activePath = path;
    updateActiveRow();
    renderDetail(post);

    if (window.matchMedia('(max-width: 900px)').matches) {
      const panel = document.querySelector('.detail-panel');
      const topbar = document.querySelector('.topbar');
      if (panel) {
        const top = panel.getBoundingClientRect().top + window.scrollY
          - (topbar ? topbar.offsetHeight : 0) - 8;
        window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      }
    }
  }

  // ---------- 编辑器 ----------

  function maybeDiscardEditor() {
    if (!state.editing || !state.dirty) return true;
    return window.confirm('当前文章有未保存的修改，确定放弃吗？');
  }

  function resetEditorState() {
    state.editing = null;
    state.dirty = false;
    state.saving = false;
    state.uploadingCover = false;
    state.uploadingImage = false;
    editor.hidden = true;
    editorError.hidden = true;
    editorSave.disabled = false;
    editorSave.textContent = '保存';
    coverUploadBtn.disabled = false;
    coverUploadBtn.textContent = '上传封面';
    coverGallery.hidden = true;
    coverPreview.textContent = '';
    coverUrl.value = '';
    setEditingLayout(false);
  }

  function closeEditorState() {
    state.editing = null;
    state.dirty = false;
    editor.hidden = true;
    editorError.hidden = true;
    editorSave.disabled = false;
    editorSave.textContent = '保存';
    coverGallery.hidden = true;
    coverPreview.textContent = '';
    coverUrl.value = '';
    setEditingLayout(false);
  }

  function setEditingLayout(active) {
    if (postsLayout) postsLayout.classList.toggle('is-editing', active);
  }

  function showEditor() {
    detail.hidden = true;
    detailEmpty.hidden = true;
    editor.hidden = false;
    setEditingLayout(true);

    const panel = postsLayout ? postsLayout.querySelector('.detail-panel') : null;
    if (panel) panel.scrollTop = 0;

    if (window.matchMedia('(max-width: 900px)').matches) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function restoreDetailView() {
    if (state.currentPost) renderDetail(state.currentPost);
    else resetDetail();
  }

  function updateEditorHint() {
    if (!state.editing) {
      editorHint.textContent = '';
      return;
    }

    if (state.editing.mode === 'edit') {
      editorHint.textContent = state.editing.path + ' · 保存后自动提交到 GitHub，约 1 分钟后线上更新';
      return;
    }

    const raw = fieldSlug.value.trim();
    const slug = raw ? sanitizeSlug(raw) : '';
    const imported = state.editing.importedFrom
      ? '从 ' + state.editing.importedFrom + ' 导入 · '
      : '';
    const localWarning = state.editing.localImages
      ? ' · 文中含本地图片，请用工具栏「图片」重新插入'
      : '';
    editorHint.textContent = imported + '将保存到 ' + POSTS_DIR + '/' + (slug || '（自动生成文件名）') + '.md · 保存后自动提交到 GitHub' + localWarning;
  }

  function renderEditorPreview() {
    if (!state.editing) {
      editorPreview.textContent = '';
      return;
    }

    const name = state.editing.mode === 'edit'
      ? state.editing.name
      : sanitizeSlug(fieldSlug.value);

    renderMarkdownInto(editorPreview, fieldBody.value, {
      dir: state.editing.dir,
      name
    });
  }

  function schedulePreview() {
    clearTimeout(previewTimer);
    previewTimer = window.setTimeout(renderEditorPreview, 180);
  }

  function markDirty() {
    if (!state.editing) return;
    state.dirty = true;
    if (!editorError.hidden) editorError.hidden = true;
  }

  function coverPreviewSrc(cover) {
    if (!cover) return '';
    if (/^(https?:)?\/\//i.test(cover) || cover.startsWith('data:')) return cover;

    let path = cover;
    if (path.startsWith('/')) path = 'source' + path;
    else path = 'source/' + path;
    return rawUrlFor(path);
  }

  function updateCoverPreview() {
    if (!state.editing) {
      coverPreview.textContent = '';
      coverPreview.classList.add('is-empty');
      return;
    }

    const cover = state.editing.cover || '';
    coverPreview.textContent = '';
    coverPreview.classList.toggle('is-empty', !cover);

    if (!cover) {
      const span = document.createElement('span');
      span.textContent = '未选择 · 使用默认封面';
      coverPreview.appendChild(span);
      coverUrl.value = '';
      return;
    }

    coverUrl.value = cover;
    const image = document.createElement('img');
    image.alt = '封面预览';
    image.src = coverPreviewSrc(cover);
    image.onerror = () => {
      coverPreview.textContent = '封面加载失败';
      coverPreview.classList.add('is-empty');
    };
    coverPreview.appendChild(image);
  }

  function updateGallerySelection() {
    const current = state.editing ? state.editing.cover : '';
    coverGallery.querySelectorAll('.cover-thumb').forEach((button) => {
      button.classList.toggle('is-selected', button.dataset.cover === current);
    });
  }

  function setCover(cover) {
    if (!state.editing) return;
    const next = String(cover || '').trim();
    const changed = next !== (state.editing.cover || '');
    state.editing.cover = next;
    if (changed) markDirty();
    updateCoverPreview();
    updateGallerySelection();
  }

  async function listCoverImages() {
    const dirs = ['source/images/covers', 'source/images'];
    const results = [];
    const seen = new Set();

    for (const dir of dirs) {
      try {
        const entries = await api('/repos/' + OWNER + '/' + REPO + '/contents/' + encodePath(dir) + '?ref=' + BRANCH);
        if (!Array.isArray(entries)) continue;
        entries.forEach((entry) => {
          if (entry.type !== 'file') return;
          if (!/\.(jpe?g|png|webp|gif|svg)$/i.test(entry.name)) return;
          if (seen.has(entry.path)) return;
          seen.add(entry.path);
          results.push(entry);
        });
      } catch (error) {
        if (error.status !== 404) throw error;
      }
    }

    results.sort((a, b) => b.name.localeCompare(a.name));
    return results.slice(0, 60);
  }

  async function toggleCoverGallery() {
    if (!coverGallery.hidden) {
      coverGallery.hidden = true;
      return;
    }

    coverGallery.hidden = false;
    coverGallery.textContent = '正在加载图库…';

    try {
      const entries = await listCoverImages();
      coverGallery.textContent = '';

      if (!entries.length) {
        const empty = document.createElement('div');
        empty.className = 'cover-gallery-empty';
        empty.textContent = '还没有上传过封面，先用「上传封面」吧。';
        coverGallery.appendChild(empty);
        return;
      }

      entries.forEach((entry) => {
        const sitePath = '/' + entry.path.replace(/^source\//, '');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'cover-thumb' + (
          state.editing && state.editing.cover === sitePath ? ' is-selected' : ''
        );
        button.dataset.cover = sitePath;
        button.title = entry.name;

        const image = document.createElement('img');
        image.loading = 'lazy';
        image.src = rawUrlFor(entry.path);
        image.alt = entry.name;

        const label = document.createElement('span');
        label.textContent = entry.name;

        button.appendChild(image);
        button.appendChild(label);
        button.addEventListener('click', () => {
          setCover(sitePath);
          coverGallery.hidden = true;
        });
        coverGallery.appendChild(button);
      });
    } catch (error) {
      coverGallery.textContent = writeErrorText(error);
    }
  }

  async function handleCoverFile(event) {
    const input = event.target;
    const file = input.files && input.files[0];
    input.value = '';
    if (!file || !state.editing || state.uploadingCover) return;

    const editing = state.editing;
    state.uploadingCover = true;
    coverUploadBtn.disabled = true;
    coverUploadBtn.textContent = '上传中…';

    try {
      const result = await uploadImage(file, 'cover');
      if (state.editing !== editing) return;
      setCover(result.sitePath);
      toastMessage('封面已上传，保存文章后生效');
    } catch (error) {
      if (error.status === 401) {
        logout('登录已失效，请重新输入 Token。');
        return;
      }
      toastMessage(writeErrorText(error), 'error');
    } finally {
      state.uploadingCover = false;
      coverUploadBtn.disabled = false;
      coverUploadBtn.textContent = '上传封面';
    }
  }

  function applyCoverUrl() {
    if (!state.editing) return;
    const value = coverUrl.value.trim();

    if (!value) {
      setCover('');
      return;
    }
    if (!/^(https:)?\/\//i.test(value) && !value.startsWith('/')) {
      toastMessage('封面地址需要以 / 开头，或是 https URL。', 'warn');
      return;
    }

    setCover(value);
    toastMessage('封面地址已应用');
  }

  function openNewPost(category) {
    if (state.editing && !maybeDiscardEditor()) return;

    closeEditorState();
    state.editing = {
      mode: 'new',
      path: '',
      name: '',
      dir: POSTS_DIR,
      sha: '',
      draft: false,
      data: {},
      cover: ''
    };
    state.dirty = false;
    state.currentPost = null;
    state.activePath = '';
    updateActiveRow();
    setListFilter(category === '日记' ? 'diary' : 'all');

    editorTitle.textContent = category === '日记' ? '写日记' : '新建文章';
    slugField.hidden = false;
    fieldTitle.value = '';
    fieldSlug.value = '';
    fieldDate.value = nowDateTimeLocal();
    fieldCategories.value = category || '';
    fieldTags.value = '';
    fieldDescription.value = '';
    fieldMathjax.checked = false;
    fieldBody.value = '';
    editorError.hidden = true;
    editorSave.disabled = false;
    editorSave.textContent = '保存';
    coverGallery.hidden = true;
    updateCoverPreview();

    showEditor();
    updateEditorHint();
    renderEditorPreview();
    fieldTitle.focus();
  }

  async function readFileText(file) {
    const buffer = await file.arrayBuffer();
    let text = new TextDecoder('utf-8', { fatal: false }).decode(buffer);

    // 旧的中文 Markdown 可能是 GBK，出现替换字符时尝试按 GBK 再解一次
    if (text.includes('\uFFFD')) {
      try {
        const gbk = new TextDecoder('gbk', { fatal: false }).decode(buffer);
        if (gbk && !gbk.includes('\uFFFD')) text = gbk;
      } catch (_) { /* 浏览器不支持 GBK */ }
    }

    return text.replace(/^\uFEFF/, '');
  }

  function uniqueSlug(base) {
    let baseSlug = sanitizeSlug(base);
    if (!baseSlug) baseSlug = makeTimestampSlug();

    let candidate = baseSlug;
    let index = 2;
    while (state.posts.some((post) => (
      post.path.toLowerCase() === (POSTS_DIR + '/' + candidate + '.md').toLowerCase()
    ))) {
      candidate = baseSlug + '-' + index;
      index += 1;
    }
    return candidate;
  }

  async function handleImportFile(event) {
    const input = event.target;
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;

    if (state.editing && !maybeDiscardEditor()) return;

    let raw;
    try {
      raw = await readFileText(file);
    } catch (error) {
      toastMessage('读取文件失败：' + error.message, 'error');
      return;
    }

    const parsed = parseFrontMatter(raw);
    const data = { ...(parsed.data || {}) };
    const wasDraft = data.published === false;
    delete data.published;

    const baseName = file.name.replace(/\.(md|markdown|txt)$/i, '').trim();
    const title = String(data.title || baseName || '未命名文章');
    const slug = uniqueSlug(baseName || title);
    const writtenDate = rawDate(parsed.frontMatterText);
    const dateText = writtenDate || formatDate(data.date);
    const body = parsed.body;
    const localImagePattern = /!\[[^\]]*\]\((?!https?:|\/\/|\/)[^)]+\.(?:png|jpe?g|gif|webp|svg)(?:\?[^)]*)?\)/i;
    const hasLocalImages = localImagePattern.test(body);

    closeEditorState();
    state.editing = {
      mode: 'new',
      path: '',
      name: '',
      dir: POSTS_DIR,
      sha: '',
      draft: false,
      data,
      importedFrom: file.name,
      cover: typeof data.cover === 'string' ? data.cover : '',
      localImages: hasLocalImages
    };
    state.dirty = true;
    state.currentPost = null;
    state.activePath = '';
    updateActiveRow();

    editorTitle.textContent = '导入文章';
    slugField.hidden = false;
    fieldTitle.value = title;
    fieldSlug.value = slug;
    fieldDate.value = toDateTimeLocal(dateText);
    fieldCategories.value = normalizeList(data.categories).join(', ');
    fieldTags.value = normalizeList(data.tags).join(', ');
    fieldDescription.value = typeof data.description === 'string' ? data.description : '';
    fieldMathjax.checked = Boolean(data.mathjax);
    fieldBody.value = body;
    editorError.hidden = true;
    editorSave.disabled = false;
    editorSave.textContent = '保存';
    coverGallery.hidden = true;
    updateCoverPreview();

    showEditor();
    updateEditorHint();
    renderEditorPreview();
    fieldTitle.focus();

    let message = '已导入 ' + file.name + '，请检查后保存';
    if (wasDraft) message += '；已移除 published: false，按正式文章处理';
    if (hasLocalImages) {
      message += '；文中含本地图片，导入不会上传，请用工具栏「图片」重新插入';
    }
    toastMessage(message, (wasDraft || hasLocalImages) ? 'warn' : '');
  }

  function openEditPost(post) {
    if (!post) return;
    if (state.editing && !maybeDiscardEditor()) return;

    closeEditorState();
    state.editing = {
      mode: 'edit',
      path: post.path,
      name: post.name,
      dir: post.dir,
      sha: post.sha,
      draft: post.draft,
      data: post.data || {},
      cover: post.data && typeof post.data.cover === 'string' ? post.data.cover : ''
    };
    state.dirty = false;
    state.activePath = post.path;
    state.currentPost = post;
    updateActiveRow();

    const diary = isDiaryPost(post);
    editorTitle.textContent = diary ? '编辑日记' : (post.draft ? '编辑草稿' : '编辑文章');
    slugField.hidden = true;
    fieldTitle.value = post.title;
    fieldSlug.value = post.name;
    fieldDate.value = toDateTimeLocal(post.dateText);
    fieldCategories.value = post.categories.join(', ');
    fieldTags.value = post.tags.join(', ');
    fieldDescription.value = post.description;
    fieldMathjax.checked = Boolean(post.data && post.data.mathjax);
    fieldBody.value = post.body;
    editorError.hidden = true;
    editorSave.disabled = false;
    editorSave.textContent = '保存';
    coverGallery.hidden = true;
    updateCoverPreview();

    showEditor();
    updateEditorHint();
    renderEditorPreview();
    fieldTitle.focus();
  }

  function cancelEditor() {
    if (!maybeDiscardEditor()) return;
    closeEditorState();
    restoreDetailView();
  }

  function buildEditorPayload() {
    if (!state.editing) return null;

    const fail = (message, focus) => {
      editorError.textContent = message;
      editorError.hidden = false;
      if (focus) focus.focus();
      return null;
    };

    const title = fieldTitle.value.trim();
    if (!title) return fail('标题不能为空。', fieldTitle);

    const dateValue = fieldDate.value || nowDateTimeLocal();
    fieldDate.value = dateValue;

    let path;
    let name;
    let draft;
    if (state.editing.mode === 'edit') {
      path = state.editing.path;
      name = state.editing.name;
      draft = state.editing.draft;
    } else {
      let slug = sanitizeSlug(fieldSlug.value);
      if (!slug) slug = makeTimestampSlug();
      fieldSlug.value = slug;
      path = POSTS_DIR + '/' + slug + '.md';
      name = slug;
      draft = false;

      if (state.posts.some((post) => post.path.toLowerCase() === path.toLowerCase())) {
        return fail('文件名「' + slug + '」已存在，请换一个。', fieldSlug);
      }
    }

    const categories = normalizeList(fieldCategories.value);
    const tags = normalizeList(fieldTags.value);
    const description = fieldDescription.value.trim();
    const mathjax = fieldMathjax.checked;

    const base = state.editing.data && typeof state.editing.data === 'object'
      ? state.editing.data
      : {};
    const data = { ...base, title, date: frontMatterDate(dateValue) };
    if (categories.length) data.categories = categories;
    else delete data.categories;
    if (tags.length) data.tags = tags;
    else delete data.tags;
    if (description) data.description = description;
    else delete data.description;
    if (mathjax) data.mathjax = true;
    else delete data.mathjax;

    const cover = state.editing.cover ? String(state.editing.cover).trim() : '';
    if (cover) data.cover = cover;
    else delete data.cover;

    let yamlText = window.jsyaml.dump(data, {
      lineWidth: -1,
      noRefs: true,
      sortKeys: false
    });
    yamlText = yamlText.replace(/^date:\s*(['"])(.+?)\1\s*$/m, 'date: $2');
    if (!yamlText.endsWith('\n')) yamlText += '\n';

    const body = fieldBody.value.replace(/^\s*\n/, '').replace(/\s+$/, '');
    const content = '---\n' + yamlText + '---\n' + (body ? '\n' + body + '\n' : '');

    return {
      path,
      name,
      draft,
      title,
      content,
      message: (state.editing.mode === 'edit' ? 'post: update "' : 'post: create "') + title + '"'
    };
  }

  async function saveEditor() {
    if (state.saving || !state.editing) return;
    if (state.uploadingCover || state.uploadingImage) {
      toastMessage('图片还在上传，请稍等。');
      return;
    }

    editorError.hidden = true;
    let payload;
    try {
      payload = buildEditorPayload();
    } catch (error) {
      editorError.textContent = '生成 front-matter 失败：' + error.message;
      editorError.hidden = false;
      return;
    }
    if (!payload) return;

    state.saving = true;
    editorSave.disabled = true;
    editorSave.textContent = '保存中…';

    try {
      const body = {
        message: payload.message,
        content: encodeBase64Utf8(payload.content),
        branch: BRANCH
      };
      if (state.editing.mode === 'edit') body.sha = state.editing.sha;

      await api('/repos/' + OWNER + '/' + REPO + '/contents/' + encodePath(payload.path), {
        method: 'PUT',
        body: JSON.stringify(body)
      });

      state.editing = null;
      state.dirty = false;
      editor.hidden = true;
      setEditingLayout(false);
      detail.hidden = true;
      detailEmpty.hidden = false;
      state.activePath = payload.path;

      toastMessage('已提交到 GitHub，约 1 分钟后线上更新');
      await loadPosts();
    } catch (error) {
      if (error.status === 401) {
        logout('登录已失效，请重新输入 Token。');
        return;
      }
      editorError.textContent = writeErrorText(error);
      editorError.hidden = false;
    } finally {
      state.saving = false;
      editorSave.disabled = false;
      editorSave.textContent = '保存';
    }
  }

  async function deleteCurrentPost() {
    const post = state.currentPost || state.posts.find((item) => item.path === state.activePath);
    if (!post) return;
    if (!window.confirm('确定删除《' + post.title + '》吗？删除也会提交到 GitHub。')) return;

    deletePostBtn.disabled = true;
    try {
      await api('/repos/' + OWNER + '/' + REPO + '/contents/' + encodePath(post.path), {
        method: 'DELETE',
        body: JSON.stringify({
          message: 'post: delete "' + post.title + '"',
          sha: post.sha,
          branch: BRANCH
        })
      });

      state.currentPost = null;
      state.activePath = '';
      resetDetail();
      toastMessage('已删除，约 1 分钟后线上更新');
      await loadPosts();
    } catch (error) {
      if (error.status === 401) {
        logout('登录已失效，请重新输入 Token。');
        return;
      }
      toastMessage(writeErrorText(error), 'error');
    } finally {
      deletePostBtn.disabled = false;
    }
  }

  function insertAtCursor(text) {
    if (!state.editing) return;

    const start = fieldBody.selectionStart;
    const end = fieldBody.selectionEnd;
    fieldBody.value = fieldBody.value.slice(0, start) + text + fieldBody.value.slice(end);
    fieldBody.focus();
    const position = start + text.length;
    fieldBody.selectionStart = position;
    fieldBody.selectionEnd = position;
    fieldBody.dispatchEvent(new Event('input', { bubbles: true }));
  }

  async function handleBodyImageFile(event) {
    const input = event.target;
    const file = input.files && input.files[0];
    input.value = '';
    if (!file || !state.editing || state.uploadingImage) return;

    const editing = state.editing;
    state.uploadingImage = true;
    toastMessage('正在上传图片…');

    try {
      const result = await uploadImage(file, 'body');
      if (state.editing !== editing) return;

      const alt = safeFileName(file.name).replace(/\.[^.]+$/, '') || '图片';
      insertAtCursor('![' + alt + '](' + result.sitePath + ')\n');
      toastMessage('图片已上传并插入');
    } catch (error) {
      if (error.status === 401) {
        logout('登录已失效，请重新输入 Token。');
        return;
      }
      toastMessage(writeErrorText(error), 'error');
    } finally {
      state.uploadingImage = false;
    }
  }

  function avatarPreviewSrc(path) {
    if (!path) return '/img/avatar.svg';
    if (/^(https?:)?\/\//i.test(path) || path.startsWith('data:')) return path;
    if (path.startsWith('/images/')) return rawUrlFor('source' + path);
    return path;
  }

  function updateAvatarDisplays() {
    const src = avatarPreviewSrc(state.avatarPath);
    document.querySelectorAll('.admin-avatar').forEach((image) => {
      image.src = src;
    });
  }

  async function loadAvatar() {
    try {
      const data = await api('/repos/' + OWNER + '/' + REPO + '/contents/_config.butterfly.yml?ref=' + BRANCH);
      const text = decodeBase64(data.content || '');
      const config = window.jsyaml.load(text) || {};
      const img = config.avatar && config.avatar.img;
      state.avatarPath = typeof img === 'string' && img ? img : '/img/avatar.svg';
    } catch (_) {
      state.avatarPath = '/img/avatar.svg';
    }
    updateAvatarDisplays();
  }

  async function prepareAvatar(file) {
    const isImage = (file.type && file.type.startsWith('image/'))
      || /\.(jpe?g|png|webp|gif|svg)$/i.test(file.name || '');
    if (!isImage) throw new Error('请选择图片文件');
    if (file.size > 10 * 1024 * 1024) throw new Error('头像图片超过 10MB');

    const url = URL.createObjectURL(file);
    try {
      const image = await loadImage(url);
      const width = image.naturalWidth || image.width;
      const height = image.naturalHeight || image.height;
      if (!width || !height) throw new Error('头像图片无法读取');

      const side = Math.min(width, height);
      const sx = (width - side) / 2;
      const sy = (height - side) / 2;

      const canvas = document.createElement('canvas');
      canvas.width = 400;
      canvas.height = 400;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('无法处理头像图片');
      context.drawImage(image, sx, sy, side, side, 0, 0, 400, 400);

      let blob = await canvasToBlob(canvas, 'image/webp', 0.9);
      let ext = 'webp';
      if (!blob || blob.type !== 'image/webp') {
        blob = await canvasToBlob(canvas, 'image/png');
        ext = 'png';
      }
      if (!blob) throw new Error('头像处理失败');
      return { blob, ext };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function uploadAvatar(file) {
    const prepared = await prepareAvatar(file);
    const filename = 'avatar-' + Date.now() + '.' + prepared.ext;
    const repoPath = 'source/images/avatar/' + filename;
    const content = await blobToBase64(prepared.blob);

    await api('/repos/' + OWNER + '/' + REPO + '/contents/' + encodePath(repoPath), {
      method: 'PUT',
      body: JSON.stringify({
        message: 'avatar: ' + filename,
        content,
        branch: BRANCH
      })
    });

    return {
      repoPath,
      sitePath: '/images/avatar/' + filename,
      rawUrl: rawUrlFor(repoPath)
    };
  }

  function replaceAvatarInConfig(text, sitePath) {
    const lines = text.split(/\r?\n/);
    let inAvatar = false;

    for (let i = 0; i < lines.length; i += 1) {
      if (/^avatar:\s*$/.test(lines[i])) {
        inAvatar = true;
        continue;
      }
      if (!inAvatar) continue;
      if (/^\S/.test(lines[i])) break;
      if (/^\s+img:\s*/.test(lines[i])) {
        lines[i] = lines[i].replace(/^(\s+img:\s*).*$/, '$1' + sitePath);
        return lines.join('\n');
      }
    }
    return null;
  }

  async function updateAvatarConfig(sitePath) {
    const data = await api('/repos/' + OWNER + '/' + REPO + '/contents/_config.butterfly.yml?ref=' + BRANCH);
    const text = decodeBase64(data.content || '');
    const next = replaceAvatarInConfig(text, sitePath);
    if (!next) throw new Error('没有在 _config.butterfly.yml 里找到 avatar.img');

    await api('/repos/' + OWNER + '/' + REPO + '/contents/_config.butterfly.yml', {
      method: 'PUT',
      body: JSON.stringify({
        message: 'avatar: update',
        content: encodeBase64Utf8(next),
        sha: data.sha,
        branch: BRANCH
      })
    });
  }

  async function handleAvatarFile(event) {
    const input = event.target;
    const file = input.files && input.files[0];
    input.value = '';
    if (!file || state.uploadingAvatar) return;

    state.uploadingAvatar = true;
    avatarUploadBtn.disabled = true;
    avatarUploadBtn.textContent = '上传中…';
    avatarStatus.hidden = true;
    avatarStatus.classList.remove('is-error');

    try {
      const result = await uploadAvatar(file);
      await updateAvatarConfig(result.sitePath);
      state.avatarPath = result.sitePath;
      updateAvatarDisplays();
      avatarStatus.textContent = '头像已更新，约 1 分钟后生效';
      avatarStatus.hidden = false;
      toastMessage('头像已更新，约 1 分钟后生效');
    } catch (error) {
      if (error.status === 401) {
        logout('登录已失效，请重新输入 Token。');
        return;
      }
      avatarStatus.textContent = writeErrorText(error);
      avatarStatus.classList.add('is-error');
      avatarStatus.hidden = false;
    } finally {
      state.uploadingAvatar = false;
      avatarUploadBtn.disabled = false;
      avatarUploadBtn.textContent = '上传新头像';
    }
  }

  function openAvatarModal() {
    avatarModal.hidden = false;
    avatarStatus.hidden = true;
    avatarStatus.classList.remove('is-error');
    updateAvatarDisplays();
  }

  function closeAvatarModal() {
    avatarModal.hidden = true;
  }

  function insertMarkdown(kind) {
    if (!state.editing) return;

    const start = fieldBody.selectionStart;
    const end = fieldBody.selectionEnd;
    const selected = fieldBody.value.slice(start, end);
    let before = '';
    let after = '';
    let placeholder = '';

    switch (kind) {
      case 'bold':
        before = '**'; after = '**'; placeholder = '加粗文字';
        break;
      case 'italic':
        before = '*'; after = '*'; placeholder = '斜体文字';
        break;
      case 'heading':
        before = '## '; placeholder = '小标题';
        break;
      case 'code':
        before = '`'; after = '`'; placeholder = 'code';
        break;
      case 'codeblock':
        before = '```\n'; after = '\n```'; placeholder = 'code';
        break;
      case 'link':
        before = '['; after = '](https://)'; placeholder = '链接文字';
        break;
      case 'quote':
        before = '> '; placeholder = '引用内容';
        break;
      default:
        return;
    }

    const text = selected || placeholder;
    fieldBody.value = fieldBody.value.slice(0, start) + before + text + after + fieldBody.value.slice(end);
    fieldBody.focus();
    fieldBody.selectionStart = start + before.length;
    fieldBody.selectionEnd = start + before.length + text.length;
    fieldBody.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // ---------- 友链 ----------

  function setLinkStatus(text, isError = false) {
    linkStatus.textContent = text || '';
    linkStatus.classList.toggle('is-error', Boolean(isError));
  }

  function setLinkModalStatus(text, isError = false) {
    linkModalStatus.textContent = text || '';
    linkModalStatus.hidden = !text;
    linkModalStatus.classList.toggle('is-error', Boolean(isError));
  }

  function resetLinksState() {
    state.links = [];
    state.linksSha = '';
    state.linksLoaded = false;
    state.linksLoading = false;
    state.linksSaving = false;
    state.linkGroupIndex = -1;
    state.linkModalMode = '';
    state.linkEditingIndex = -1;
    state.uploadingLinkAvatar = false;
    state.view = 'posts';
    if (postsLayout) postsLayout.hidden = false;
    if (linksLayout) linksLayout.hidden = true;
    linkGroupList.textContent = '';
    linkList.textContent = '';
    linkStatus.textContent = '';
    linkStatus.classList.remove('is-error');
    linkGroupView.hidden = true;
    linkEmpty.hidden = false;
    closeLinkModal();
    document.querySelectorAll('.view-switch button').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.view === 'posts');
    });
  }

  function switchAdminView(view) {
    const target = view === 'links' ? 'links' : 'posts';
    if (state.view === target) return;
    // 切走文章编辑前先确认，避免未保存的修改被静默丢弃
    if (state.editing && !maybeDiscardEditor()) return;

    state.view = target;
    postsLayout.hidden = target !== 'posts';
    linksLayout.hidden = target !== 'links';
    document.querySelectorAll('.view-switch button').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.view === target);
    });

    if (target !== 'links') return;
    if (!state.linksLoaded) loadLinks();
    else {
      renderLinkGroups();
      renderLinkGroupDetail();
    }
  }

  async function readLinkFile() {
    try {
      const data = await api(
        '/repos/' + OWNER + '/' + REPO + '/contents/' + encodePath(LINKS_PATH) + '?ref=' + BRANCH
      );
      return { text: decodeBase64(data.content || ''), sha: data.sha };
    } catch (error) {
      // 文件还不存在：第一次保存时创建
      if (error.status === 404) return { text: '', sha: '' };
      throw error;
    }
  }

  function parseLinkData(text) {
    if (!text || !text.trim()) return [];
    let data;
    try {
      data = window.jsyaml.load(text);
    } catch (error) {
      throw new Error('link.yml 解析失败：' + (error.message || '格式不正确'));
    }
    if (!Array.isArray(data)) return [];

    return data
      .filter((group) => group && typeof group === 'object')
      .map((group) => ({
        class_name: typeof group.class_name === 'string' ? group.class_name : '',
        class_desc: typeof group.class_desc === 'string' ? group.class_desc : '',
        link_list: (Array.isArray(group.link_list) ? group.link_list : [])
          .filter((item) => item && typeof item === 'object')
          .map((item) => ({
            name: typeof item.name === 'string' ? item.name : '',
            link: typeof item.link === 'string' ? item.link : '',
            avatar: typeof item.avatar === 'string' ? item.avatar : '',
            descr: typeof item.descr === 'string' ? item.descr : ''
          }))
      }));
  }

  function serializeLinkData() {
    const groups = state.links.map((group) => {
      const entry = {};
      if (group.class_name) entry.class_name = group.class_name;
      if (group.class_desc) entry.class_desc = group.class_desc;
      entry.link_list = group.link_list.map((item) => {
        const link = { name: item.name, link: item.link };
        if (item.avatar) link.avatar = item.avatar;
        if (item.descr) link.descr = item.descr;
        return link;
      });
      return entry;
    });
    return window.jsyaml.dump(groups, { lineWidth: -1, noRefs: true, sortKeys: false });
  }

  async function saveLinkFile(message) {
    // 每次保存前重新读取，拿到最新 sha，降低 409 的概率
    const file = await readLinkFile();
    const body = {
      message,
      content: encodeBase64Utf8(serializeLinkData()),
      branch: BRANCH
    };
    if (file.sha) body.sha = file.sha;

    const result = await api('/repos/' + OWNER + '/' + REPO + '/contents/' + encodePath(LINKS_PATH), {
      method: 'PUT',
      body: JSON.stringify(body)
    });
    state.linksSha = result && result.content ? result.content.sha : '';
  }

  async function loadLinks(force = false) {
    if (state.linksLoading) return;
    if (state.linksLoaded && !force) {
      renderLinkGroups();
      renderLinkGroupDetail();
      return;
    }

    state.linksLoading = true;
    setLinkStatus('加载中…');
    try {
      const file = await readLinkFile();
      state.links = parseLinkData(file.text);
      state.linksSha = file.sha;
      state.linksLoaded = true;
      if (state.linkGroupIndex >= state.links.length) state.linkGroupIndex = -1;
      if (state.linkGroupIndex < 0 && state.links.length) state.linkGroupIndex = 0;
      renderLinkGroups();
      renderLinkGroupDetail();
      setLinkStatus(state.links.length ? '' : '还没有分组，点「新建分组」开始');
    } catch (error) {
      if (error.status === 401) {
        logout('登录已失效，请重新输入 Token。');
        return;
      }
      setLinkStatus(errorText(error), true);
    } finally {
      state.linksLoading = false;
    }
  }

  async function commitLinks(message, successText) {
    if (state.linksSaving) return { ok: false, error: null };
    state.linksSaving = true;
    try {
      await saveLinkFile(message);
      state.linksLoaded = true;
      renderLinkGroups();
      renderLinkGroupDetail();
      setLinkStatus('');
      toastMessage(successText);
      return { ok: true };
    } catch (error) {
      if (error.status === 401) {
        logout('登录已失效，请重新输入 Token。');
        return { ok: false, error: null };
      }
      return { ok: false, error };
    } finally {
      state.linksSaving = false;
    }
  }

  function linkCommitError(error) {
    if (error.status === 409) return '文件已被其他人修改，请点「刷新」后重试。';
    return writeErrorText(error);
  }

  function renderLinkGroups() {
    linkGroupList.textContent = '';
    if (!state.links.length) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = '还没有友链分组';
      linkGroupList.appendChild(empty);
      return;
    }

    state.links.forEach((group, index) => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'post-row' + (index === state.linkGroupIndex ? ' is-active' : '');
      row.dataset.groupIndex = String(index);

      const top = document.createElement('span');
      top.className = 'post-row-top';
      const title = document.createElement('span');
      title.className = 'post-row-title';
      title.textContent = group.class_name || '未命名分组';
      const badge = document.createElement('span');
      badge.className = 'diary-badge';
      badge.textContent = String(group.link_list.length);
      top.append(title, badge);

      const meta = document.createElement('span');
      meta.className = 'post-row-meta';
      meta.textContent = group.class_desc || '暂无说明';

      row.append(top, meta);
      row.addEventListener('click', () => selectLinkGroup(index));
      linkGroupList.appendChild(row);
    });
  }

  function renderLinkGroupDetail() {
    const group = state.links[state.linkGroupIndex];
    if (!group) {
      linkGroupView.hidden = true;
      linkEmpty.hidden = false;
      return;
    }

    linkEmpty.hidden = true;
    linkGroupView.hidden = false;
    linkGroupTitle.textContent = group.class_name || '未命名分组';
    linkGroupDescText.textContent = group.class_desc || '';
    linkGroupDescText.hidden = !group.class_desc;
    renderLinkRows(group);
  }

  // 渲染时再校验一次：数据可能来自手工编辑的 YAML
  function safeLinkHref(value) {
    const url = typeof value === 'string' ? value.trim() : '';
    if (/^https?:\/\//i.test(url) && !/[\s"'<>()\\`]/.test(url)) return url;
    return '';
  }

  function safeAvatarSrc(value) {
    const url = typeof value === 'string' ? value.trim() : '';
    if (!url || /[\s"'<>()\\`]/.test(url)) return '';
    if (/^https?:\/\//i.test(url)) return url;
    if (url.startsWith('/') && !url.startsWith('//')) return url;
    return '';
  }

  function renderLinkRows(group) {
    linkList.textContent = '';
    if (!group.link_list.length) {
      const empty = document.createElement('div');
      empty.className = 'link-list-empty';
      empty.textContent = '这个分组还没有友链';
      linkList.appendChild(empty);
      return;
    }

    group.link_list.forEach((item, index) => {
      const row = document.createElement('div');
      row.className = 'link-row';

      const avatar = document.createElement('img');
      avatar.className = 'link-row-avatar';
      avatar.alt = '';
      avatar.loading = 'lazy';
      avatar.src = safeAvatarSrc(item.avatar) || '/img/friend_404.gif';
      avatar.addEventListener('error', () => {
        avatar.src = '/img/friend_404.gif';
      }, { once: true });

      const body = document.createElement('div');
      body.className = 'link-row-body';

      const name = document.createElement('div');
      name.className = 'link-row-name';
      name.textContent = item.name || '未命名';

      const href = safeLinkHref(item.link);
      const url = document.createElement(href ? 'a' : 'span');
      url.className = 'link-row-url';
      url.textContent = item.link || '';
      if (href) {
        url.href = href;
        url.target = '_blank';
        url.rel = 'noopener noreferrer';
      }

      const descr = document.createElement('div');
      descr.className = 'link-row-descr';
      descr.textContent = item.descr || '';

      body.append(name, url, descr);

      const actions = document.createElement('div');
      actions.className = 'link-row-actions';
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'ghost-btn small';
      editBtn.textContent = '编辑';
      editBtn.addEventListener('click', () => openLinkModal('link', index));
      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'ghost-btn small danger';
      deleteBtn.textContent = '删除';
      deleteBtn.addEventListener('click', () => deleteLink(index));
      actions.append(editBtn, deleteBtn);

      row.append(avatar, body, actions);
      linkList.appendChild(row);
    });
  }

  function selectLinkGroup(index) {
    state.linkGroupIndex = index;
    renderLinkGroups();
    renderLinkGroupDetail();
  }

  function setLinkAvatarPreview(src) {
    linkAvatarPreview.textContent = '';
    linkAvatarPreview.classList.toggle('is-empty', !src);
    if (!src) {
      const span = document.createElement('span');
      span.textContent = '未选择';
      linkAvatarPreview.appendChild(span);
      return;
    }
    const image = document.createElement('img');
    image.alt = '';
    image.src = src;
    linkAvatarPreview.appendChild(image);
  }

  function openLinkModal(mode, index = -1) {
    if (mode === 'link' && !state.links[state.linkGroupIndex]) {
      toastMessage('先选择一个分组', 'warn');
      return;
    }

    state.linkModalMode = mode;
    state.linkEditingIndex = index;

    const isLink = mode === 'link';
    if (isLink) {
      linkModalTitle.textContent = index >= 0 ? '编辑友链' : '添加友链';
    } else {
      linkModalTitle.textContent = index >= 0 ? '编辑分组' : '新建分组';
    }

    document.querySelectorAll('[data-link-field]').forEach((element) => {
      element.hidden = !isLink;
    });
    document.querySelectorAll('[data-group-field]').forEach((element) => {
      element.hidden = isLink;
    });

    setLinkModalStatus('');

    if (isLink) {
      const group = state.links[state.linkGroupIndex];
      const item = index >= 0 ? group.link_list[index] : null;
      linkName.value = item ? item.name : '';
      linkUrl.value = item ? item.link : '';
      linkDescr.value = item ? item.descr : '';
      linkAvatarUrl.value = item ? item.avatar : '';
      setLinkAvatarPreview(item ? safeAvatarSrc(item.avatar) : '');
    } else {
      const group = index >= 0 ? state.links[index] : null;
      linkGroupName.value = group ? group.class_name : '';
      linkGroupDescInput.value = group ? group.class_desc : '';
    }

    linkModal.hidden = false;
    window.setTimeout(() => {
      (isLink ? linkName : linkGroupName).focus();
    }, 30);
  }

  function closeLinkModal() {
    linkModal.hidden = true;
    state.linkModalMode = '';
    state.linkEditingIndex = -1;
  }

  function textFieldError(value, label, max) {
    if (!value) return '请填写' + label;
    if (value.length > max) return label + '不能超过 ' + max + ' 个字符';
    if (/[<>"'`\\]/.test(value)) return label + '里不能有 < > " \' ` \\ 这些字符';
    return '';
  }

  function urlFieldError(value) {
    if (!value) return '请填写链接';
    if (value.length > 500) return '链接太长了';
    if (!/^https?:\/\//i.test(value)) return '链接必须以 http:// 或 https:// 开头';
    if (/[\s"'<>()\\`]/.test(value)) return '链接里不能有空格、引号、括号、尖括号';
    return '';
  }

  function avatarFieldError(value) {
    if (!value) return '';
    if (value.length > 500) return '头像地址太长了';
    const isHttp = /^https?:\/\//i.test(value);
    const isSitePath = value.startsWith('/') && !value.startsWith('//');
    if (!isHttp && !isSitePath) return '头像要填 http(s) 链接，或以 / 开头的站内路径';
    if (/[\s"'<>()\\`]/.test(value)) return '头像地址里不能有空格、引号、括号、尖括号';
    return '';
  }

  async function submitLinkModal() {
    if (state.linksSaving) return;

    if (state.linkModalMode === 'group') {
      const name = linkGroupName.value.trim();
      const desc = linkGroupDescInput.value.trim();
      const error = textFieldError(name, '分组名称', 40);
      if (error) {
        setLinkModalStatus(error, true);
        return;
      }
      if (desc.length > 120) {
        setLinkModalStatus('分组说明不能超过 120 个字符', true);
        return;
      }

      const targetIndex = state.linkEditingIndex;
      const previousIndex = state.linkGroupIndex;
      const snapshot = JSON.parse(JSON.stringify(state.links));

      if (targetIndex >= 0 && state.links[targetIndex]) {
        state.links[targetIndex].class_name = name;
        state.links[targetIndex].class_desc = desc;
      } else {
        state.links.push({ class_name: name, class_desc: desc, link_list: [] });
        state.linkGroupIndex = state.links.length - 1;
      }

      const result = await commitLinks(
        'link: group "' + name + '"',
        targetIndex >= 0 ? '分组已保存' : '分组已创建'
      );
      if (result.ok) {
        closeLinkModal();
        return;
      }

      state.links = snapshot;
      state.linkGroupIndex = previousIndex;
      renderLinkGroups();
      renderLinkGroupDetail();
      if (result.error) setLinkModalStatus(linkCommitError(result.error), true);
      return;
    }

    const group = state.links[state.linkGroupIndex];
    if (!group) {
      setLinkModalStatus('分组不存在，请关闭弹窗后刷新', true);
      return;
    }

    const name = linkName.value.trim();
    const link = linkUrl.value.trim();
    const avatar = linkAvatarUrl.value.trim();
    const descr = linkDescr.value.trim();

    const error = textFieldError(name, '名称', 60)
      || urlFieldError(link)
      || avatarFieldError(avatar);
    if (error) {
      setLinkModalStatus(error, true);
      return;
    }
    if (descr.length > 120) {
      setLinkModalStatus('描述不能超过 120 个字符', true);
      return;
    }

    const entry = { name, link, avatar, descr };
    const targetIndex = state.linkEditingIndex;
    const snapshot = group.link_list.slice();

    if (targetIndex >= 0 && group.link_list[targetIndex]) {
      group.link_list[targetIndex] = entry;
    } else {
      group.link_list.push(entry);
    }

    const result = await commitLinks(
      'link: ' + (targetIndex >= 0 ? 'update' : 'add') + ' "' + name + '"',
      targetIndex >= 0 ? '友链已保存' : '友链已添加'
    );
    if (result.ok) {
      closeLinkModal();
      return;
    }

    group.link_list = snapshot;
    renderLinkGroupDetail();
    if (result.error) setLinkModalStatus(linkCommitError(result.error), true);
  }

  async function deleteLink(index) {
    const group = state.links[state.linkGroupIndex];
    if (!group) return;
    const item = group.link_list[index];
    if (!item) return;
    if (!window.confirm('确定删除友链「' + item.name + '」吗？')) return;

    const snapshot = group.link_list.slice();
    group.link_list.splice(index, 1);

    const result = await commitLinks('link: delete "' + item.name + '"', '友链已删除');
    if (result.ok) return;

    group.link_list = snapshot;
    renderLinkGroupDetail();
    if (result.error) toastMessage(linkCommitError(result.error), 'error');
  }

  async function deleteLinkGroup() {
    const index = state.linkGroupIndex;
    const group = state.links[index];
    if (!group) return;

    const label = group.class_name || '未命名分组';
    if (!window.confirm('确定删除分组「' + label + '」及其 ' + group.link_list.length + ' 条友链吗？')) return;

    const snapshot = state.links.slice();
    state.links.splice(index, 1);
    state.linkGroupIndex = state.links.length ? Math.min(index, state.links.length - 1) : -1;

    const result = await commitLinks('link: group delete "' + label + '"', '分组已删除');
    if (result.ok) return;

    state.links = snapshot;
    state.linkGroupIndex = index;
    renderLinkGroups();
    renderLinkGroupDetail();
    if (result.error) toastMessage(linkCommitError(result.error), 'error');
  }

  async function prepareLinkAvatar(file) {
    const isImage = (file.type && file.type.startsWith('image/'))
      || /\.(jpe?g|png|webp|gif|svg)$/i.test(file.name || '');
    if (!isImage) throw new Error('请选择图片文件');
    if (file.size > 5 * 1024 * 1024) throw new Error('头像图片超过 5MB');

    const url = URL.createObjectURL(file);
    try {
      const image = await loadImage(url);
      const width = image.naturalWidth || image.width;
      const height = image.naturalHeight || image.height;
      if (!width || !height) throw new Error('图片无法读取');

      const side = Math.min(width, height);
      // 友链卡片会把图放大到约 250×156，高分辨率屏幕上需要 2~3 倍像素。
      // 用小图强制放大只会更糊，所以最多输出 720，原图更小就保持原尺寸。
      const target = Math.min(720, Math.round(side));

      const canvas = document.createElement('canvas');
      canvas.width = target;
      canvas.height = target;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('无法处理图片');
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.drawImage(
        image,
        (width - side) / 2, (height - side) / 2, side, side,
        0, 0, target, target
      );

      let blob = await canvasToBlob(canvas, 'image/webp', 0.92);
      let ext = 'webp';
      if (!blob || blob.type !== 'image/webp') {
        blob = await canvasToBlob(canvas, 'image/png');
        ext = 'png';
      }
      if (!blob) throw new Error('图片处理失败');
      return { blob, ext };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function uploadLinkAvatar(file) {
    const prepared = await prepareLinkAvatar(file);
    const filename = 'link-' + Date.now() + '.' + prepared.ext;
    const repoPath = LINKS_IMAGE_DIR + '/' + filename;
    const content = await blobToBase64(prepared.blob);

    await api('/repos/' + OWNER + '/' + REPO + '/contents/' + encodePath(repoPath), {
      method: 'PUT',
      body: JSON.stringify({
        message: 'link: ' + filename,
        content,
        branch: BRANCH
      })
    });

    return { sitePath: '/' + repoPath.replace(/^source\//, '') };
  }

  async function handleLinkAvatarFile(event) {
    const input = event.target;
    const file = input.files && input.files[0];
    input.value = '';
    if (!file || state.uploadingLinkAvatar) return;

    state.uploadingLinkAvatar = true;
    linkAvatarUpload.disabled = true;
    linkAvatarUpload.textContent = '上传中…';

    try {
      const result = await uploadLinkAvatar(file);
      linkAvatarUrl.value = result.sitePath;
      setLinkAvatarPreview(result.sitePath);
      toastMessage('头像已上传，保存后生效');
    } catch (error) {
      if (error.status === 401) {
        logout('登录已失效，请重新输入 Token。');
        return;
      }
      setLinkModalStatus(writeErrorText(error), true);
    } finally {
      state.uploadingLinkAvatar = false;
      linkAvatarUpload.disabled = false;
      linkAvatarUpload.textContent = '上传图片';
    }
  }

  // ---------- 事件 ----------

  function bindEvents() {
    loginForm.addEventListener('submit', handleLogin);
    oauthBtn.addEventListener('click', handleOAuthLogin);
    window.addEventListener('message', handleOAuthMessage);

    toggleTokenBtn.addEventListener('click', () => {
      const visible = tokenInput.type === 'text';
      tokenInput.type = visible ? 'password' : 'text';
      toggleTokenBtn.textContent = visible ? '显示' : '隐藏';
      toggleTokenBtn.setAttribute('aria-pressed', visible ? 'false' : 'true');
      tokenInput.focus();
    });

    refreshBtn.addEventListener('click', () => loadPosts());
    newPostBtn.addEventListener('click', () => openNewPost());
    newDiaryBtn.addEventListener('click', () => openNewPost('日记'));
    document.querySelectorAll('.list-filter button').forEach((button) => {
      button.addEventListener('click', () => setListFilter(button.dataset.filter));
    });
    importPostBtn.addEventListener('click', () => {
      importFileInput.value = '';
      importFileInput.click();
    });
    importFileInput.addEventListener('change', handleImportFile);
    editPostBtn.addEventListener('click', () => {
      if (state.currentPost) openEditPost(state.currentPost);
    });
    deletePostBtn.addEventListener('click', deleteCurrentPost);
    editorSave.addEventListener('click', saveEditor);
    editorCancel.addEventListener('click', cancelEditor);

    coverUploadBtn.addEventListener('click', () => {
      coverFile.value = '';
      coverFile.click();
    });
    coverFile.addEventListener('change', handleCoverFile);
    coverGalleryBtn.addEventListener('click', toggleCoverGallery);
    coverClearBtn.addEventListener('click', () => setCover(''));
    coverUrl.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      applyCoverUrl();
    });
    coverUrl.addEventListener('blur', applyCoverUrl);
    bodyImageFile.addEventListener('change', handleBodyImageFile);

    [fieldTitle, fieldSlug, fieldDate, fieldCategories, fieldTags, fieldDescription].forEach((field) => {
      field.addEventListener('input', markDirty);
    });
    fieldSlug.addEventListener('input', updateEditorHint);
    fieldMathjax.addEventListener('change', markDirty);
    fieldBody.addEventListener('input', () => {
      markDirty();
      schedulePreview();
    });

    document.querySelectorAll('.editor-toolbar button[data-md]').forEach((button) => {
      button.addEventListener('click', () => {
        if (button.dataset.md === 'image') {
          bodyImageFile.value = '';
          bodyImageFile.click();
          return;
        }
        insertMarkdown(button.dataset.md);
      });
    });

    logoutBtn.addEventListener('click', () => {
      if (!maybeDiscardEditor()) return;
      logout();
    });

    avatarBtn.addEventListener('click', openAvatarModal);
    avatarClose.addEventListener('click', closeAvatarModal);
    avatarModal.addEventListener('click', (event) => {
      if (event.target.classList.contains('modal-backdrop')) closeAvatarModal();
    });
    avatarUploadBtn.addEventListener('click', () => {
      avatarFile.value = '';
      avatarFile.click();
    });
    avatarFile.addEventListener('change', handleAvatarFile);
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (!avatarModal.hidden) closeAvatarModal();
      if (!linkModal.hidden) closeLinkModal();
    });

    document.querySelectorAll('.view-switch button').forEach((button) => {
      button.addEventListener('click', () => switchAdminView(button.dataset.view));
    });
    linkRefreshBtn.addEventListener('click', () => loadLinks(true));
    linkGroupNewBtn.addEventListener('click', () => openLinkModal('group', -1));
    linkNewBtn.addEventListener('click', () => openLinkModal('link', -1));
    linkGroupEditBtn.addEventListener('click', () => openLinkModal('group', state.linkGroupIndex));
    linkGroupDeleteBtn.addEventListener('click', deleteLinkGroup);
    linkModalClose.addEventListener('click', closeLinkModal);
    linkModalCancel.addEventListener('click', closeLinkModal);
    linkModalSave.addEventListener('click', submitLinkModal);
    linkModal.addEventListener('click', (event) => {
      if (event.target.classList.contains('modal-backdrop')) closeLinkModal();
    });
    linkAvatarUpload.addEventListener('click', () => {
      linkAvatarFile.value = '';
      linkAvatarFile.click();
    });
    linkAvatarFile.addEventListener('change', handleLinkAvatarFile);
    linkAvatarUrl.addEventListener('input', () => {
      setLinkAvatarPreview(safeAvatarSrc(linkAvatarUrl.value.trim()));
    });

    window.addEventListener('beforeunload', (event) => {
      if (!state.dirty) return;
      event.preventDefault();
      event.returnValue = '';
    });
  }

  async function init() {
    bindEvents();
    updateOAuthUI();

    const saved = getSavedToken();
    if (!saved) {
      tokenInput.focus();
      return;
    }

    state.token = saved;
    setLoginBusy(true, '正在恢复会话…');

    try {
      const { user, repo } = await connect();
      if (!isAllowedUser(user)) {
        state.token = '';
        clearSavedToken();
        showLogin('这个 GitHub 账号不在管理台白名单里。');
        return;
      }
      enterDashboard(user, repo);
    } catch (error) {
      state.token = '';
      clearSavedToken();
      showLogin(errorText(error));
    } finally {
      setLoginBusy(false);
    }
  }

  // 仅本地开发时暴露，方便在没有 Token 的情况下验证 UI
  if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
    window.AdminDebug = {
      setPosts(posts) {
        state.posts = posts;
        state.activePath = '';
        state.currentPost = null;
        renderList();
      },
      selectPost,
      loadPosts,
      loadAvatar,
      openNewPost,
      openEditPost(path) {
        const post = state.posts.find((item) => item.path === path);
        if (post) openEditPost(post);
      },
      buildPayload: buildEditorPayload,
      setLinks(links) {
        state.links = Array.isArray(links) ? links : [];
        state.linksLoaded = true;
        state.linkGroupIndex = state.links.length ? 0 : -1;
        switchAdminView('links');
        renderLinkGroups();
        renderLinkGroupDetail();
      },
      getLinkState() {
        return {
          groups: state.links.length,
          links: state.links.reduce((total, group) => total + group.link_list.length, 0),
          index: state.linkGroupIndex,
          loaded: state.linksLoaded
        };
      },
      getState() {
        return {
          editing: state.editing ? { mode: state.editing.mode, path: state.editing.path } : null,
          dirty: state.dirty,
          saving: state.saving,
          posts: state.posts.length
        };
      }
    };
  }

  init();
})();
