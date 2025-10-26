//============================================================
// めぐすぬBOT メッセージReply処理（第2章版）
//============================================================
//
// 【このサンプルコードについて】
// 第2章で解説している以下の機能を実装したサンプルコードです：
// - キーワードマッチング（"機能追加"など）
// - ランダムメッセージ応答
// - LINE絵文字対応
// - 応用機能：グループ/ルームからの退出機能、ユーザー名取得
//
// 【使い方】
// 1. ACCESS_TOKENにLINE BOTのチャンネルアクセストークンを設定
// 2. GASにデプロイしてWebhook URLを取得
// 3. LINE DevelopersコンソールでWebhook URLを設定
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
    finalProcesses()
  }
}

//============================================================
// ヘルパー関数
//============================================================

/**
 * sorceに文字列（正規表現も可）リストをすべて含むかの確認
 *
 * @param {string} source チェック対象の文字列
 * @param {Array} patterns チェックする文字列の配列（正規表現可）
 * @returns {boolean} すべてのパターンが含まれていればtrue
 */
function includeAllPatterns(source, patterns) {
  for (const pattern of patterns) {
    const re = new RegExp(pattern)
    if ( !re.test(source) ) {
      console.log("includeAllPatterns false: pattern: %s, source: %s", pattern, source)
      return false
    }
  }
  console.log("includeAllPatterns true: patterns: %s, source: %s", patterns, source)
  return true
}

//============================================================
// 応用機能：グループ/ルーム退出関連の関数
//============================================================
// 基本機能のみ必要な場合は、このセクション全体を削除してください。

/**
 * グループから退出する
 *
 * @param {string} groupId グループID
 */
function leaveGroup(groupId) {
  const ACCESS_TOKEN = '<チャンネルアクセストークン>'

  const headers = {
    'Content-Type'  : 'application/json; charset=UTF-8',
    'Authorization' : 'Bearer ' + ACCESS_TOKEN
  }

  const params = {
    "headers" : headers,
    "method"  : "post",
    "muteHttpExceptions": true
  }

  const endPoint = GROUP_ENDPINT + groupId + "/leave"
  console.log("leaveGroup: %s", endPoint)

  const ret = UrlFetchApp.fetch(endPoint, params)
  console.log("leaveGroup Return: %s", ret)
}

/**
 * ルームから退出する
 *
 * @param {string} roomId ルームID
 */
function leaveRoom(roomId) {
  const ACCESS_TOKEN = '<チャンネルアクセストークン>'

  const headers = {
    'Content-Type'  : 'application/json; charset=UTF-8',
    'Authorization' : 'Bearer ' + ACCESS_TOKEN
  }

  const params = {
    "headers" : headers,
    "method"  : "post",
    "muteHttpExceptions": true
  }

  const endPoint = ROOM_ENDPINT + roomId + "/leave"
  console.log("leaveRoom: %s", endPoint)

  const ret = UrlFetchApp.fetch(endPoint, params)
  console.log("leaveRoom Return: %s", ret)
}

/**
 * ユーザーの表示名を取得する
 *
 * @param {string} userId ユーザーID
 * @returns {string} ユーザーの表示名
 */
function getDisplayname(userId) {
  const ACCESS_TOKEN = '<チャンネルアクセストークン>'

  const headers = {
    'Content-Type'  : 'application/json; charset=UTF-8',
    'Authorization' : 'Bearer ' + ACCESS_TOKEN
  }

  const params = {
    "headers" : headers,
    "method"  : "get",
    "muteHttpExceptions": true
  }

  const endPoint = PROFILE_ENDPOINT + userId
  console.log("getDisplayname: %s", endPoint)

  const ret = UrlFetchApp.fetch(endPoint, params)
  console.log("getDisplayname Return: %s", ret)

  const retJson = JSON.parse(ret.getContentText())
  console.log("getDisplayname retJson: %s", JSON.stringify(retJson))
  console.log("getDisplayname displayName: %s", retJson.displayName)

  return retJson.displayName
}

//============================================================
// テスト用関数
//============================================================

/**
 * doPost関数のテスト
 * GAS上でこの関数を実行することで、動作確認ができます
 */
function test_doPost() {
  const dummyEvent = {
    postData: {
      contents: JSON.stringify({
        events: [{
          replyToken: "test_reply_token",
          message: {
            text: "機能追加してください"
          },
          source: {
            type: "user",
            userId: "test_user_id"
          }
        }]
      })
    }
  }

  doPost(dummyEvent)
}
