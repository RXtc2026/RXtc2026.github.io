---
title: 博客XSS漏洞（上）
date: 2026-12-02 02:08:00
categories:
  - 学习
tags:
  - Hexo
  - Butterfly
  - GitHub Pages
  - GitHub Actions
description: 博客漏洞分析
cover: /images/covers/cover-1796148563587.jpg
---

#### Stored XSS(存储型XSS)

我的博客存在这样的一个漏洞，但是并不是我的输入框忘记了过滤，是我的构建设计出了问题

数据流：

```
预览：  marked → DOMPurify → 安全的预览 DOM   （只存在于你的浏览器）
保存：  fieldBody.value（原始 Markdown）→ GitHub
构建：  marked → 原始 HTML → 最终页面          （没有 DOMPurify）
```

我的净化代码是

```
// source/admin/admin.js:906-917
function renderMarkdownInto(container, body, post) {
  const html = window.marked.parse(body, { gfm: true, breaks: false });
  container.innerHTML = window.DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_ATTR: ['style']
  });
  ...
}
```

看起来是不是挺好的，`marked.parse` → `DOMPurify.sanitize` → 再赋给 `innerHTML`。`<script>` 在预览里会被去掉

-  `window.marked.parse(body)`:把body里的Markdown文本转为HTML

  

- `gfm`和`breaks`是传给marked的配置对象

  - `gfm: true`：启用 GitHub Flavored Markdown，也就是 GitHub 扩展 Markdown 语法。

  - `breaks: false`：不把普通文本中的单个换行自动转换成 HTML 的 `<br>`

    

- `window.DOMPurify.sanitize()`：这个东西是

    `DOMPurify`：一个用于清理 HTML、降低 XSS 风险的 JavaScript 库

  ```
  window.DOMPurify.sanitize(html)
  ```

  这个就是让DOMPurif清理HTML中不允许的危险内容

  

还有两个安全配置

```
USE_PROFILES: { html: true }
FORBID_ATTR: ['style']
```

1. **USE_PROFILES:**

   这个配置告诉 DOMPurify：

   使用 HTML 配置文件进行清理。

   也就是按照允许的 HTML 内容范围进行过滤。

   注意，它不是说所有 HTML 标签都可以无条件通过。

   DOMPurify 仍然会根据安全规则清理危险内容

2. **FORBID_ATTR: ['style']**:这个就很简单了意思就是禁止HTML的style的属性





但是问题就是恰恰就是在这里，**它只作用于 `editorPreview` 这个 DOM**



我使用一个简单的文件就测出来了

```
<style>
    alert('XSS:'+location,host)
<style>
```

发出去直接就弹出一个窗口，所以很明显了真的执行这个js代码了



#### 一、完整链路

##### 1. 写入：正文以原始 Markdown 保存

管理台保存时用的是 textarea 的原始值：

```
// source/admin/admin.js:1538
const body = fieldBody.value.replace(/^\s*\n/, '').replace(/\s+$/, '');
```

然后拼上 front-matter，**原样**提交给 GitHub Contents API：

```
// source/admin/admin.js:1583
body: JSON.stringify({
  message: payload.message,
  content: encodeBase64Utf8(payload.content),
  branch: BRANCH
})
```

导入功能也一样：`source/admin/admin.js:1397` 直接把 `parsed.body` 放进编辑器，不做任何 HTML 过滤

##### 2. 构建：GitHub Actions 运行 Hexo

`.github/workflows/deploy.yml:31,34`：

```
run: npm ci
run: npx hexo generate
```

Hexo 调用 `hexo-renderer-marked` 把 `.md` 转成 HTM

关键在渲染器的默认配置:

```
// node_modules/hexo-renderer-marked/index.js:17
dompurify: false,

// node_modules/hexo-renderer-marked/lib/renderer.js:259-280
let sanitizer = function(html) { return html; };

if (dompurify) {
  // 只有显式开启才会用 DOMPurify
  sanitizer = function(html) { return DOMPurify.sanitize(html, param); };
}

return sanitizer(marked.parse(text, ...));
```

没有 `dompurify: true`，所以 **sanitizer 就是“原样返回”**。`marked` 本身是 Markdown→HTML 转换器，不是净化器，原始 HTML 块会直接通过：



##### 3.输出：主题用不转义的方式写进页面

Butterfly 的文章模板 `node_modules/hexo-theme-butterfly/layout/post.pug:12`：

````
!=page.content
````

Pug 里 `!=` 表示**不转义输出**（`=` 才会转义）。所以 `post.content` 里的 `<script>` 原封不动地进入了最终 HTML



当然啦这个博客我发得出来我肯定就已经修复了，下一篇博客我就按照这个XSS来几个狠一点得攻击手段
