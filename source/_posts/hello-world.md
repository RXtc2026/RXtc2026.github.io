---
title: 你好，世界：这个博客是怎么搭起来的
date: 2026-11-30 14:00:00
categories:
  - 建站记录
tags:
  - Hexo
  - Butterfly
  - GitHub Pages
  - GitHub Actions
description: 从零搭好一个 Hexo 博客，并搞清楚它到底是怎么发布到互联网上的。
cover: /images/covers/cover-1796046618342.jpg
---

这个博客的第一篇文章，就用来记录它自己的诞生过程。

对以前的来说，"做网站"的印象是：买服务器、装环境、传文件、配数据库。这次搭完才发现，一个纯记录用的博客完全可以不碰服务器——写好文章，推送到 GitHub，剩下的交给自动化。这也正好是我一直想弄明白的「一个项目怎么落地」。

<!-- more -->

## 为什么是静态博客

我的目标是**记录学习过程**，不是开发一个功能复杂的网站。所以最优先的是写作体验，其次是维护成本。

静态博客的意思是：文章最终会被提前渲染成普通的 HTML/CSS/JS 文件，托管平台只负责把这些文件发出去。它没有数据库，也不需要在服务器上跑程序，因此：

- 不需要买服务器，GitHub Pages 免费托管
- 没有数据库和登录接口，也就没有对应的安全风险
- 访问速度快，因为页面是现成的静态文件
- 文章就是 Git 仓库里的 `.md` 文件，永远不会被某个平台锁住

代价是：没有后台管理界面，发文章靠 Git；也没有现成的评论、点赞，需要的话得单独接第三方服务。对一个个人学习博客来说，这笔交换很划算。

## 技术栈

| 部分 | 选择 | 作用 |
| --- | --- | --- |
| 写作格式 | Markdown | 用纯文本写文章，专注内容 |
| 静态生成器 | Hexo 8 | 把 Markdown 渲染成完整网站 |
| 主题 | Butterfly 5 | 页面样式、暗色模式、搜索、目录 |
| 版本管理 | Git + GitHub | 保存源码、触发自动构建 |
| 构建 | GitHub Actions | 在云端执行构建命令 |
| 托管 | GitHub Pages | 把生成好的静态文件发布到公网 |

## 一个项目是怎么"落地"的

这是这次搭博客最大的收获。整个过程可以拆成三段：

```text
本地写作                云端构建                    公网访问
────────               ────────                    ────────
Markdown 源文件   →    npm ci                   →   GitHub Pages
git push               hexo generate (public/)       https://rxtc2026.github.io
```

具体来说：

1. 我在本地写 Markdown，用 `hexo server` 在 `http://localhost:4000` 预览
2. 写完执行 `git add`、`git commit`、`git push`，源码进入 GitHub 仓库
3. 推送触发 GitHub Actions：它启动一台临时服务器，安装依赖、执行 `hexo generate`
4. 生成出来的 `public/` 目录被打包上传
5. `deploy-pages` 把产物发布到 GitHub Pages，网站更新完成

两个关键概念：

- **源码和产物分离**：`source/` 是源文件，`public/` 是生成结果。`public/` 不提交进 Git，每次构建都重新生成。
- **构建在云端完成**：本地不需要保持开机，也不需要和线上环境一致，CI 保证了「推上去就能构建成功」。

这个概念不只适用于博客。以后用 Vue、React、Next.js 做的项目，上线流程也基本是「源码 → 构建产物 → 托管平台」这套模型。

## 我实际执行的命令

第一次初始化：

```bash
npm install            # 安装依赖
npm run server         # 本地预览
```

日常写作：

```bash
npm run new -- "文章标题"   # 新建一篇文章
npm run server              # 打开 localhost:4000 预览
git add .
git commit -m "post: 文章标题"
git push                    # 推送后自动发布
```

## 目录结构

```text
博客/
├── source/
│   ├── _posts/          # 所有文章
│   ├── about/           # 关于页
│   ├── archives/        # 归档页
│   ├── categories/      # 分类页
│   ├── tags/            # 标签页
│   ├── img/             # 站点图片
│   └── demo/            # 练习作品
├── _config.yml          # 站点配置
├── _config.butterfly.yml# 主题配置
├── package.json         # 依赖与脚本
└── .github/workflows/   # 自动部署流水线
```

## 下一步

- 用模板写第一篇真正的 CTF 题解
- 需要时接上 giscus 评论（基于 GitHub Discussions，免费）
- 以后如果买了域名，在 Pages 里绑定即可
