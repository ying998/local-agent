import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(ROOT, 'public');

/* ---------- 读取 .env（Node 18 没有 --env-file；Node 20+ 可用 --env-file，这里保留以兼容两者） ---------- */
function loadEnv() {
  const file = path.join(ROOT, '.env');
  if (!fs.existsSync(file)) return;
  const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const i = line.indexOf('=');
    if (i < 0) continue;
    const key = line.slice(0, i).trim();
    let val = line.slice(i + 1).trim();
    if (val.length > 1 && (val[0] === '"' || val[0] === "'") && val[val.length - 1] === val[0]) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = val;
  }
}
loadEnv();

const cfg = {
  baseUrl: (process.env.BASE_URL || 'https://api.deepseek.com/v1').replace(/\/+$/, ''),
  apiKey: (process.env.API_KEY || '').trim(),
  model: process.env.MODEL || 'deepseek-chat',
  systemPrompt: process.env.SYSTEM_PROMPT || '你是一个耐心、准确的中文助手。',
  temperature: Number(process.env.TEMPERATURE || 0.7),
  port: Number(process.env.PORT || 3210),
  // 可选：'on' 开启深度思考（LongCat 等支持 thinking 开关的模型），留空则不传该字段
  thinking: (process.env.THINKING || '').trim().toLowerCase(),
};

if (!cfg.apiKey) {
  console.warn('[warn] .env 里没有 API_KEY，对话会返回 401，请先填写。');
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

function sendJson(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

function readBody(req, limit) {
  limit = limit || 2 * 1024 * 1024;
  return new Promise(function (resolve, reject) {
    const chunks = [];
    let size = 0;
    req.on('data', function (c) {
      size += c.length;
      if (size > limit) {
        reject(new Error('请求体超过 ' + limit + ' 字节'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', function () {
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', reject);
  });
}

function buildMessages(payload) {
  const system = String(payload.systemPrompt || cfg.systemPrompt || '').trim();
  const list = Array.isArray(payload.messages) ? payload.messages : [];
  const clean = list
    .filter(function (m) {
      return m && typeof m.content === 'string' && (m.role === 'user' || m.role === 'assistant');
    })
    .map(function (m) {
      return { role: m.role, content: m.content };
    });
  return system ? [{ role: 'system', content: system }].concat(clean) : clean;
}

async function handleChat(req, res) {
  let payload;
  try {
    payload = JSON.parse(await readBody(req));
  } catch (err) {
    return sendJson(res, 400, { error: '请求体不是合法 JSON：' + err.message });
  }

  const messages = buildMessages(payload);
  if (!messages.length || messages[messages.length - 1].role !== 'user') {
    return sendJson(res, 400, { error: '最后一条消息必须是 user' });
  }

  const body = {
    model: payload.model || cfg.model,
    messages: messages,
    stream: true,
    temperature: typeof payload.temperature === 'number' ? payload.temperature : cfg.temperature,
  };
  // 只有显式配置 THINKING=on/off 时才带上 thinking 字段，其它服务商不受影响
  if (cfg.thinking === 'on' || cfg.thinking === 'off') {
    body.thinking = { type: cfg.thinking === 'on' ? 'enabled' : 'disabled' };
  }

  let upstream;
  try {
    upstream = await fetch(cfg.baseUrl + '/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + cfg.apiKey,
      },
      body: JSON.stringify(body),
    });
  } catch (err) {
    return sendJson(res, 502, {
      error: '连接上游失败：' + err.message + '（检查 BASE_URL 与网络/代理）',
    });
  }

  if (!upstream.ok) {
    const text = await upstream.text().catch(function () {
      return '';
    });
    return sendJson(res, upstream.status, {
      error: '上游 ' + upstream.status + '：' + text.slice(0, 800),
    });
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  try {
    // 纯字节透传：不解析 SSE，上游字段变化也不会坏
    for (;;) {
      const step = await reader.read();
      if (step.done) break;
      res.write(decoder.decode(step.value, { stream: true }));
    }
  } catch (err) {
    res.write('data: ' + JSON.stringify({ error: '上游流中断：' + err.message }) + '\n\n');
  } finally {
    res.end();
  }
}

function serveStatic(req, res) {
  let urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (urlPath === '/') urlPath = '/index.html';
  const rel = urlPath.replace(/^\/+/, '');
  const file = path.join(PUBLIC, rel);
  if (rel.indexOf('..') !== -1 || !file.startsWith(PUBLIC)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Forbidden');
  }
  fs.readFile(file, function (err, data) {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not Found');
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(data);
  });
}

const server = http.createServer(function (req, res) {
  if (req.method === 'POST' && req.url === '/api/chat') {
    handleChat(req, res).catch(function (err) {
      if (!res.headersSent) sendJson(res, 500, { error: '服务器异常：' + err.message });
      else res.end();
    });
    return;
  }
  if (req.method === 'GET' && req.url === '/api/health') {
    return sendJson(res, 200, {
      ok: true,
      model: cfg.model,
      baseUrl: cfg.baseUrl,
      hasKey: Boolean(cfg.apiKey),
    });
  }
  if (req.method === 'GET' || req.method === 'HEAD') return serveStatic(req, res);
  res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Method Not Allowed');
});

server.listen(cfg.port, '127.0.0.1', function () {
  console.log('');
  console.log('  本地智能体已启动');
  console.log('  地址  http://127.0.0.1:' + cfg.port);
  console.log('  模型  ' + cfg.model);
  console.log('  上游  ' + cfg.baseUrl);
  console.log('  Key   ' + (cfg.apiKey ? cfg.apiKey.slice(0, 6) + '********' : '【未配置】'));
  console.log('');
});

process.on('SIGINT', function () {
  console.log('\n已停止');
  process.exit(0);
});
