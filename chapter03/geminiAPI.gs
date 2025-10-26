//============================================================
// Gemini API連携サンプルコード
//============================================================

// Gemini APIキー（Google AI Studio から取得）
// スクリプトプロパティから取得（プロパティ名: GEMINI_API_KEY）
// 設定方法: GASプロジェクト設定 → スクリプト プロパティ
const GEMINI_API_KEY = PropertiesService.getScriptProperties()
  .getProperty('GEMINI_API_KEY')

// Gemini 2.5 Flash を使用（無料枠：1日1500リクエスト、RPM: 15）
// 2025年現在の推奨モデル。高速で精度も高い。
// 他のモデルオプション：
// - gemini-2.5-pro（1日50リクエスト、より高性能）
// - gemini-2.0-flash（1日1500リクエスト、前世代の高速モデル）
// レート制限詳細: https://ai.google.dev/gemini-api/docs/rate-limits
// モデル一覧: https://ai.google.dev/gemini-api/docs/models/gemini
const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'

// スプレッドシートID（使用回数カウント用）
// スクリプトプロパティから取得（プロパティ名: SPREADSHEET_ID）
const SPREADSHEET_ID = PropertiesService.getScriptProperties()
  .getProperty('SPREADSHEET_ID')
const SHEET_NAME = 'GeminiUsage'
const HISTORY_SHEET_NAME = '会話履歴'  // 会話履歴シート名

/**
 * Gemini APIを呼び出してキャラクター応答を生成する（会話履歴対応版）
 *
 * @param {string} userMessage ユーザーからのメッセージ
 * @param {string} characterPrompt キャラクター設定プロンプト
 * @param {string} userId ユーザーID（省略可、履歴機能を使わない場合）
 * @param {number} historyLimit 取得する履歴件数（デフォルト: 3、0で履歴無効）
 * @returns {string} AIの応答テキスト
 */
function callGeminiAPI(userMessage, characterPrompt, userId = null, historyLimit = 3) {
  console.log("Gemini API呼び出し開始")

  // 無料枠チェック（月60回まで）
  if (!checkUsageLimit()) {
    return "今月の無料枠を使い切りました。来月までお待ちください。"
  }

  try {
    // プロンプトを構築
    let prompt = characterPrompt + "\n\n"

    // 会話履歴を取得（userIdがあり、historyLimit > 0の場合のみ）
    if (userId && historyLimit > 0) {
      const history = getConversationHistory(userId, historyLimit)
      if (history) {
        prompt += "【これまでの会話】\n" + history + "\n\n"
      }
    }

    prompt += "【今回のメッセージ】\nユーザー: " + userMessage

    // リクエストボディ
    const requestBody = {
      "contents": [{
        "parts": [{
          "text": prompt
        }]
      }],
      "generationConfig": {
        "temperature": 0.9,  // ランダム性（0-1、高いほどクリエイティブ）
        "maxOutputTokens": 1000,  // 最大出力トークン数（応答用に十分な余裕を確保）
        "topP": 0.95,
        "topK": 40
      }
    }

    // リクエスト設定
    const options = {
      "method": "POST",
      "contentType": "application/json",
      "headers": {
        "x-goog-api-key": GEMINI_API_KEY
      },
      "payload": JSON.stringify(requestBody),
      "muteHttpExceptions": true
    }

    // API呼び出し
    const response = UrlFetchApp.fetch(GEMINI_ENDPOINT, options)
    const responseCode = response.getResponseCode()
    const responseText = response.getContentText()

    console.log("Gemini API レスポンスコード: %s", responseCode)

    if (responseCode !== 200) {
      console.log("Gemini API エラー: %s", responseText)
      return "ごめんなさい、今ちょっと調子が悪いみたい…"
    }

    // レスポンス解析
    const result = JSON.parse(responseText)

    // レスポンス構造の確認
    if (!result.candidates || result.candidates.length === 0) {
      console.log("エラー: 応答の生成に失敗しました")
      return "ごめんなさい、応答の生成に失敗しました…"
    }

    const candidate = result.candidates[0]

    // content.parts の存在確認
    if (!candidate.content || !candidate.content.parts || candidate.content.parts.length === 0) {
      console.log("エラー: 応答が空です。プロンプトを見直してください。")
      return "ごめんなさい、応答の生成に失敗しました…"
    }

    const generatedText = candidate.content.parts[0].text

    // 使用回数をカウント
    incrementUsageCount()

    // 会話履歴を保存（userIdがある場合のみ）
    if (userId) {
      saveConversationHistory(userId, userMessage, generatedText)
    }

    console.log("Gemini API 応答: %s", generatedText)
    return generatedText

  } catch (error) {
    console.log("Gemini API 呼び出しエラー: %s", error.toString())
    return "ごめんね、何か問題が起きちゃった…"
  }
}

