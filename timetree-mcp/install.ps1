& {
# TimeTree MCPコネクター インストーラー（Windows PowerShell に貼り付けて Enter）
# 先に Claude Desktop を終了しておくこと。
# 1) Node.js が無ければ入れる  2) コネクターを %USERPROFILE%\timetree-mcp に置く
# 3) TimeTree にログインできるか確認  4) Claude Desktop の設定に timetree を追加
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
[Console]::OutputEncoding = [Text.Encoding]::UTF8

Write-Host "`n[1/4] Node.js を確認しています…" -ForegroundColor Cyan
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host '  Node.js をインストールします（「このアプリがデバイスに変更を加えることを許可しますか」→ はい）'
  winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Node.js が見つかりません。https://nodejs.org/ja から LTS 版を入れてから、もう一度貼り付けてください。' }
}
$node = (Get-Command node).Source
Write-Host "  OK: $(& $node -v)"

Write-Host "`n[2/4] コネクターをダウンロードしています…" -ForegroundColor Cyan
$dir = Join-Path $env:USERPROFILE 'timetree-mcp'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$base = 'https://raw.githubusercontent.com/ak05080707/rakugaki-app/claude/practical-bohr-07lnjy/timetree-mcp'
foreach ($f in 'index.mjs', 'timetree.mjs', 'configure.mjs', 'package.json', 'package-lock.json') {
  Invoke-WebRequest -UseBasicParsing -Uri "$base/$f" -OutFile (Join-Path $dir $f)
}
Push-Location $dir
try { & npm.cmd install --omit=dev --no-audit --no-fund | Out-Host } finally { Pop-Location }
if ($LASTEXITCODE -ne 0) { throw 'npm install に失敗しました' }
Write-Host "  OK: $dir"

Write-Host "`n[3/4] TimeTree のログイン情報を入力してください" -ForegroundColor Cyan
$email = (Read-Host '  TimeTree のメールアドレス').Trim()
$sec = Read-Host '  TimeTree のパスワード（入力しても画面には出ません）' -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
try { $pw = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
$env:TIMETREE_EMAIL = $email
$env:TIMETREE_PASSWORD = $pw
$env:TT_MODULE = 'file:///' + ((Join-Path $dir 'timetree.mjs') -replace '\\', '/')
$js = "import(process.env.TT_MODULE).then(m => m.listCalendars()).then(c => console.log('OK ' + c.map(x => x.name).join(' / ')), e => console.log('NG ' + e.message))"
$out = (& $node -e $js | Out-String).Trim()
if ($out -notlike 'OK *') {
  Write-Host "  $out" -ForegroundColor Yellow
  Write-Host '  ログインできなかったので、設定は保存していません。メールアドレスとパスワードを確かめて、もう一度貼り付けてください。' -ForegroundColor Yellow
  return
}
Write-Host "  OK: カレンダー → $($out.Substring(3))"

Write-Host "`n[4/4] Claude Desktop の設定に追加しています…" -ForegroundColor Cyan
& $node (Join-Path $dir 'configure.mjs') | Out-Host
if ($LASTEXITCODE -ne 0) { throw 'Claude Desktop の設定に失敗しました' }
Write-Host "`n完了しました。Claude Desktop を起動してください。" -ForegroundColor Green
}
