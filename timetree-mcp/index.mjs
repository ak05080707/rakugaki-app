#!/usr/bin/env node
/**
 * TimeTree MCPコネクター（自作）
 *
 * Claude Desktop から TimeTree の予定（共有カレンダー含む）を読む・追加する・変える・消す。
 * TimeTree の公式APIは終了しているため、Web版と同じ内部APIを使う（timetree.mjs）。
 *
 * 環境変数: TIMETREE_EMAIL / TIMETREE_PASSWORD
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { getEvents, listCalendars, addEvent, updateEvent, deleteEvent } from './timetree.mjs';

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
    description: 'TimeTree の予定を取得する（繰り返し予定も日ごとに展開）。時刻は日本時間。変更・削除に使う calendarId と eventId も返す。',
    inputSchema: {
      from: z.string().optional().describe('開始日 YYYY-MM-DD（既定：今日）'),
      days: z.number().int().min(1).max(366).optional().describe('何日分（既定7）'),
      calendar: z.string().optional().describe('カレンダー名の一部（省略で全カレンダー）'),
      query: z.string().optional().describe('タイトル・メモ・場所に含む文字で絞り込み')
    }
  }, safe(a => getEvents(a)));

  const when = {
    date: z.string().describe('日付 YYYY-MM-DD'),
    start: z.string().optional().describe('開始時刻 HH:MM（日本時間）。省略で終日'),
    end: z.string().optional().describe('終了時刻 HH:MM（省略で開始の1時間後）'),
    end_date: z.string().optional().describe('終了日 YYYY-MM-DD（日をまたぐ・複数日の終日のとき）'),
    all_day: z.boolean().optional().describe('終日にするなら true')
  };

  server.registerTool('timetree_add_event', {
    title: 'TimeTree 予定を追加',
    description: 'TimeTree に予定を1件追加する。カレンダーが複数ある時は、どれに入れるかユーザーに確かめてから calendar を指定する。',
    inputSchema: {
      title: z.string().describe('予定の名前'),
      ...when,
      calendar: z.string().optional().describe('カレンダー名の一部（省略で一番上のカレンダー）'),
      location: z.string().optional(),
      note: z.string().optional().describe('メモ')
    }
  }, safe(a => addEvent(a)));

  server.registerTool('timetree_update_event', {
    title: 'TimeTree 予定を変更',
    description: 'TimeTree の予定を変える（渡した項目だけ）。calendar_id と event_id は timetree_events の結果から。日時を変える時は date を必ず渡す（時刻だけ変える時も）。繰り返し予定は全回に効くので、その場合はユーザーに確かめてから。',
    inputSchema: {
      calendar_id: z.union([z.string(), z.number()]).describe('timetree_events の calendarId'),
      event_id: z.string().describe('timetree_events の eventId'),
      title: z.string().optional(),
      date: when.date.optional(),
      start: when.start, end: when.end, end_date: when.end_date, all_day: when.all_day,
      location: z.string().optional(),
      note: z.string().optional()
    }
  }, safe(a => updateEvent(a)));

  server.registerTool('timetree_delete_event', {
    title: 'TimeTree 予定を削除',
    description: 'TimeTree の予定を消す（共有カレンダーなら他の人の画面からも消える。元に戻せない）。必ず事前に消す予定（日時・名前）をユーザーに見せて了承を得てから使うこと。',
    inputSchema: {
      calendar_id: z.union([z.string(), z.number()]).describe('timetree_events の calendarId'),
      event_id: z.string().describe('timetree_events の eventId')
    }
  }, safe(a => deleteEvent(a)));

  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await createServer().connect(new StdioServerTransport());
}
