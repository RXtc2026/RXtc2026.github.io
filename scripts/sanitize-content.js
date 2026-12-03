/* global hexo */

'use strict';

const sanitizeHtml = require('sanitize-html');

// 只保留正文需要的标签和属性；script、iframe、svg、form 等不进入白名单。
const OPTIONS = {
  allowedTags: [
    'address', 'article', 'aside', 'footer', 'header', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'hgroup', 'main', 'nav', 'section', 'blockquote', 'dd', 'div', 'dl', 'dt', 'figcaption',
    'figure', 'hr', 'li', 'menu', 'ol', 'p', 'pre', 'ul',
    'a', 'abbr', 'b', 'bdi', 'bdo', 'br', 'cite', 'code', 'data', 'dfn', 'em', 'i', 'kbd',
    'mark', 'q', 'rb', 'rp', 'rt', 'rtc', 'ruby', 's', 'samp', 'small', 'span', 'strong',
    'sub', 'sup', 'time', 'u', 'var', 'wbr',
    'caption', 'col', 'colgroup', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr',
    'img', 'del', 'ins', 'details', 'summary'
  ],
  allowedAttributes: {
    a: ['href', 'name', 'target', 'title', 'rel', 'id', 'class'],
    img: ['src', 'alt', 'title', 'width', 'height', 'loading', 'class'],
    abbr: ['title', 'class'],
    blockquote: ['cite', 'class'],
    q: ['cite', 'class'],
    del: ['cite', 'datetime', 'class'],
    ins: ['cite', 'datetime', 'class'],
    time: ['datetime', 'class'],
    data: ['value', 'class'],
    ol: ['start', 'reversed', 'type', 'class'],
    ul: ['type', 'class'],
    li: ['value', 'class'],
    td: ['colspan', 'rowspan', 'align', 'class'],
    th: ['colspan', 'rowspan', 'align', 'scope', 'class'],
    col: ['span', 'class'],
    colgroup: ['span', 'class'],
    details: ['open', 'class'],
    summary: ['class'],
    h1: ['id', 'class'],
    h2: ['id', 'class'],
    h3: ['id', 'class'],
    h4: ['id', 'class'],
    h5: ['id', 'class'],
    h6: ['id', 'class'],
    span: ['id', 'class'],
    '*': ['class']
  },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesByTag: {
    img: ['http', 'https']
  },
  allowProtocolRelative: false,
  disallowedTagsMode: 'discard',
  transformTags: {
    a(tagName, attribs) {
      const result = Object.assign({}, attribs);
      if (String(result.target || '').toLowerCase() === '_blank') {
        const rel = new Set(String(result.rel || '').split(/\s+/).filter(Boolean));
        rel.add('noopener');
        rel.add('noreferrer');
        result.rel = Array.from(rel).join(' ');
      }
      return { tagName, attribs: result };
    }
  }
};

const MORE_RE = /<!--\s*more\s*-->/gi;

