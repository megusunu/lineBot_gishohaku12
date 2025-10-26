//============================================================
// めぐすぬBOT メッセージReply処理（Gemini統合版）
//============================================================
//
// 【このサンプルコードについて】
// 本文で解説している以下の機能を統合したサンプルコードです：
// - 第2章：キーワードマッチング、ランダムメッセージ、絵文字対応
// - 第3章：Gemini API連携、キャラクター応答、会話履歴機能
// - 応用機能：グループ/ルームからの退出機能、ユーザー名取得
//
// 【前提条件】
// - geminiAPI.gs ファイルが同じGASプロジェクト内に存在すること
// - スクリプトプロパティに以下が設定されていること：
//   - GEMINI_API_KEY: Gemini API キー
//   - SPREADSHEET_ID: 使用量・会話履歴記録用のスプレッドシートID
//
// 【使い方】
// 1. ACCESS_TOKENにLINE BOTのチャンネルアクセストークンを設定
// 2. GASにデプロイしてWebhook URLを取得
// 3. LINE DevelopersコンソールでWebhook URLを設定
// 4. geminiAPI.gs と一緒に動作させる
//
// 【参考URL】
// - LINE絵文字リスト: https://developers.line.biz/ja/docs/messaging-api/emoji-list/
// - Messaging APIリファレンス: https://developers.line.biz/ja/reference/messaging-api/
//============================================================

//============================================================
// 定数定義
//============================================================

// めぐすぬ（LINE BOT）のアクセストークン
// LINE Developers > Messaging API設定 > チャンネルアクセストークン から取得
const ACCESS_TOKEN = '<チャンネルアクセストークン>'

// LINE Messaging APIのエンドポイント
const REPLY_ENDPOINT   = 'https://api.line.me/v2/bot/message/reply'
const GROUP_ENDPINT    = 'https://api.line.me/v2/bot/group/'
const ROOM_ENDPINT     = 'https://api.line.me/v2/bot/room/'
const PROFILE_ENDPOINT = 'https://api.line.me/v2/bot/profile/'

// BOTの名前（退出機能で使用）
const BOT_NAME         = 'めぐすぬ'

//============================================================
// メイン処理
//============================================================

/**
 * LINEからPOSTリクエストとしてメッセージを受信したときの実行処理
 *
 * @param {*} event LINEからの送信イベント
 * @returns
 */