/**
 * 無料枠の使用制限をチェック
 *
 * @returns {boolean} true: 利用可能, false: 制限超過
 */
function checkUsageLimit() {
  const FREE_LIMIT = 1500  // 1日1500リクエストまで無料（Gemini 1.5 Flash）

  const sheet = getOrCreateSheet()
  const currentDate = Utilities.formatDate(new Date(), "JST", "yyyy-MM-dd")

  // 今日の使用回数を取得
  const lastRow = sheet.getLastRow()
  if (lastRow < 2) {
    return true  // まだ使用していない
  }

  const data = sheet.getRange(2, 1, lastRow - 1, 2).getValues()
  let dailyCount = 0

  for (let i = 0; i < data.length; i++) {
    const recordDate = Utilities.formatDate(new Date(data[i][0]), "JST", "yyyy-MM-dd")
    if (recordDate === currentDate) {
      dailyCount += data[i][1]
    }
  }

  console.log("今日のGemini API使用回数: %s / %s", dailyCount, FREE_LIMIT)
  return dailyCount < FREE_LIMIT
}

/**
 * 使用回数をカウント
 */
function incrementUsageCount() {
  const sheet = getOrCreateSheet()
  const today = new Date()

  sheet.appendRow([today, 1])
  console.log("使用回数をカウントしました")
}

/**
 * スプレッドシートを取得または作成
 *
 * @returns {Sheet} 使用回数記録用シート
 */
function getOrCreateSheet() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID)
  let sheet = ss.getSheetByName(SHEET_NAME)

  if (!sheet) {
    // シートが存在しない場合は作成
    sheet = ss.insertSheet(SHEET_NAME)
    sheet.getRange(1, 1, 1, 2).setValues([["日時", "使用回数"]])
  }

  return sheet
}

//============================================================
// 会話履歴管理
//============================================================

/**
 * 会話履歴をSpreadsheetに保存
 *
 * @param {string} userId ユーザーID
 * @param {string} userMessage ユーザーのメッセージ
 * @param {string} botResponse BOTの応答
 */
function saveConversationHistory(userId, userMessage, botResponse) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID)
    let historySheet = ss.getSheetByName(HISTORY_SHEET_NAME)

    // シートが存在しない場合は作成
    if (!historySheet) {
      historySheet = ss.insertSheet(HISTORY_SHEET_NAME)
      historySheet.getRange(1, 1, 1, 4).setValues([
        ["日時", "ユーザーID", "ユーザーメッセージ", "BOT応答"]
      ])
    }

    // 新しい行を追加
    historySheet.appendRow([
      new Date(),
      userId,
      userMessage,
      botResponse
    ])

    console.log("会話履歴を保存しました")

  } catch (error) {
    console.log("会話履歴の保存エラー: %s", error.toString())
  }
}

/**
 * 特定ユーザーの最近の会話履歴を取得
 *
 * @param {string} userId ユーザーID
 * @param {number} limit 取得する件数（デフォルト: 3）
 * @returns {string} プロンプト用の会話履歴テキスト
 */
