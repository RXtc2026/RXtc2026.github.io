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
