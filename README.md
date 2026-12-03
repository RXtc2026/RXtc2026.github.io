# RXtc 的博客

> 记录网络安全 / CTF 的学习过程，以及一个项目从 0 到上线的完整流程。

- 站点地址：<https://rxtc2026.github.io>
- 技术栈：Hexo 8 + Butterfly 5 + Markdown
- 部署：GitHub Actions 自动构建 → GitHub Pages 托管

---

## 它是怎么跑起来的

```text
本地写 Markdown
      │ git push
      ▼
GitHub 仓库（只存源码，public/ 不进 Git）
      │ 推送触发 .github/workflows/deploy.yml
      ▼
GitHub Actions：npm ci → hexo generate → 生成 public/
      │ 上传构建产物
      ▼
GitHub Pages：把 public/ 发布到公网
```

核心就三件事：

1. **源码和产物分离**：`source/` 是源文件，`public/` 是每次构建临时生成的，已被 `.gitignore` 忽略。
2. **构建在云端**：不依赖本地环境，推送到 `main` 就自动构建。
3. **托管只发文件**：GitHub Pages 不执行后端代码，只提供静态文件。

---

## 本地开发

需要 Node.js 22.12+（推荐 22 LTS；`sanitize-html` 的引擎要求）。

```bash
npm install        # 第一次拉取仓库后执行
npm run server     # 启动本地预览
```

打开 <http://localhost:4000>。修改 `source/` 下的文件会自动刷新。

其它常用命令：

```bash
npm run build      # 生成静态文件到 public/
npm run clean      # 清空缓存和 public/（改主题配置不生效时用）
```

---

## 写一篇文章

```bash
npm run new -- "文章标题"
```

会生成 `source/_posts/文章标题.md`，以及同名的图片资源文件夹。打开 md 文件开始写就行。

文章开头的 front-matter：

```yaml
---
title: 文章标题
date: 2026-11-30 14:00:00
categories: CTF          # 分类，只能有一个主分类（也可以写成数组）
tags: [Web, PHP]         # 标签，可以有多个
description: 一句话摘要，会显示在首页卡片上
mathjax: true            # 需要数学公式时加上，不需要就删掉
---
```

> 标题、描述、封面、分类和标签会在构建时清洗：HTML 标签、单双引号、反斜杠等会被移除或替换，避免进入 JSON-LD、主题 JS 或侧边栏时注入。正文里的原始 HTML 也会清洗，代码块不受影响。

配图有两种方式：

- 放进与文章同名的文件夹，正文写 `![](图片名.png)`（推荐）
- 放进 `source/images/`，正文写 `![](/images/图片名.png)`

草稿：

```bash
npx hexo new draft "草稿标题"     # 只本地可见
npx hexo publish "草稿标题"       # 发布为正式文章
```

---

## 发布

```bash
git add .
git commit -m "post: 文章标题"
git push
```

推送后打开仓库的 **Actions** 页面，等 `Deploy to GitHub Pages` 变绿（通常 1 分钟左右），刷新站点即可看到更新。

如果构建失败，点进那次运行看日志。最常见的原因是依赖没锁好（`package-lock.json` 没提交）或 Pages 没开。

---

## 文章分享

文章页底部有自建分享栏：复制链接、系统分享、微博、QQ、微信二维码、X。样式和逻辑都在本地：

- `source/css/share.css`
- `source/js/share.js`
- `source/js/qrcode.js`（微信二维码，点击时才按需加载）

不依赖第三方分享 SDK，也不会统计分享次数。微信桌面端用二维码，手机端建议用微信右上角分享。

---

## 管理台（P4 · 友链管理）

地址：<https://rxtc2026.github.io/admin/>

已实现：GitHub Token 登录、文章/草稿列表、Markdown 分栏编辑、实时预览、新建/编辑/保存/删除、导入本地 Markdown、封面选择（上传 / 图库 / URL / 使用默认）、正文图片上传，以及未保存提醒、冲突和权限错误提示。

顶部「文章 / 友链」切换视图。友链视图里可以管理分组和友链：新建/编辑/删除分组，添加/编辑/删除友链，友链头像支持上传（居中裁成方形，最长边最多 720px，压缩成 WebP 存到 `source/images/links/`）或直接填 URL。原图小于 720px 时会保持原尺寸，不做放大，因为放大只会更糊。

封面会写入 front-matter 的 `cover`，显示在首页文章卡片上；不选则使用 `_config.butterfly.yml` 里的默认封面。正文图片会插入 Markdown，并上传到 `source/images/posts/<slug>/`；封面图片上传到 `source/images/covers/`。每次上传会单独提交一次，超过 10MB 的图片会被拒绝，大图会自动压缩。

头像：管理台右上角「头像」→ 上传新头像，自动裁成 400×400、压缩后上传，并更新 `_config.butterfly.yml` 的 `avatar.img`，约 1 分钟后博客侧边栏生效。

---

## 友链

页面地址：<https://rxtc2026.github.io/link/>

数据存在 `source/_data/link.yml`，用的是 Butterfly 原生格式：

```yaml
- class_name: 朋友们
  class_desc: 一些值得看的博客
  link_list:
    - name: 某某的博客
      link: https://example.com
      avatar: https://example.com/avatar.png
      descr: 一句话介绍
```

管理台保存时会重写整个文件（`jsyaml.dump`），手写的注释和空行会丢，所以第一次保存后建议统一用管理台维护。文件不存在时第一次保存会自动创建。

写入前会校验：`link` 必须是 `http(s)://` 绝对地址，`avatar` 只能是 `http(s)` 外链或 `/` 开头的站内路径，名称/描述不允许 `< > " ' \`` 这些字符。构建时 `scripts/sanitize-content.js` 还会再清洗一次，因为主题的 `flink.pug` 是把这些字段直接拼进 HTML 的，不转义。