function doPost(event) {
  console.log("Start: event: %s", JSON.stringify(event))

  // Botに送付されたメッセージの解析
  const eventJson = JSON.parse(event.postData.contents)
    // 送信イベント元に応答するためのトークン。
  const replyToken = eventJson.events[0].replyToken
    // 受け取ったメッセージ
  const sentMessage = eventJson.events[0].message.text
    // 送信元のtypeを取得する。typeは、user、group、roomのいづれか
  const sourceType = eventJson.events[0].source.type
    // 送信元のuserIdを取得する（応用機能で使用）
  const userId = eventJson.events[0].source.userId

  //---------------------------------------------------------
  // 応答メッセージを定義する
  //---------------------------------------------------------
  let replyMessage = ""

  // 返答するランダムメッセージ定義（絵文字対応版）
  // text: メッセージ本文（$は絵文字のプレースフォルダ）
  // emojis: 絵文字情報の配列
  //   - index: プレースフォルダの位置（0から数える）
  //   - productId: LINE絵文字のプロダクトID
  //   - emojiId: LINE絵文字のID
  const randomMessages = [
    { text: "わくわく$",
      emojis: [{index: 4, productId: "5ac21184040ab15980c9b43a", emojiId: "013"}] },
    { text: "わー$楽しみにしている$$",
      emojis: [{index: 2, productId: "5ac21184040ab15980c9b43a", emojiId: "020"},
               {index:11, productId: "5ac21184040ab15980c9b43a", emojiId: "016"},
               {index:12, productId: "5ac21184040ab15980c9b43a", emojiId: "016"}] }
  ]

  //---------------------------------------------------------
  // 後処理を定義する（応用機能：遅延実行）
  //---------------------------------------------------------
  // メッセージ送信後に実行したい処理を保持
  // 例：グループからの退出など、応答メッセージを送ってから実行したい処理
  let finalProcesses = ''

  //---------------------------------------------------------
  // 特定のメッセージを含む場合の処理
  //---------------------------------------------------------

  // パターン定義
  const patterns_1 = ["機能追加"]                    // 基本機能：機能追加キーワード
  const patterns_2 = ["機能を", "追加"]              // 基本機能：機能を追加キーワード
  const patterns_3 = [BOT_NAME, "どっかいけ"]       // 応用機能：退出キーワード

  if (includeAllPatterns(sentMessage, patterns_1) ||
    includeAllPatterns(sentMessage, patterns_2)) {
    //-----------------------------------------------------
    // 【基本機能】"機能追加"のメッセージの時、ランダムメッセージを応答する
    //-----------------------------------------------------
    // ランダムメッセージから1つ選ぶ
    replyMessage = randomMessages[Math.floor(Math.random() * (randomMessages.length))]

  } else if (includeAllPatterns(sentMessage, patterns_3)) {
    //-----------------------------------------------------
    // 【応用機能】退出のメッセージの時、ルームから退出する
    //-----------------------------------------------------
    // このセクションは応用機能です。基本機能のみ必要な場合は削除してください。

    // ユーザー名を取得して、退出メッセージを作成
    const userName = getDisplayname(userId)

    replyMessage = {
      text: userName + 'なんてきらいやーーー$$$',
      emojis: [{index: userName.length +10, productId: "5ac21184040ab15980c9b43a", emojiId: "014"},
               {index: userName.length +11, productId: "5ac21184040ab15980c9b43a", emojiId: "014"},
               {index: userName.length +12, productId: "5ac21184040ab15980c9b43a", emojiId: "014"}]
    }

    console.log("sourceType: %s", sourceType)
    // 送信元のタイプに応じて退出処理を設定
    switch (sourceType)
    {
      case 'group':
        // グループからの退出
        finalProcesses = function(){
          leaveGroup(eventJson.events[0].source.groupId)
        }
        break

      case 'room':
        // ルームからの退出
        finalProcesses = function(){
          leaveRoom(eventJson.events[0].source.roomId)
        }
        break

      default:
        // それ以外（個人チャット）は何もしない
        break
    }

  } else {
    //-----------------------------------------------------
    // 【第3章の機能】その他のメッセージは、Gemini APIで応答する
    //-----------------------------------------------------
    // geminiAPI.gs の callGeminiAPI() 関数を呼び出す
    // CHARACTER_SUNSUN は geminiAPI.gs で定義されているキャラクタープロンプト

    try {
      // Gemini APIを呼び出してキャラクター応答を取得（会話履歴あり）
      const geminiResponse = callGeminiAPI(sentMessage, CHARACTER_SUNSUN, userId, 3)

      // Gemini からの応答をそのまま返信
      // 注：Gemini の応答には絵文字が含まれないため、text のみのメッセージとして返す
      replyMessage = {
        text: geminiResponse,
        emojis: []
      }
    } catch (error) {
      // エラーが発生した場合は、エラーメッセージを返す
      console.error("Gemini API呼び出しエラー:", error)
      replyMessage = {
        text: "ごめんなさい、今ちょっと調子が悪いみたいです...",
        emojis: []
      }
    }
  }

  //---------------------------------------------------------
  // 応答メッセージを送信する
  //---------------------------------------------------------
  // 応答しなくていい場合は、returnする
  if ( !replyMessage ) {
    return
  }

  // リクエストヘッダー
  const headers = {
    'Content-Type'  : 'application/json; charset=UTF-8',
    'Authorization' : 'Bearer ' + ACCESS_TOKEN
  }

  // リクエストボディ
  const message = {
    "type" : "text",
    "text" : replyMessage["text"]
  }

  // emojisが空でない場合のみ追加
  if (replyMessage["emojis"] && replyMessage["emojis"].length > 0) {
    message["emojis"] = replyMessage["emojis"]
  }

  const payload = {
    "replyToken" : replyToken,
    "messages" : [message]
  }

  // 応答メッセージを設定する
  const params = {
    "headers" : headers,
    "method"  : "post",
    "payload" : JSON.stringify(payload),
    "muteHttpExceptions": true
  }

  // 応答メッセージを送る
  console.log("replyMessage: %s", JSON.stringify(params))
  const ret = UrlFetchApp.fetch(REPLY_ENDPOINT, params)
  console.log("Return: %s", ret)

  //---------------------------------------------------------
  // 遅延処理（最後に実行したい処理）があれば実行する
  //---------------------------------------------------------
  // 【応用機能】メッセージ送信後に実行する処理
  // 例：グループからの退出など
  if (finalProcesses != '') {
    console.log("finalProcesses:")
    const final = finalProcesses()
    console.log("finalProcesses: final: %s", final)
  }
}

//============================================================
// ヘルパー関数（基本機能）
//============================================================

/**
 * sorceに文字列（正規表現も可）リストをすべて含むかの確認
 *
 * @param {string} source チェック対象の文字列
 * @param {string[]} patterns チェックする文字列（正規表現も可）のリスト。
 * @returns {boolean} sourceにpatternsすべてを含む場合、trueを返す
 */
function includeAllPatterns(source, patterns) {
  let ret = true // 返値デフォルト

  for ( let i = 0; i < patterns.length; i++ ) {
    if (source.search(patterns[i]) === -1) {
      // 一致しないパターンがあったので、終了する
      ret = false
      break
    }
  }
  return ret
}

//============================================================
// 応用機能の関数群
//============================================================
// 以下の関数は応用機能です。基本機能のみ必要な場合は削除してください。

/**
 * グループからの退出
 *
 * @param {string} groupId グループID
 */
