# RXtc Admin OAuth Worker

管理台「使用 GitHub 登录」的 Cloudflare Worker。

它负责：接收管理台发起的登录请求 → 跳转 GitHub 授权 → 用 `client_secret` 换取 token → 校验 GitHub 用户是否在白名单 → 只把 token 交回管理台。

## 安全要点

- `GITHUB_CLIENT_SECRET` **只放在 Cloudflare Worker Secret 里**，绝不提交到仓库
- 只允许白名单里的 GitHub 数字 ID（你的 `299072149`）完成登录
- 只允许白名单来源（`https://rxtc2026.github.io`、`http://localhost:4000`）
- token 只通过 `postMessage` 交给管理台，不会放在 URL 里
- Worker 不保存 token

## 部署步骤

### 1. 部署 Worker（先拿到 URL）

Cloudflare 控制台：

1. 打开 Workers & Pages → Create → Worker
2. 名称填 `rxtc-admin-oauth`
3. 把 `worker.js` 的内容粘进去，Deploy
4. 复制得到的地址，例如：
   `https://rxtc-admin-oauth.xxxx.workers.dev`

或者用 Wrangler：

```bash
cd oauth-worker
npx wrangler deploy
```

### 2. 创建 GitHub OAuth App

GitHub → Settings → Developer settings → OAuth Apps → New OAuth App：

- **Application name**：`RXtc Admin`
- **Homepage URL**：`https://rxtc2026.github.io/admin/`
- **Authorization callback URL**：`https://<你的-worker-地址>/callback`

创建后记下：

- **Client ID**
- **Client Secret**（点 Generate a new client secret）

### 3. 配置 Worker 环境变量

Cloudflare → 你的 Worker → Settings → Variables and Secrets：

| 变量 | 值 | 类型 |
| --- | --- | --- |
| `GITHUB_CLIENT_ID` | OAuth App 的 Client ID | Text |
| `GITHUB_CLIENT_SECRET` | OAuth App 的 Client Secret | Secret |
| `ALLOWED_GITHUB_ID` | `299072149` | Text |
| `ALLOWED_ORIGINS` | `https://rxtc2026.github.io,http://localhost:4000` | Text |

Wrangler 方式：

```bash
npx wrangler secret put GITHUB_CLIENT_SECRET
```

`GITHUB_CLIENT_ID`、`ALLOWED_GITHUB_ID`、`ALLOWED_ORIGINS` 可以放在 `wrangler.toml` 的 `[vars]`，或者在控制台里加。

修改环境变量后重新 Deploy 一次。

### 4. 填写管理台配置

编辑 `source/admin/oauth-config.js`：

```js
window.ADMIN_OAUTH = {
  workerUrl: 'https://rxtc-admin-oauth.xxxx.workers.dev',
  allowedUserId: 299072149
};
```

提交并推送后，管理台登录页的「使用 GitHub 登录」就会启用。

## 本地调试

```bash
cd oauth-worker
npx wrangler dev
```

本地 Worker 默认在 `http://localhost:8787`。把 `oauth-config.js` 的 `workerUrl` 临时改成这个地址即可。

## 常见问题

| 现象 | 原因 |
| --- | --- |
| `redirect_uri_mismatch` | OAuth App 的 callback 和 Worker 地址不一致，必须精确到 `/callback` |
| 来源不允许 | `ALLOWED_ORIGINS` 没包含当前管理台地址 |
| 没有权限 | 登录的 GitHub 账号 ID 不是 `ALLOWED_GITHUB_ID` |
| 登录窗口被拦截 | 浏览器阻止了弹窗，允许管理台弹窗即可 |
| 403 / 无法保存 | OAuth token 权限不足，或仓库不是你的；本项目仓库是公开的，scope 用 `public_repo` |

## 如果以后仓库改成私有

把 `worker.js` 里的 `scope: 'public_repo'` 改成 `scope: 'repo'`，重新部署。