## GitHub OAuth 登录（可选）

管理台支持两种登录方式：

- **Personal Access Token**：当前默认，按下面步骤生成即可
- **GitHub OAuth**：需要部署 `oauth-worker/`，完整步骤见 [oauth-worker/README.md](oauth-worker/README.md)

部署 Worker 后，把地址填进 `source/admin/oauth-config.js` 的 `workerUrl`，登录页的「使用 GitHub 登录」就会启用。Worker 只允许 GitHub 数字 ID `299072149` 完成登录；其他账号会在回调阶段被拒绝，拿不到 token。

导入支持 `.md` / `.markdown` / `.txt`：选择文件后自动解析 front-matter 并填入编辑器，检查后点保存即可。一次导入一篇；Word 文档需要先转成 Markdown。

注意：导入只处理文字，**不会自动上传文中引用的本地图片**（例如 `E:\截图\xxx.png` 或 `image.png`）。请在编辑器里把光标放到原位置，用工具栏「图片」重新插入。

保存会直接提交到 `main`，触发 GitHub Actions 发布（通常 1 分钟后线上更新）。删除也会提交；需要找回时可以从 Git 历史恢复。

登录界面复用了 `source/demo/login/` 的原版视觉（渐变、模糊色块、漂浮方块、动漫图），只把用户名/密码换成了 Token 输入；壁纸压缩后放在 `source/admin/img/`，避免一次加载 5MB 原图。

首次使用：

1. GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens
2. Repository access 只选 `RXtc2026.github.io`
3. Permissions：`Contents: Read and write`
4. 生成后把 `github_pat_...` 填进管理台登录框

安全说明：

- Token 只保存在当前标签页的 `sessionStorage`，关闭标签页即失效
- 不要把 Token 写进文件、提交到 Git 或发给别人
- 管理台页面是公开的，但所有写操作都依赖 Token 授权
- `source/admin/` 在 `_config.yml` 的 `skip_render` 中，Hexo 不渲染它
- 构建时由 `scripts/sanitize-content.js` 使用 `sanitize-html` 清洗正文，移除 `script`、`iframe`、事件属性和 `javascript:` URL；front-matter 的标题、描述、封面/顶部图、分类/标签，以及 `source/_data/link.yml` 的友链数据也会清洗。管理台的 DOMPurify 只保护后台预览，公开页面以构建时清洗为准。

---

## 首次部署需要做的仓库设置

这个仓库按「个人主页站点」配置，仓库名必须是 `RXtc2026.github.io`：

1. **改名**：Settings → General → Repository name → `RXtc2026.github.io`
2. **公开**：Settings → General → Danger Zone → Change visibility → Public（免费版 Pages 只支持公开仓库）
3. **开启 Pages**：Settings → Pages → Build and deployment → Source 选 **GitHub Actions**

如果仓库名不是 `RXtc2026.github.io`（例如叫 `blog`），需要同时改两处：

- `_config.yml` 的 `url` 改成 `https://rxtc2026.github.io/blog`
- 在 `_config.yml` 中加一行 `root: /blog/`

---

## 目录结构

```text
.
├── .github/workflows/deploy.yml   # 自动部署流水线
├── source/
│   ├── _posts/                    # 文章（Markdown）
│   ├── _data/link.yml             # 友链数据（管理台维护，首次保存时创建）
│   ├── about/                     # 关于页
│   ├── link/                      # 友链页
│   ├── archives/                  # 归档页
│   ├── categories/                # 分类页
│   ├── tags/                      # 标签页
│   ├── img/                       # 站点图片（SVG）
│   ├── admin/                     # 管理台（skip_render，原样部署）
│   └── demo/                      # 练习作品（原样部署，不做渲染）
├── scripts/                       # Hexo 构建脚本（首页排除日记、内容清洗）
├── scaffolds/                     # 新建文章/页面的模板
├── materials/                     # 学习素材，不参与部署
├── _config.yml                    # 站点配置
├── _config.butterfly.yml          # 主题配置
└── package.json
```

配置文件分工：

- `_config.yml`：站点名、URL、永久链接、代码高亮、文章资源目录等
- `_config.butterfly.yml`：导航菜单、首页布局、侧边栏、搜索、暗色模式等；没写的项自动使用主题默认值

---

## 常见问题

**改了配置没生效？**

```bash
npm run clean && npm run server
```

**中文标题的链接是一串 `%E5...`？**

Hexo 默认用标题生成链接。想要英文链接，可以在文章 front-matter 里覆盖：

```yaml
permalink: ctf-web3-file-inclusion/
```

**需要公式？**

在文章 front-matter 加 `mathjax: true`，主题只在需要的页面加载 MathJax。

**想加评论？**

主题已内置 giscus / utterances / Waline 等配置。推荐 giscus：在 <https://giscus.app> 生成配置，填进 `_config.butterfly.yml` 的 `giscus` 段，再把 `comments.use` 设为 `Giscus`。需要仓库公开并开启 Discussions。

**登录页 Demo 为什么不能真登录？**

`source/demo/` 下是纯静态练习页面，没有后端。GitHub Pages 也不执行 PHP/Node 代码。

---

## 内容说明

- 文章默认采用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 许可
- 仓库是公开的：**不要提交密码、Token、私钥**
- 参加中的 CTF 比赛不要公开 flag 和题解，等比赛结束后再发

---

## 后续可以加的东西

- [ ] giscus 评论
- [ ] 自定义域名
- [ ] 文章封面图 / 更细的分类体系
- [ ] 访问统计（busuanzi 已默认开启，可关）
