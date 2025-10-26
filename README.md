# 推しキャラを召喚！LINE BOTで実現する日常 - サンプルコード

「推しキャラを召喚！LINE BOTで実現する日常」で使用するサンプルコードです。

LINE Messaging API、Google Apps Script、Gemini AIを組み合わせて、完全無料で推しキャラBOTを作成できます。

## 本書について

本書では、辛い時や疲れた時に推しキャラクターと話せるLINE BOTの作り方を解説しています。
章ごとにディレクトリを分けてサンプルコードを提供しています。

## ディレクトリ構成

```
sample_code/
├── chapter02/          # 第2章：LINE BOTの基礎設定
│   └── replyMessage.gs # キーワードマッチング版BOT
│
└── chapter03/          # 第3章：Gemini APIでキャラクター作成
    ├── replyMessage.gs # Gemini統合版BOT
    └── geminiAPI.gs    # Gemini API呼び出し関数
```

## 第2章（chapter02/）

LINE BOTの基本機能を実装したサンプルコードです。

### 機能
- キーワードマッチング（"機能追加"など）
- ランダムメッセージ応答
- LINE絵文字対応
- 応用機能：グループ/ルームからの退出

### ファイル
- `replyMessage.gs` - LINE BOTのメイン処理

### 使い方
1. `replyMessage.gs` の `ACCESS_TOKEN` を設定
2. GASプロジェクトにコピー
3. デプロイしてWebhook URLを取得
4. LINE DevelopersでWebhook URLを設定

## 第3章（chapter03/）

Gemini APIと統合した完全版のサンプルコードです。

### 機能
- 第2章の全機能
- Gemini API連携
- キャラクター応答（スンスン風、ゆるキャラ）
- 会話履歴機能
- 使用量トラッキング

### ファイル
- `replyMessage.gs` - LINE BOTのメイン処理（Gemini統合版）
- `geminiAPI.gs` - Gemini API呼び出し関数、キャラクタープロンプト定義

### 使い方
1. Google AI StudioでGemini APIキーを取得
2. Googleスプレッドシートを作成（GeminiUsage、会話履歴シート）
3. GASのスクリプトプロパティに以下を設定：
   - `GEMINI_API_KEY`: Gemini APIキー
   - `SPREADSHEET_ID`: スプレッドシートID
4. `replyMessage.gs` の `ACCESS_TOKEN` を設定
5. 両方のファイルをGASプロジェクトにコピー
6. デプロイしてWebhook URLを取得
7. LINE DevelopersでWebhook URLを設定

## 注意事項

- サンプルコード内の `<チャンネルアクセストークン>` は必ず実際のトークンに置き換えてください
- APIキーやアクセストークンをGitHubなどに公開しないよう注意してください
- 無料枠の制限に注意してください：
  - LINE: 月200通
  - Gemini API: 1日1500リクエスト（Gemini 2.5 Flash、執筆時点：2025年10月）

## サポート

詳細な説明は本文を参照してください。
質問や問題がある場合は、本書のGitHubリポジトリのIssuesをご利用ください。

## リンク

- パペットスンスン（モチーフ元）: https://puppetsunsun.com/

## 著者

@megusunu
- Twitter: https://twitter.com/megusunu
- Mail: megusunu@gmail.com

## ライセンス

本サンプルコードは学習・個人利用目的で自由に使用できます。
商用利用の際は著者にご連絡ください。
