---
title: 博客XSS漏洞（中）
date: 2026-12-03 16:43:00
cover: /images/covers/cover-1796287424655.webp
---

### 发现XSS及相应的防护和攻击手段



#### 一，防护手段

我们想要防护那就要先知道过程是什么，哪里会发生安全问题

![XSS 数据流与过滤位置](/images/posts/博客XSS漏洞（中）/image-20261202184603736.png)



#### 阶段一，没有过滤

```
const body = fieldBody.value
            .replace(/^\s*\n/,'')
            .replace(/\s+$/,'');
```

##### **replace 在做什么？**

```
.replace(/^\s*\n/, '')
.replace(/\s+$/, '')
```

它们主要是在清理开头和结尾的空白字符。

注意：

**清理空白字符 ≠ 过滤 HTML**,所以根本就是没有防护作用

比如这个是

```
<p>这是文章</p>
```

上面的replace是不会把他删除的，因为他根本没有不是开头结尾的空白字符



所以危险的地方就是管理台只是整理了文本格式，并没有判断用户输入的内容是否包含危险的HTML



然后就是把那个文章放在`GitHub`，代码是

```
body: JSON.stringify({
    message: payload.message,
    content: encodeBase64Utf8(payload.content),
    branch: BRANCH
})
```

来介绍一下`JSON.stringify`他是用来把js对象转化为JSON字符串的

因为**js对象**是无法放进HTTP请求里发给目标（我们这里就是GitHub）,但是呢**JSON字符串**可以

前面两个都是普通配置，最后一个就是告诉Git该把包里的东西放在哪个分支里



**关键来了**

我的项目使用的框架是`Hexo`：

​                                他的工作就是**把 Markdown 文件转换成 HTML 网页**

举个例子。

假设我的 Markdown 文件里有：

```
# 我的博客

欢迎来到我的网站。
```

`Hexo` 转换后，大致变成：

```
<h1>我的博客</h1>
<p>欢迎来到我的网站。</p>
```

这很正常。

因为浏览器并不认识 Markdown，它主要解析 HTML。

所以网站必须进行转换



1.  问题出现在哪里

   我当时的配置

   ```
   marked:
     prependRoot: true
     postAsset: true
   ```

   没有

   ```
   marked:
     dompurify: true
   ```

   

2. 再看渲染器代码：

```
dompurify: false
```

以及：

```
let sanitizer = function(html) {
    return html;
};

if (dompurify) {
    sanitizer = function(html) {
        return DOMPurify.sanitize(html, param);
    };
}
```

我们先不管复杂语法，只看逻辑。

它相当于：

```
if (开启DOMPurify) {
    净化HTML();
} else {
    原样返回HTML();
}
```

现在你的配置是：

```
dompurify = false;
```

因此走的是：

```
return html;
```

也就是说，渲染器没有使用 DOMPurify 对转换后的 HTML 进行净化



到现在就是我从博客后台输入到GitHub中转的过程

**已经存在隐患**：`DOMPurify.sanitize`的HTML净化其实根本没有起作用



接下来就是从GitHub到博客前端的问题了



看我是怎么样使用Pug的

```
!= page.content
```

不转义直接输出

如果我前面有DOMPurify净化HTML其实没什么，关键就是，没有啊，所以就是前后一路绿灯，直接让恶意代码上来了 



这里要强调一个细节：

`!=` 本身不是漏洞。

因为文章本来就需要显示标题、图片、代码块等 HTML 内容。

真正的问题是：

**它不检查 page.content 是否包含不可信的危险 HTML。**



所以怎么修复已经很明了了，就是让`DOMPurify`起作用，让

`dompurify：true`

这样一来就可以把恶意HTML拦截在输入端了，根本来不了输出端



攻击手段暂时再放在下一篇文章里吧
