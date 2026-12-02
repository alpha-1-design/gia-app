import { Buffer } from 'node:buffer';
import { timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { homedir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { URL } from 'node:url';

const port = Number(process.env.OLLAMA_PROXY_PORT || 11435);
const tokenPath = process.env.OLLAMA_PROXY_TOKEN_FILE
  || join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'gia-app', 'ollama-proxy.token');
const token = readFileSync(tokenPath, 'utf8').trim();
const expectedToken = Buffer.from(token);
const allowedRoutes = new Set(['GET /v1/models', 'POST /v1/chat/completions']);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('OLLAMA_PROXY_PORT must be a valid TCP port.');
}
if (expectedToken.length < 32) {
  throw new Error('The proxy token file must contain at least 32 bytes.');
}

function setCorsHeaders(response) {
  response.setHeader('Access-Control-Allow-Origin', '*');
  response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  response.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  response.setHeader('Access-Control-Max-Age', '600');
}

function isAuthorized(header) {
  const match = /^Bearer ([^\s]+)$/.exec(header || '');
  if (!match) return false;
  const supplied = Buffer.from(match[1]);
  return supplied.length === expectedToken.length && timingSafeEqual(supplied, expectedToken);
}

const server = createServer((incoming, outgoing) => {
  setCorsHeaders(outgoing);
  const pathname = new URL(incoming.url || '/', 'http://localhost').pathname;
  const route = `${incoming.method} ${pathname}`;

  if (incoming.method === 'OPTIONS') {
    outgoing.statusCode = allowedRoutes.has(`GET ${pathname}`) || allowedRoutes.has(`POST ${pathname}`) ? 204 : 404;
    outgoing.end();
    return;
  }

  if (!allowedRoutes.has(route)) {
    outgoing.statusCode = 404;
    outgoing.end();
    return;
  }

  if (!isAuthorized(incoming.headers.authorization)) {
    outgoing.statusCode = 401;
    outgoing.setHeader('WWW-Authenticate', 'Bearer');
    outgoing.end('Unauthorized');
    return;
  }

  const upstream = request({
    hostname: '127.0.0.1',
    port: 11434,
    method: incoming.method,
    path: incoming.url,
    headers: incoming.headers['content-type'] ? { 'content-type': incoming.headers['content-type'] } : {},
  }, (upstreamResponse) => {
    outgoing.statusCode = upstreamResponse.statusCode || 502;
    for (const header of ['content-type', 'content-length', 'cache-control']) {
      const value = upstreamResponse.headers[header];
      if (value) outgoing.setHeader(header, value);
    }
    upstreamResponse.pipe(outgoing);
  });

  upstream.on('error', () => {
    if (!outgoing.headersSent) {
      outgoing.statusCode = 502;
      outgoing.setHeader('Content-Type', 'application/json');
      outgoing.end(JSON.stringify({ error: 'Ollama upstream unavailable' }));
    } else {
      outgoing.destroy();
    }
  });

  outgoing.on('close', () => {
    if (!outgoing.writableEnded) upstream.destroy();
  });

  incoming.pipe(upstream);
});

server.requestTimeout = 0;
server.listen(port, '0.0.0.0', () => {
  process.stdout.write(`Ollama auth proxy listening on port ${port}; upstream is localhost:11434.\n`);
});