// 标题、描述、分类、标签既会进 HTML 文本，也会进 JSON-LD 和单引号 JS 字符串。
// 这里去掉 HTML 标签，并把会改变解析上下文的字符换成全角/弯引号。
function cleanText(value) {
  if (typeof value !== 'string') return value;
  return value
    .replace(/<\/script/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, ' ')
    .replace(/'/g, '’')
    .replace(/"/g, '”')
    .replace(/`/g, '｀')
    .replace(/\\/g, '＼')
    .replace(/</g, '＜')
    .replace(/>/g, '＞')
    .replace(/\s+/g, ' ')
    .trim();
}

// cover / top_img 会进 img src、CSS url() 和 JSON-LD；拒绝引号、括号、尖括号等。
function cleanAssetUrl(value) {
  if (typeof value !== 'string') return value;
  const url = value.trim();
  if (!url) return '';
  if (/[\u0000-\u001f\u007f\s"'<>()\\]/.test(url)) return '';
  if (/^[a-z][a-z0-9+.-]*:/i.test(url) && !/^https?:/i.test(url)) return '';
  return url;
}

function sanitize(html) {
  if (typeof html !== 'string' || html === '') return html;

  // Hexo 的摘要过滤器依赖 <!-- more -->。sanitize-html 默认删注释，
  // 所以先用临时文本占位，清洗完再还原。
  const marker = `__HEXO_MORE_${Math.random().toString(36).slice(2)}__`;
  const withMarker = html.replace(MORE_RE, marker);
  const cleaned = sanitizeHtml(withMarker, OPTIONS);
  return cleaned.split(marker).join('<!-- more -->');
}

hexo.extend.filter.register('after_post_render', function (data) {
  if (typeof data.content === 'string') {
    data.content = sanitize(data.content);
  }
  if (typeof data.excerpt === 'string') {
    data.excerpt = sanitize(data.excerpt);
  }
  if (typeof data.more === 'string') {
    data.more = sanitize(data.more);
  }

  // front-matter 字段：标题/描述会进 JSON-LD 和 JS 字符串，封面会进 URL/CSS。
  if (typeof data.title === 'string') data.title = cleanText(data.title);
  if (typeof data.subtitle === 'string') data.subtitle = cleanText(data.subtitle);
  if (typeof data.description === 'string') data.description = cleanText(data.description);
  if (typeof data.cover === 'string') data.cover = cleanAssetUrl(data.cover);
  if (typeof data.top_img === 'string') data.top_img = cleanAssetUrl(data.top_img);

  return data;
});

// 分类/标签名会被主题原样输出到侧边栏和 GLOBAL_CONFIG_SITE。
// 在生成页面前统一清洗模型名，避免恶意 front-matter 污染全站。
function sanitizeTaxonomy(Model, fallback) {
  const docs = Model.find({}).toArray();
  const jobs = [];

  docs.forEach((doc) => {
    const next = cleanText(doc.name) || fallback;
    if (next === doc.name) return;

    let candidate = next;
    let suffix = 1;
    while (Model.findOne({ name: candidate })) {
      candidate = `${next}-${suffix++}`;
    }

    doc.name = candidate;
    jobs.push(doc.save().catch(() => {
      doc.name = `${fallback}-${doc._id}`;
      return doc.save();
    }));
  });

  return Promise.all(jobs);
}

// priority 1：必须早于 Hexo 内置的 before_generate/render_post 执行，
// 否则文章页会先用未清洗的分类/标签名渲染。
hexo.extend.filter.register('before_generate', function () {
  return Promise.all([
    sanitizeTaxonomy(hexo.model('Category'), '未命名分类'),
    sanitizeTaxonomy(hexo.model('Tag'), '未命名标签')
  ]);
}, 1);

// ---------- 友链数据（source/_data/link.yml） ----------
// Butterfly 的 flink.pug 会把 name/descr/link/avatar 直接拼进 HTML 再
// insertAdjacentHTML，不转义；管理台写入前会校验，这里做构建时兜底。

const LINK_NAME_MAX = 60;
const LINK_DESC_MAX = 120;
const LINK_URL_MAX = 500;
const URL_BREAK_RE = /[\u0000-\u001f\u007f\s"'<>()\\`]/;

function clip(value, max) {
  const text = cleanText(value);
  if (typeof text !== 'string') return '';
  return text.length > max ? text.slice(0, max) : text;
}

// 友链必须是指向外部站点的绝对地址。
function cleanLinkUrl(value) {
  const url = typeof value === 'string' ? value.trim() : '';
  if (!url || url.length > LINK_URL_MAX) return '';
  if (URL_BREAK_RE.test(url)) return '';
  if (!/^https?:\/\//i.test(url)) return '';
  return url;
}

// 头像允许外链，或站内 /images/links/... 这种路径；拒绝协议相对地址。
function cleanAvatarUrl(value) {
  const url = typeof value === 'string' ? value.trim() : '';
  if (!url || url.length > LINK_URL_MAX) return '';
  if (URL_BREAK_RE.test(url)) return '';
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith('/') && !url.startsWith('//')) return url;
  return '';
}

function sanitizeLinkData(input) {
  if (!Array.isArray(input)) return [];

  const groups = [];
  input.forEach((group) => {
    if (!group || typeof group !== 'object') return;

    const className = clip(group.class_name, 40);
    const classDesc = clip(group.class_desc, LINK_DESC_MAX);
    const list = Array.isArray(group.link_list) ? group.link_list : [];
    const links = [];

    list.forEach((item) => {
      if (!item || typeof item !== 'object') return;
      const link = cleanLinkUrl(item.link);
      const name = clip(item.name, LINK_NAME_MAX);
      // 没有名字或链接非法的条目直接丢弃，避免渲染出可注入的卡片
      if (!link || !name) return;
      links.push({
        name,
        link,
        avatar: cleanAvatarUrl(item.avatar),
        descr: clip(item.descr, LINK_DESC_MAX)
      });
    });

    if (!className && !links.length) return;
    const next = {};
    if (className) next.class_name = className;
    if (classDesc) next.class_desc = classDesc;
    next.link_list = links;
    groups.push(next);
  });

  return groups;
}

// _runGenerators() 会在 before_generate 之后自行 invalidate 并重建 locals，
// 所以这里只要把 Data 模型里的数据换掉即可。
hexo.extend.filter.register('before_generate', function () {
  const doc = hexo.model('Data').findById('link');
  if (!doc || doc.data == null) return;

  const next = sanitizeLinkData(doc.data);
  if (JSON.stringify(next) === JSON.stringify(doc.data)) return;

  doc.data = next;
  doc.save();
}, 2);
