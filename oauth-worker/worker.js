const AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';
const TOKEN_URL = 'https://github.com/login/oauth/access_token';
const USER_URL = 'https://api.github.com/user';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    try {
      if (url.pathname === '/auth') return await handleAuth(url, env);
      if (url.pathname === '/callback') return await handleCallback(url, env);
      return page('RXtc Admin OAuth', 'Worker 正在运行。请在管理台点击「使用 GitHub 登录」。', 200);
    } catch (error) {
      return page('登录失败', '服务器处理登录时出错，请稍后重试。', 500);
    }
  }
};

function allowedOrigins(env) {
  return String(env.ALLOWED_ORIGINS || 'https://rxtc2026.github.io')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
}

function isAllowedOrigin(origin, env) {
  return allowedOrigins(env).includes(origin);
}

function isValidState(state) {
  return typeof state === 'string' && /^[A-Za-z0-9_-]{8,160}$/.test(state);
}

async function handleAuth(url, env) {
  if (!env.GITHUB_CLIENT_ID) {
    return page('未配置', 'Worker 缺少 GITHUB_CLIENT_ID，请先完成环境变量配置。', 500);
  }

  const origin = url.searchParams.get('origin') || '';
  const state = url.searchParams.get('state') || '';

  if (!isAllowedOrigin(origin, env)) {
    return page('来源不允许', '这个来源不在 Worker 白名单里。', 403);
  }
  if (!isValidState(state)) {
    return page('参数错误', 'state 不合法。', 400);
  }

  const redirectUri = url.origin + '/callback';
  const authorizeUrl = new URL(AUTHORIZE_URL);
  authorizeUrl.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
  authorizeUrl.searchParams.set('redirect_uri', redirectUri);
  authorizeUrl.searchParams.set('scope', 'public_repo');
  authorizeUrl.searchParams.set('state', origin + '|' + state);
  authorizeUrl.searchParams.set('allow_signup', 'false');

  return Response.redirect(authorizeUrl.toString(), 302);
}

async function handleCallback(url, env) {
  const code = url.searchParams.get('code') || '';
  const combinedState = url.searchParams.get('state') || '';
  const separator = combinedState.indexOf('|');

  if (separator < 1) {
    return page('参数错误', 'state 缺少来源信息。', 400);
  }

  const origin = combinedState.slice(0, separator);
  const state = combinedState.slice(separator + 1);

  if (!isAllowedOrigin(origin, env)) {
    return page('来源不允许', '这个来源不在 Worker 白名单里。', 403);
  }
  if (!isValidState(state)) {
    return page('参数错误', 'state 不合法。', 400);
  }
  if (!code) {
    return page('授权失败', '没有收到 GitHub 授权码。', 400);
  }
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
    return page('未配置', 'Worker 缺少 OAuth 配置，请先设置环境变量。', 500);
  }

  const tokenResponse = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'rxtc-admin-oauth'
    },
    body: new URLSearchParams({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: url.origin + '/callback'
    })
  });

  const tokenData = await tokenResponse.json();
  const token = tokenData && tokenData.access_token;
  if (!token) {
    return page('授权失败', 'GitHub 没有返回 access token。', 400);
  }

  const userResponse = await fetch(USER_URL, {
    headers: {
      Authorization: 'Bearer ' + token,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'rxtc-admin-oauth'
    }
  });

  if (!userResponse.ok) {
    return page('授权失败', '无法读取 GitHub 用户信息。', 400);
  }

  const user = await userResponse.json();
  const allowedId = String(env.ALLOWED_GITHUB_ID || '299072149');
  if (String(user.id) !== allowedId) {
    return page('没有权限', '这个 GitHub 账号不在管理台白名单里。', 403);
  }

  return successPage(token, state, origin);
}

function successPage(token, state, targetOrigin) {
  const payload = JSON.stringify({
    type: 'rxtc-oauth',
    token,
    state
  }).replace(/</g, '\\u003c');

  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>登录成功</title>
  <style>
    body{display:grid;place-items:center;min-height:100vh;margin:0;background:#f5f7fb;color:#172033;font-family:system-ui,"Microsoft YaHei",sans-serif}
    p{padding:24px;text-align:center;line-height:1.7}
  </style>
</head>
<body>
  <p id="msg">登录成功，正在返回管理台…</p>
  <script>
    (function () {
      var payload = ${payload};
      var target = ${JSON.stringify(targetOrigin)};
      if (window.opener) {
        window.opener.postMessage(payload, target);
        window.close();
      } else {
        document.getElementById('msg').textContent = '登录完成，请回到管理台。';
      }
    })();
  </script>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"
    }
  });
}

function page(title, message, status) {
  const safeTitle = escapeHtml(title);
  const safeMessage = escapeHtml(message);
  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${safeTitle}</title>
  <style>
    body{display:grid;place-items:center;min-height:100vh;margin:0;background:#f5f7fb;color:#172033;font-family:system-ui,"Microsoft YaHei",sans-serif}
    div{max-width:480px;padding:24px;text-align:center}
    h1{margin:0 0 10px;font-size:22px}
    p{margin:0;color:#475467;line-height:1.7}
  </style>
</head>
<body>
  <div>
    <h1>${safeTitle}</h1>
    <p>${safeMessage}</p>
  </div>
</body>
</html>`;

  return new Response(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"
    }
  });
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}
