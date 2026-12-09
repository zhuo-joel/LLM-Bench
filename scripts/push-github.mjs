#!/usr/bin/env node
// 通过 GitHub REST API 推送当前 git 树（适配沙箱只放行 api.github.com 的环境）。
// token 不落盘，仅从环境变量读取：
//   GITHUB_TOKEN=xxx node scripts/push-github.mjs
// 可选环境变量：REPO=owner/name（默认 zhuo-joel/LLM-Bench）、BRANCH=main

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const TOKEN = process.env.GITHUB_TOKEN || '';
const REPO = process.env.REPO || 'zhuo-joel/LLM-Bench';
const BRANCH = process.env.BRANCH || 'main';
const API = 'https://api.github.com';

if (!TOKEN) {
  console.error('缺少 GITHUB_TOKEN 环境变量。');
  console.error('请在 https://github.com/settings/tokens 生成一个带 repo 权限的 Token 后：');
  console.error('  GITHUB_TOKEN=xxx node scripts/push-github.mjs');
  process.exit(1);
}

async function gh(method, path, body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'llm-bench-push',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    const msg = json?.message || text.slice(0, 200);
    throw new Error(`${method} ${path} → HTTP ${res.status}: ${msg}`);
  }
  return json;
}

// 1) 收集待推送文件及其 git 模式
const lsOut = execFileSync('git', ['ls-files', '-s'], { encoding: 'utf8' }).trim();
const files = lsOut
  .split('\n')
  .filter(Boolean)
  .map((line) => {
    // 格式：<mode> <sha> <stage>\t<path>（行首可能有空格）
    const m = /^\s*(\d+)\s+([0-9a-f]{40})\s+\d+\t(.+)$/.exec(line);
    if (!m) throw new Error(`无法解析 git ls-files 行: ${JSON.stringify(line)}`);
    return { mode: m[1], path: m[3] };
  });
console.log(`待推送 ${files.length} 个文件`);

// 2) 逐文件创建 blob（base64）。
// 注意：fine-grained token 对「完全为空」的仓库无法直接创建 blob（409 Repository is empty），
// 先用 Contents API 写入第一个文件激活仓库，再走 Git Data API 推其余文件并基于首个 commit 续写。
const message = execFileSync('git', ['log', '-1', '--pretty=%B'], { encoding: 'utf8' }).trim();

let baseParent = [];
let lastSha = null;
let activatedFirst = false; // 仅当本次用 Contents API 写入了首个文件才为 true
// 探测仓库是否已有首个提交
try {
  const ref = await gh('GET', `/repos/${REPO}/git/refs/heads/${BRANCH}`);
  lastSha = ref.object.sha;
  baseParent = [lastSha];
} catch (e) {
  if (!/404|Not Found|409|empty/.test(e.message)) throw e;
  // 仓库为空：用 Contents API 写第一个文件激活
  const first = files[0];
  const content = readFileSync(first.path).toString('base64');
  const put = await gh('PUT', `/repos/${REPO}/contents/${encodeURI(first.path)}`, {
    message: `初始化：${first.path}`,
    content,
    branch: BRANCH,
  });
  lastSha = put.commit.sha;
  baseParent = [lastSha];
  activatedFirst = true;
  console.log(`仓库为空，已用 Contents API 激活：${first.path} → ${lastSha.slice(0, 7)}`);
}

const tree = [];
const startIdx = activatedFirst ? 1 : 0; // 仅空仓库激活时跳过首个文件
for (let i = startIdx; i < files.length; i++) {
  const f = files[i];
  const content = readFileSync(f.path);
  const blob = await gh('POST', `/repos/${REPO}/git/blobs`, {
    content: content.toString('base64'),
    encoding: 'base64',
  });
  tree.push({
    path: f.path,
    mode: f.mode === '100755' ? '100755' : '100644',
    type: 'blob',
    sha: blob.sha,
  });
  process.stdout.write(`  blob ${i + 1}/${files.length}  ${f.path}\n`);
}

// 3) 基于首个 commit 的 tree 续写（保留已写入的首个文件）
const baseTree = lastSha ? (await gh('GET', `/repos/${REPO}/git/commits/${lastSha}`)).tree.sha : undefined;
const treeRes = await gh('POST', `/repos/${REPO}/git/trees`, {
  tree,
  ...(baseTree ? { base_tree: baseTree } : {}),
});
console.log(`tree 创建完成：${treeRes.sha}`);

// 4) 创建 commit（首个文件已存在时以其为父提交）
const commitRes = await gh('POST', `/repos/${REPO}/git/commits`, {
  message,
  tree: treeRes.sha,
  parents: baseParent,
});
console.log(`commit 创建完成：${commitRes.sha}`);

// 5) 指向 ref（空仓库直接创建；已存在则更新）
try {
  await gh('POST', `/repos/${REPO}/git/refs`, {
    ref: `refs/heads/${BRANCH}`,
    sha: commitRes.sha,
  });
  console.log(`ref refs/heads/${BRANCH} 已创建`);
} catch (e) {
  if (/Reference already exists|422/.test(e.message)) {
    await gh('PATCH', `/repos/${REPO}/git/refs/heads/${BRANCH}`, {
      sha: commitRes.sha,
      force: true,
    });
    console.log(`ref refs/heads/${BRANCH} 已更新（force）`);
  } else {
    throw e;
  }
}

console.log(`\n推送成功：https://github.com/${REPO}`);
