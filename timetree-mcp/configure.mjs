#!/usr/bin/env node
/**
 * Claude Desktop の設定（claude_desktop_config.json）に timetree を登録する。
 * 通常版（%APPDATA%\Claude）と Microsoft Store 版（%LOCALAPPDATA%\Packages\Claude_*）の両方に書く。
 * ほかの MCP サーバーの設定はそのまま残す。元のファイルは .bak に残す。
 * 環境変数 TIMETREE_EMAIL / TIMETREE_PASSWORD を使う。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const { TIMETREE_EMAIL: email, TIMETREE_PASSWORD: pw } = process.env;
if (!email || !pw) { console.log('NG: メールアドレスとパスワードがありません'); process.exit(1); }

const targets = [];
if (process.env.APPDATA) targets.push(path.join(process.env.APPDATA, 'Claude', 'claude_desktop_config.json'));
const pkgs = process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Packages');
if (pkgs && fs.existsSync(pkgs)) {
  for (const d of fs.readdirSync(pkgs).filter(d => d.startsWith('Claude_'))) {
    targets.push(path.join(pkgs, d, 'LocalCache', 'Roaming', 'Claude', 'claude_desktop_config.json'));
  }
}

const entry = { command: process.execPath, args: [path.join(here, 'index.mjs')], env: { TIMETREE_EMAIL: email, TIMETREE_PASSWORD: pw } };
for (const file of targets) {
  let cfg = {};
  if (fs.existsSync(file)) {
    fs.copyFileSync(file, file + '.bak');
    const text = fs.readFileSync(file, 'utf8').replace(/^﻿/, '');
    try { cfg = text.trim() ? JSON.parse(text) : {}; } catch { console.log(`  ⚠ 壊れていた設定を作り直します（元は ${file}.bak）`); }
  }
  cfg.mcpServers = { ...(cfg.mcpServers && typeof cfg.mcpServers === 'object' ? cfg.mcpServers : {}), timetree: entry };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(cfg, null, 2));
  console.log(`  OK: ${file}`);
}
