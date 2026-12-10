#!/usr/bin/env node
/**
 * TimeTree MCPコネクター（自作・読み取り専用）
 *
 * Claude Desktop から TimeTree の予定（共有カレンダー含む）を読めるようにする。
 * TimeTree の公式APIは終了しているため、Web版と同じ内部APIを使う（timetree.mjs）。
 *
 * 環境変数: TIMETREE_EMAIL / TIMETREE_PASSWORD
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { getEvents, listCalendars } from './timetree.mjs';

const ok = obj => ({ content: [{ type: 'text', text: typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2) }] });
const safe = fn => async args => {
  try { return ok(await fn(args)); } catch (e) { return { content: [{ type: 'text', text: 'エラー: ' + e.message }], isError: true }; }
};

export function createServer() {
  const server = new McpServer({ name: 'timetree', version: '1.0.0' });

  server.registerTool('timetree_calendars', {
    title: 'TimeTree カレンダー一覧',
    description: 'TimeTree のカレンダー（共有カレンダー含む）の名前一覧を取得する。',
    inputSchema: {}
  }, safe(() => listCalendars()));

  server.registerTool('timetree_events', {
    title: 'TimeTree 予定',
    description: 'TimeTree の予定を取得する（繰り返し予定も日ごとに展開）。時刻は日本時間。読み取り専用で、予定の追加・変更はできない。',
    inputSchema: {
      from: z.string().optional().describe('開始日 YYYY-MM-DD（既定：今日）'),
      days: z.number().int().min(1).max(366).optional().describe('何日分（既定7）'),
      calendar: z.string().optional().describe('カレンダー名の一部（省略で全カレンダー）'),
      query: z.string().optional().describe('タイトル・メモ・場所に含む文字で絞り込み')
    }
  }, safe(a => getEvents(a)));

  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await createServer().connect(new StdioServerTransport());
}
