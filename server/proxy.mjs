#!/usr/bin/env node
// 零依赖本地代理：用于绕开浏览器对第三方接口的 CORS 限制。
// 用法：npm run proxy   （默认监听 127.0.0.1:8787）
// 请求方式：GET/POST http://127.0.0.1:8787/?url=<编码后的完整目标地址>
// 可选环境变量：
//   PORT=8787
//   ALLOW_HOSTS=api.openai.com,api.deepseek.com   （仅允许转发到这些域名，留空表示不限制）

import http from 'node:http';

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '127.0.0.1';
const ALLOW_HOSTS = (process.env.ALLOW_HOSTS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const HOP_BY_HOP = new Set([
  'connection',
  'keep-alive',
  'host',
  'origin',
  'referer',
  'content-length',
  'transfer-encoding',
  'accept-encoding',
]);

function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Expose-Headers', '*');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  let url;
  try {
    url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  } catch {
    send(res, 400, { error: 'bad request url' });
    return;
  }

  if (url.pathname === '/health') {
    send(res, 200, { ok: true, allowHosts: ALLOW_HOSTS });
    return;
  }

  const target = url.searchParams.get('url');
  if (!target) {
    send(res, 400, { error: 'missing url query parameter' });
    return;
  }

  let targetUrl;
  try {
    targetUrl = new URL(target);
  } catch {
    send(res, 400, { error: 'invalid target url' });
    return;
  }
  if (!/^https?:$/.test(targetUrl.protocol)) {
    send(res, 400, { error: 'only http/https targets are supported' });
    return;
  }
  if (ALLOW_HOSTS.length && !ALLOW_HOSTS.includes(targetUrl.hostname)) {
    send(res, 403, { error: `host not allowed: ${targetUrl.hostname}` });
    return;
  }

  const headers = {};
  for (const [k, v] of Object.entries(req.headers)) {
    if (!HOP_BY_HOP.has(k.toLowerCase()) && typeof v === 'string') headers[k] = v;
  }

  let body;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    body = chunks.length ? Buffer.concat(chunks) : undefined;
  }

  try {
    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers,
      body,
      redirect: 'follow',
    });

    const outHeaders = { 'cache-control': 'no-store' };
    upstream.headers.forEach((value, key) => {
      const k = key.toLowerCase();
      if (k === 'content-encoding' || k === 'transfer-encoding' || k === 'content-length') return;
      outHeaders[key] = value;
    });
    res.writeHead(upstream.status, outHeaders);

    if (upstream.body) {
      for await (const chunk of upstream.body) {
        res.write(chunk);
      }
    }
    res.end();
  } catch (e) {
    if (!res.headersSent) {
      send(res, 502, { error: `upstream request failed: ${e?.message || e}` });
    } else {
      res.end();
    }
  }
});

server.listen(PORT, HOST, () => {
  console.log(`LLM Bench 代理已启动：http://${HOST}:${PORT}/?url=<目标地址>`);
  console.log(ALLOW_HOSTS.length ? `仅允许转发到：${ALLOW_HOSTS.join(', ')}` : '未限制目标域名（建议通过 ALLOW_HOSTS 收紧）');
});
