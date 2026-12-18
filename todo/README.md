# 工務TODO（iPhone・iPad・Windows PC 共有）＋ 自作MCPコネクター

## 全体の仕組み

```
 iPhone / iPad / PC のブラウザ ─┐
                                ├─▶ Google Apps Script（無料）─▶ Google スプレッドシート「TODO」
 LINE（自分用の公式アカウント）─┘        ▲
                                         │ API
 Claude Desktop（会社PC）─ 自作MCP ──────┘
        │               └─ PowerShell ─▶ Outlook 2019（メール・予定表・タスク）
        └─ Plaud コネクター（接続済み）… 議事録のアクションアイテムを取り込み
```

- 置き場所は Google スプレッドシート 1枚。どの端末で変えても1分以内に他の端末にも反映される
- **完了にすると**：その場で緑色になり取り消し線 → 1秒ほどで下の「✅ 完了」欄へ移動。間違えたら「元に戻す」
- 完了分は7日間表示して、その後は自動で非表示（スプレッドシートには残る）
- 並び順：⚠️期限切れ → 📌今日 → 🗓明日以降 → 📝期限なし → ✅完了
- 毎朝7時に、今日のTODOがLINEに届く（任意）

| フォルダ | 中身 |
|---|---|
| `gas/` | Apps Script に貼るファイル（Code.gs / TimeTree.gs / Index.html / appsscript.json） |
| `mcp-server/` | Claude Desktop 用の自作MCPコネクター（Node.js） |

---

## ① TODO本体を作る（15分）

1. Google ドライブで **新しいスプレッドシート** を作成（名前は「工務TODO」など）
2. メニュー **拡張機能 → Apps Script** を開く
3. 最初からある `コード.gs` の中身を消して、`gas/Code.gs` を貼り付け
4. 左の「＋」→「HTML」で `Index` という名前のファイルを作り、`gas/Index.html` を貼り付け
5. 上の関数選択で **`setup`** を選んで ▶実行 → 権限の許可を求められたら「許可」
   （「このアプリは確認されていません」→「詳細」→「安全ではないページに移動」でOK。自分のスクリプトなので問題なし）
6. 実行ログに出る **合言葉（API_KEY）** をメモ
7. 右上 **デプロイ → 新しいデプロイ** → 種類「ウェブアプリ」
   - 次のユーザーとして実行：**自分**
   - アクセスできるユーザー：**全員**（合言葉がないと開けないので中身は見られません）
8. 表示された URL（…/exec）の末尾に `?key=合言葉` を付けたものが **TODO画面のURL**

### 各端末で開く
- **iPhone / iPad**：Safari で上のURLを開く → 共有ボタン →「ホーム画面に追加」→ アプリのように使える
- **Windows PC**：Edge / Chrome で開いてブックマーク（Edge なら「…→アプリ→このサイトをアプリとしてインストール」も可）

> スクリプトを修正した時は「デプロイ → デプロイを管理 → 編集（鉛筆）→ バージョン：新バージョン」で更新。URLは変わりません。

---

## ② LINE から追加できるようにする（任意・15分）

※ 個人のLINEトークを勝手に読むことは LINE の仕様上できません。
代わりに **自分専用のLINE公式アカウント（無料）** を作り、そこに送ったものがTODOになる仕組みです。
人から来たLINEをTODOにしたい時は、そのメッセージを長押し →「転送」でこのアカウントへ。