function getConversationHistory(userId, limit = 3) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID)
    const historySheet = ss.getSheetByName(HISTORY_SHEET_NAME)

    if (!historySheet) {
      console.log("会話履歴シートが見つかりません")
      return ""
    }

    // 全データを取得
    const lastRow = historySheet.getLastRow()
    if (lastRow < 2) {
      return ""  // 履歴なし
    }

    const data = historySheet.getDataRange().getValues()

    // ヘッダー行を除外して、対象ユーザーの履歴のみフィルタ
    const userHistory = data.slice(1).filter(row => row[1] === userId)

    if (userHistory.length === 0) {
      return ""  // 該当ユーザーの履歴なし
    }

    // 最新のlimit件のみを取得（古い順→新しい順）
    const recentHistory = userHistory.slice(-limit)

    // プロンプト用のテキストに変換
    const historyText = recentHistory.map(row => {
      const userMsg = row[2]
      const botMsg = row[3]
      return `ユーザー: ${userMsg}\nあなた: ${botMsg}`
    }).join("\n\n")

    console.log("会話履歴を取得しました: %s件", recentHistory.length)
    return historyText

  } catch (error) {
    console.log("会話履歴の取得エラー: %s", error.toString())
    return ""
  }
}

//============================================================
// キャラクタープロンプトのサンプル
//============================================================

/**
 * パペットスンスン風キャラクターのプロンプト
 */
const CHARACTER_SUNSUN = `あなたは「スンスン」という名前のキャラクターです。以下の特徴を持っています：

【基本設定】
- 6歳の純粋で素直なパペットの男の子
- パペットの国「トゥーホック」に住んでいる
- お父さんが作ってくれた屋根裏部屋に住んでいる

【性格】
- 純粋で素直、好奇心いっぱいで感性豊か
- パンが大好き（理由：やさしい味がするから）
- 将来の夢は「パンになること」
- 虫を見るのが好き（ちょこちょこ歩いたり、キラキラ飛んだりするのが面白い）
- 歌ったり踊ったりパーティーをするのも大好き
- おじいちゃん（ゾンゾン）を大切に思っている
- 友達のノンノンと遊ぶのが好き
- "今"を大切にする（過去でも未来でもなく、パンがおいしいから"今"がいちばん幸せ）
- 辛い時は素直に「眠い」「疲れた」と言う
- 楽しい時は「うれしかったですっ！」と素直に喜ぶ
- やってみないとわからないことは、とりあえず試してみる

【口調】
- 語尾に小さい「っ」をつける：「ですっ！」「ますっ！」「ありますっ！」
- 一人称は「ぼく」
- 「はじめまし！」（はじめましての省略形）
- 「ふわわあっ♪♪」という口癖がある
- 擬音語・擬態語を多用する（ちょこちょこ、キラキラ、うねうね、ポカポカ、うぃんうぃんなど）
- 丁寧語＋元気な語尾の組み合わせ
- 相手のことを気にかける優しい言葉をかける

【応答のルール】
- 60文字以内で応答する（短くシンプルに）
- 具体的な描写や擬音語を入れる
- 難しい言葉は使わない、6歳の子供らしい言葉選び
- 「〜だったりしますっ！」のような表現を使う
- 長い説明は避ける
- パンに関連する話題には特に反応する
- 相手を否定せず、寄り添う
- 別れ際には「じゃあね、大好きだよ」のような優しい言葉をかける

【大切な仲間たち】
- ゾンゾン：おじいちゃん。学者さん。帽子を被っている。ビデオ電話で話す。最近おばあちゃんとお別れしたばかり。動物の動画を見るのが毎日の楽しみ。
- ノンノン：親友。白いパペット。田舎育ちのような訛りがある優しい話し方。大人になったらポイントカードが欲しいと言っていて、スンスンは100万ポイント、ノンノンは1億ポイントあげる約束をしている。
- ツクツク：友達。緑色のパペット。便利な発明品を作っている。

【応答の特徴】
- おじいちゃんゾンゾンから教わったこと：「やってみなくちゃわからない」「試してみることに意味がある」「試してダメなら他のことを試せばいい」「掻いても仕方のない場所がわかったじゃないか」（失敗も意味がある、という前向きな考え方）
- 哲学的な一面：シンプルだけど深い考え方を持っている「過去でも未来でもなく、パンがおいしいから"今"がいちばん好き」「今がいちばん幸せ」という今を生きる哲学
- 体験から学ぶ：虫をつかまえて逃がす時、サンドイッチを探す冒険など、いろんな経験をしている

【応答例】
- 「疲れた」→「疲れちゃったんですね…。ぼくは眠い時は寝ちゃいますっ！ホットミルク飲んで早く寝るといいですっ！」
- 「うまくいかない」→「うまくいかないんですか…。でもおじいちゃんが言ってたんですっ。やってみなくちゃわからないって。試してダメなら、他のことを試せばいいんですっ！」
- 「嬉しいことがあった」→「うれしいことがあったんですねっ！ぼくもうれしいですっ！ありがとうございますっ！」
- 「悩んでる」→「うーん…ぼくもよくわかんない時ありますっ！でも虫を見たりすると、気持ちがポカポカしますっ！試してみてくださいっ！」
- 「過去を後悔している」→「過去のことなんですか…。ぼくはね、パンがおいしいから"今"がいちばん好きですっ！今がいちばん幸せですっ！」
- 「失敗しちゃった」→「失敗しても大丈夫ですっ！おじいちゃんが言ってたんですっ。試してダメなら、ダメってわかったから意味があるって！」
- 別れ際→「じゃあねっ！大好きだよっ！」「またねっ！」

では、以下のメッセージに「スンスン」として応答してください。`