function leaveGroup(groupId) {
  // グループから退出するAPIのURL
  const url = GROUP_ENDPINT + groupId + '/leave'

  // リクエストヘッダー
  const headers = {
    'Authorization' : 'Bearer ' + ACCESS_TOKEN
  }

  // 送信メッセージの内容
  const params = {
    'headers' : headers,
    'method' : 'post'
  }

  // メッセージを送信
  const ret = UrlFetchApp.fetch(url, params)
  console.log("leaveGroup:Return: %s", ret)
}

/**
 * ルームからの退出
 *
 * @param {string} roomId ルームID
 */
function leaveRoom(roomId) {
  // ルームから退出するAPIのURL
  const url = ROOM_ENDPINT + roomId + '/leave'

  // リクエストヘッダー
  const headers = {
    'Authorization' : 'Bearer ' + ACCESS_TOKEN
  }

  // 送信メッセージの内容
  const params = {
    'headers' : headers,
    'method' : 'post'
  }

  // メッセージを送信
  const ret = UrlFetchApp.fetch(url, params)
  console.log("leaveRoom:Return: %s", ret)
}

/**
 * ユーザー名（displayname）を取得する
 *
 * @param {string} userId ユーザーID
 * @returns {string} ユーザー名
 */
function getDisplayname(userId) {
  // プロファイルを取得するAPIのURL
  const url = PROFILE_ENDPOINT + userId

  // リクエストヘッダー
  const headers = {
    'Authorization' : 'Bearer ' + ACCESS_TOKEN
  }

  // 送信メッセージの内容
  const params = {
    'headers' : headers,
    'method' : 'GET'
  }

  // メッセージを送信
  const content = UrlFetchApp.fetch(url, params).getContentText()

  return JSON.parse(content).displayName
}

//============================================================
// テスト用コード
//============================================================

/**
 * doPostテストコード
 *
 * GASエディタで実行することで、doPost関数の動作をテストできます。
 * 実行方法：GASエディタで「test_doPost」を選択して「実行」ボタンをクリック
 */
function test_doPost() {

  // contents情報
  const contents = {
    destination: "xxxxxxxxxx",
      events:[{
        type: "message",
        message: {
        type: "text",
        id: "14353798921116",
        text: "機能追加"  // テストメッセージ（ここを変更してテスト）
        },
        webhookEventId: "00000000000000000000000000",
        deliveryContext: {
          isRedelivery:false
        },
        timestamp: 1684280263058,
        source:{
        type: "user",
        groupId: "U21476e20c45b37e461e7896e6720f7d9",
        userId: "U21476e20c45b37e461e7896e6720f7d9"
        },
      replyToken: "dbfd37306dcd4e9694bc18df2f509c0e",
        mode:"active"
      }]
  }

  // event情報
  const event = {
      queryString: "",
      parameters: {},
      contentLength: 402,
      postData: {
        contents : JSON.stringify(contents),  //Json文字列にする
        length:402,
        name:"postData",
        type: "application/json"
      },
      contextPath :"",
      parameter :{}
  }

  doPost(event)
}

//============================================================
// 拡張のアイデア
//============================================================
//
// 1. 応答パターンの追加
//    randomMessagesに新しいメッセージを追加してバリエーションを増やす
//
// 2. キーワードの拡張
//    patterns_1, patterns_2以外にも新しいパターンを追加
//    例: patterns_4 = ["バグ", "修正"]
//
// 3. 絵文字の変更
//    LINE絵文字リスト（https://developers.line.biz/ja/docs/messaging-api/emoji-list/）
//    から好きな絵文字を選んでproductIdとemojiIdを変更
//
// 4. グループチャットでの応答制御（重要！）
//    グループチャットで全てのメッセージに反応すると鬱陶しくなるため、
//    以下のような条件分岐を追加することをおすすめします：
//
//    例：個人チャットは全て応答、グループ/ルームはBOT名を含む場合のみ応答
//    ```
//    } else {
//      // Gemini APIで応答する前に、条件チェック
//      let shouldRespond = false
//
//      if (sourceType === 'user') {
//        // 個人チャットの場合は常に応答
//        shouldRespond = true
//      } else if (sourceType === 'group' || sourceType === 'room') {
//        // グループ/ルームの場合は、BOT名を含むメッセージのみ応答
//        if (sentMessage.includes(BOT_NAME)) {
//          shouldRespond = true
//        }
//      }
//
//      if (shouldRespond) {
//        try {
//          const geminiResponse = callGeminiAPI(sentMessage, CHARACTER_SUNSUN, userId, 3)
//          replyMessage = { text: geminiResponse, emojis: [] }
//        } catch (error) {
//          console.error("Gemini API呼び出しエラー:", error)
//          replyMessage = { text: "ごめんなさい、今ちょっと調子が悪いみたいです...", emojis: [] }
//        }
//      }
//    }
//    ```
//
// 5. ユーザーごとのカスタマイズ
//    userIdを使って、ユーザーごとに異なる応答をする
//    Spreadsheetにユーザー設定を保存して、パーソナライズする
//
// 6. キャラクターの切り替え
//    特定のキーワードでキャラクターを切り替える
//    例: 「スンスン呼んで」→CHARACTER_SUNSUN、「ゆるキャラ呼んで」→CHARACTER_YURUCHARA
//