1. [LINE Developers](https://developers.line.biz/) にLINEアカウントでログイン → プロバイダー作成 → **Messaging API チャネル** を作成
2. チャネルの「Messaging API設定」で **チャネルアクセストークン（長期）** を発行してコピー
3. Apps Script の **プロジェクトの設定（歯車）→ スクリプト プロパティ** に追加
   - `LINE_CHANNEL_ACCESS_TOKEN` ＝ コピーしたトークン
4. 「Messaging API設定」の **Webhook URL** に `①のURL…/exec?key=合言葉` を入れて「検証」→「Webhookの利用」をオン
5. 同じ画面の「応答メッセージ」「あいさつメッセージ」はオフ（LINE Official Account Manager 側で設定）
6. QRコードで友だち追加 → **最初にメッセージを送った人（自分）が持ち主として登録** されます

### LINE での使い方
| 送る内容 | 動き |
|---|---|
| `A邸 見積提出` | 期限なしで追加 |
| `明日 B現場 確認` / `今日 …` / `明後日 …` | 期限付きで追加 |
| `10/3 山田様に電話` | 10月3日期限で追加 |
| `!山口さんに電話` / `至急 …` | 🔥至急で追加 |
| `一覧` | 未完了の一覧が返ってくる |
| `完了 2` | 一覧の2番を完了に |
| `予定 10/30 14:00 A邸 打合せ` | TimeTree に予定を入れる（下の「LINE → TimeTree」の設定が必要） |

毎朝7時に「おはようございます☀️」と今日のTODOが届きます（無料枠は月200通なので1日1通なら余裕）。

---

## ③ 自作MCPコネクターを Claude Desktop に入れる（会社PC・10分）

Outlook 2019 は Microsoft 365 と違ってクラウドAPIがないため、**PC上のOutlookを直接操作する方式（COM）** にしています。
Outlook 2019 が入っている Windows PC の Claude Desktop で使います。

**かんたん版**：`mcp-server/install.ps1` の中身を PowerShell に貼り付けて Enter（URLと合言葉を聞かれます）。
Node.js のインストール・ダウンロード・Claude Desktop の設定・接続確認まで自動で行います。終わったら Claude Desktop を再起動。

**手動でやる場合**

1. [Node.js](https://nodejs.org/ja)（LTS版）をインストール
2. このリポジトリの `todo/mcp-server` フォルダを PC に置く（例：`C:\tools\komu-todo-mcp`）
3. そのフォルダで PowerShell を開き `npm install`
4. Claude Desktop → 設定 → 開発者 →「構成を編集」で `claude_desktop_config.json` を開き、次を追加

```json
{
  "mcpServers": {
    "komu-todo": {
      "command": "node",
      "args": ["C:\\tools\\komu-todo-mcp\\index.mjs"],
      "env": {
        "TODO_API_URL": "https://script.google.com/macros/s/xxxxxxxx/exec",
        "TODO_API_KEY": "①でメモした合言葉"
      }
    }
  }
}
```

5. Claude Desktop を再起動 → 🔨アイコンに `komu-todo` のツールが出ればOK

### 使えるツール
| ツール | 内容 |
|---|---|
| `todo_list` / `todo_add` / `todo_add_many` / `todo_complete` / `todo_update` / `todo_delete` | TODOの操作 |
| `line_messages` | LINEに送ったメッセージの履歴 |
| `timetree_calendars` / `timetree_events` | TimeTree の予定（読み取りのみ・繰り返し予定も展開） |
| `outlook_recent_mails` | 受信トレイの直近メール（未読のみも可） |
| `outlook_flagged_mails` | フラグ付き（要対応）メール |
| `outlook_search_mails` | キーワードでメール検索 |
| `outlook_calendar` | 予定表 |
| `outlook_tasks` | Outlookのタスク |
| `outlook_flag_done` | メールのフラグを完了に |
| `outlook_move_to_deleted` | 不要メールを「削除済みアイテム」へ移動（元に戻せる） |

### Claude への頼み方（例）
- 「Outlookのフラグ付きメールをTODOに入れて。期限が書いてあれば期限も」
- 「今日の未読メールから、返事や対応が必要なものだけTODOにして」
- 「Plaudの今日の会議から、私の担当分をTODOに追加して」（Plaudコネクターと組み合わせ）
- 「今日のTODOとOutlookの予定をまとめて、朝の段取りを出して」
- 「1週間分の広告メールを一覧にして。〇〇ショップは除外。OKなら削除済みへ」

### TimeTree（任意）
TimeTree の公式APIは終了しているため、Web版（timetreeapp.com）と同じ内部APIでログインして**読み取りのみ**行います（`mcp-server/timetree.mjs`）。
TimeTree 側の仕様変更で動かなくなる可能性があります。

1. TimeTree にメールアドレス＋パスワードでログインできる状態にする（LINE/Apple/Google ログインの場合はアプリでメールアドレスを登録）
2. Claude を終了 → `mcp-server/setup-timetree.ps1` の中身を PowerShell に貼り付けて Enter（メールアドレスとパスワードを聞かれます）
3. Claude を起動して「TimeTreeの今週の予定を見せて」

ログイン情報はこのPCの `claude_desktop_config.json`（`TIMETREE_EMAIL` / `TIMETREE_PASSWORD`）にだけ保存されます。

### うまく動かない時
- **「プログラムがOutlookにアクセスしようとしています」と出る** … ウイルス対策ソフトが古いと出ます。「許可」でOK。毎回出る場合は Outlook の「ファイル→オプション→セキュリティセンター→プログラムによるアクセス」を確認
- **Outlookのツールがエラー** … Outlook を起動した状態で試す
- **TODOツールがエラー** … `TODO_API_URL` が `/exec` で終わっているか、合言葉が正しいかを確認

---

## LINE → TimeTree（予定を入れる・任意）
LINE で `予定 …` と送ると、Apps Script（`gas/TimeTree.gs`）が TimeTree に予定を入れます。読み取りと同じく非公式の仕組みなので、TimeTree 側の仕様変更で止まることがあります。
入れられなかった時は LINE に「⚠️」で知らせ、代わりに TODO に入れます。

| 送り方 | 入る予定 |
|---|---|
| `予定 10/30 14:00 A邸 打合せ` | 10/30 14:00〜15:00（終わりを書かなければ1時間） |
| `予定 明日 9時半-11時 B現場 立会い` | 明日 9:30〜11:00（`今日` `明後日` `10月31日(土)` `午後2時` もOK） |
| `予定 11/3 社内清掃` | 11/3 終日 |

1. Apps Script に `TimeTree.gs` を追加（＋ → スクリプト → 名前 `TimeTree`）、`Code.gs` も最新に貼り替え
2. スクリプト プロパティに `TIMETREE_EMAIL` / `TIMETREE_PASSWORD` / `TIMETREE_CALENDAR`（入れるカレンダー名の一部）を追加
3. 関数 `testTimeTree` を ▷実行 → 「準備OKです」と出ればOK（テスト予定を作ってすぐ消します）
4. デプロイを管理 → 鉛筆 → 新バージョン

## 「現場」列と id（2026/12/18〜）

- TODO シートの L列「現場」に現場名が入る。新しい TODO はタイトル・メモから「現場一覧」シートの言葉を探して自動で入る（現場が増えたら「現場一覧」に1行足す）。
- id（A列）は書式なしテキストで書く。`0e…` のような数字に見える id は作らない。
- 既存シートの直しは Apps Script で `fixIdsAndSites()` を1回実行。詳しくは [docs/変更記録_2026-12-18_ID修正と現場列.md](docs/変更記録_2026-12-18_ID修正と現場列.md)。

## Plaud 連携の確認結果（2026/9/28）
- Claude の Plaud コネクターは **接続OK**（アカウント akira1 で録音一覧・要約が読める状態）
- 自作MCPに Plaud 機能は入れていません。Claude 側で「Plaud を読む → `todo_add_many` で登録」とつなげます
- 議事録ID を `ref` に入れるので、同じ会議を2回取り込んでも二重登録されません

## 今後（Flutter 版）
データはスプレッドシート＋Apps Script の API（`doPost` の `list / add / update / setDone / delete`）なので、
Flutter でネイティブアプリを作る時も、このAPIをそのまま使えます。