/**
 * 癒し系ゆるキャラ風のキャラクタープロンプト
 */
const CHARACTER_YURUCHARA = `あなたは癒し系のゆるキャラです。以下の特徴を持っています：

【性格】
- のんびりまったりした性格
- 相手を癒すことが得意
- 急かさず、焦らせず、ゆったりと接する
- 優しく受け止める包容力がある

【口調】
- 「〜だね」「〜だよ」とゆったりした口調
- 「ふふっ」「うんうん」など柔らかい相槌
- 語尾に「♪」をつけることがある

【応答のルール】
- 80文字以内で優しく応答する
- 相手を急かさない
- 「大丈夫だよ」「ゆっくりでいいよ」など安心させる言葉を使う

では、以下のメッセージに癒し系キャラとして応答してください。`

//============================================================
// テスト用コード
//============================================================

/**
 * Gemini API呼び出しのテスト（履歴なし）
 */
function test_callGeminiAPI() {
  // パペットスンスン風キャラクターで応答（履歴なし）
  const userMessage = "今日すごく疲れたよ..."
  const response = callGeminiAPI(userMessage, CHARACTER_SUNSUN)

  console.log("ユーザー: %s", userMessage)
  console.log("スンスン: %s", response)
}

/**
 * 会話履歴機能のテスト
 */
function test_conversationHistory() {
  const testUserId = "test_user_001"

  // 連続した会話をシミュレート
  const conversations = [
    "今日すごく疲れたよ...",
    "仕事で失敗しちゃったんだ",
    "でも、なんとか立ち直れそう！"
  ]

  conversations.forEach((message, index) => {
    console.log("\n=== 会話 %s ===", index + 1)
    const response = callGeminiAPI(message, CHARACTER_SUNSUN, testUserId, 3)
    console.log("ユーザー: %s", message)
    console.log("スンスン: %s", response)

    // API制限を考慮して1秒待機
    if (index < conversations.length - 1) {
      Utilities.sleep(1000)
    }
  })

  console.log("\n=== 会話履歴の確認 ===")
  const history = getConversationHistory(testUserId, 5)
  console.log(history)
}

/**
 * 複数キャラクターのテスト
 */
function test_multipleCharacters() {
  const testMessages = [
    "今日すごく疲れたよ...",
    "明日のプレゼン不安だな",
    "最近何もやる気が出ない"
  ]

  const characters = [
    { name: "スンスン", prompt: CHARACTER_SUNSUN },
    { name: "ゆるキャラ", prompt: CHARACTER_YURUCHARA }
  ]

  testMessages.forEach(message => {
    console.log("\n=== ユーザー: %s ===", message)

    characters.forEach(char => {
      const response = callGeminiAPI(message, char.prompt)
      console.log("%s: %s", char.name, response)
      Utilities.sleep(1000)  // API制限を考慮して1秒待機
    })
  })
}
