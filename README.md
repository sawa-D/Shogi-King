# Shogi King（試作版）

将棋 × カードゲーム（遊戯王風）の対戦ゲーム。

## 遊び方
- PC：`index.html` をダブルクリックしてブラウザで開く
- iPhone：公開したページを Safari で開き、「共有 → ホーム画面に追加」するとアプリのように使えます

## ルール
- 盤面：5×5。いちばん手前の行が自分の**陣**（援軍を置ける行）
- お互いの王は自分の陣の真ん中から始まる
- 陣にもほかのマスと同じように入れる。相手の駒が自分の陣にいると、そのマスには援軍を出せない
- デッキ20枚ちょうど（駒カード＋指令カード）。同じカードは2枚まで（飛車・角行は1枚、歩兵は上限なし）。全カードを最初から使える
- タイトルの「Myデッキ」でデッキを1つ作って保存できる。CPUは標準デッキを使う
- 初期手札4枚
- マナ：先攻は1、後攻は2から始まり、毎ターン+1（最大3）。余ったマナは持ち越さない
- 手番の流れ
  1. カードを1枚引く
  2. 手札の駒を自分の陣の空いているマスに置く＝**援軍**（マナの範囲で何枚でも）
  3. 駒を**必ず1つ**動かす（援軍で出した駒もすぐ動かせる）。動かすと**自動でターン終了**（ターン終了ボタンはない）
- 指令カードはマナが足りる限り何枚でも使える
- 援軍・指令は駒を動かす前だけ（進軍で2回動かせるときも、1回目を動かしたあとは使えない）
- 動かせる駒が1つもないときだけ「パス」でターンを終えられる（援軍を出せば動かせるようになる場合もある）
- 持ち時間：1ターン30秒は自由に使える。過ぎた分は各自の持ち時間（全体で5分）から減り、0になったら負け（CPU戦・2人対戦・オンラインすべて。2人対戦では交代画面を閉じたときから数える）
- 動いた先にいる相手の駒を倒せる。倒した駒は倒した側の手札に加わる
- 成りはなし。山札が切れても負けにはならず、引けなくなるだけ
- 相手の王を取ったら勝ち

### 激化
- 王以外の駒が相手の陣に入ったまま、次の自分のターンを迎えると、そのプレイヤーが**激化**する（プレイヤーごと）
- 激化するとマナの上限が4になる（激化したそのターンから）。一度激化したら元に戻らない
- 【激化中】のカードは自分が激化しているときだけ、【相手が激化中】のカードは相手が激化しているときだけ使える
- カードのマナの色：赤＝自分が激化中だけ使える、緑＝相手が激化中だけ使える（青はいつでも使える）
- 激化した瞬間、盤面が赤くなり「激化！」と表示。効果音（`効果音/激化.mp3`）が鳴り、BGMが `bgm/bgm2.mp3` に切り替わる

## 仮で決めたこと（要調整）
- 1ターン目から両者ともカードを1枚引く
- 2人対戦では両者ともMyデッキを使う（Myデッキが未作成なら標準デッキ）
- 突風：コストは1マナ。「左」は使った人から見た左。左のマスが空いている駒だけ選べる。王も選べる。動かした駒は、そのターンが終わるまで移動できない（相手の駒は相手の次のターンには動ける）
- 防人：防人自身と、周囲8マスにいる防人と同じ持ち主の駒が守られる（盤上では青い点線で表示）
- 砲兵：「前方3マス」は砲兵の前の行の左前・前・右前。撃ち出せるのは自分の歩兵。歩兵は間の駒を飛び越えて2マス先へ進む。行き先が自分の駒・盤の外なら撃てない。相手の王も撃ち取れる。消えた歩兵は誰の手札にも入らない
- 総攻撃：前にいる駒から順に動かす（同じ列に並んだ駒はまとめて前進できる）。相手の駒は取らない。突風・縛兵などで動けない駒は動かない。使ったあとも、駒を1つ動かす必要がある
- 死神：破壊は「ターン終了時」。駒を動かしたら（パスしたときも）、相手の番になる前に対象を選ぶ。周囲に相手の駒がいなければ何も起きない。死神が2体なら1体ずつ選ぶ。指令ではないので防人では防げない
- 迎撃：指令なので、防人に守られている駒は対象にできない
- 伏兵：「陣以外」は自分と相手の両方の陣を除いた真ん中の行。効果は次の1回の援軍だけで、そのターンが終わると消える。効果中は陣には援軍を出せない。伏兵で出した駒はそのターン移動できない（砲兵なら撃ち出しもできない）。駒を動かした後や、すでに効果中のときは使えない
- 縛兵：「次のターン」は、取った駒の持ち主の次の手番。落雷で破壊したときや、砲兵の撃ち出し（歩兵はどのみち消える）では効果なし。動けない駒は薄く表示
- 香車・角行・飛車・龍のまっすぐの動きは2マス先まで。途中に駒があればそこで止まる（飛び越えない）
- 龍：倒されたとき・撤退で手札に戻るときは飛車に戻る。龍化は何度でも使えるが、龍になった駒は対象外

| カード | 種類 | マナ | 効果 | 標準デッキの枚数 |
|---|---|---|---|---|
| 歩兵 | 駒 | 1 | 前に1マス | 5 |
| 縛兵 | 駒 | 1 | 前に1マス。この駒を取った駒は次のターン動けない。相手の歩兵は取れない（前に歩兵がいると進めない） | 1 |
| 香車 | 駒 | 2 | 前に2マス先まで | 1 |
| 金将 | 駒 | 2 | 斜め後ろ以外に1マス | 1 |
| 防人 | 駒 | 2 | 縦横に1マス。自身と周囲8マスの味方は相手の指令を受けない | 2 |
| 砲兵 | 駒 | 2 | 前に1マス。移動の代わりに、前方3マスにいる自分の歩兵を2マス先へ撃ち出せる。相手の駒を取った場合、その歩兵は消える | 2 |
| 角行 | 駒 | 3 | 斜めに2マス先まで | 1 |
| 死神 | 駒 | 4 | 【激化中】全方向に1マス。自分のターン終了時、周囲8マスの相手の駒1つ（王以外）を選んで破壊 | 1 |
| 飛車 | 駒 | 3 | 縦横に2マス先まで | 1 |
| 進軍 | 指令 | 3 | このターン、駒をもう1回動かせる | 0 |
| 補給 | 指令 | 1 | カードを2枚引く | 0 |
| 撤退 | 指令 | 1 | 自分の駒1つ（王以外）を手札に戻す | 0 |
| 伏兵 | 指令 | 1 | このターン、次に援軍に出す駒は陣以外の空きマスに出す。その駒はこのターン移動できない | 1 |
| 突風 | 指令 | 1 | 相手の駒と自分の駒を1つずつ選び、それぞれ1マス左へ。動かした駒はこのターン移動できない | 1 |
| 龍化 | 指令 | 1 | 盤上の自分の飛車を龍（赤い文字）に変える。龍は縦横2マス先まで＋周囲8マスに動ける | 0 |
| 総攻撃 | 指令 | 3 | 【激化中】自分の駒すべて（王以外）を、前が空いていれば1マス前へ | 1 |
| 背水 | 指令 | 1 | 【相手が激化中】このターン、マナ+2 | 0 |
| 迎撃 | 指令 | 1 | 【相手が激化中】自分の陣にいる相手の駒1つ（王以外）を破壊 | 1 |
| 落雷 | 指令 | 3 | 相手の駒1つ（王以外）を破壊 | 1 |

## ファイル構成
```
Shogi-King/
├─ index.html     画面の骨組み（これを開くと起動）
├─ bgm/
│  ├─ bgm1.mp3    対局中のBGM
│  └─ bgm2.mp3    激化してからのBGM
├─ 効果音/
│  ├─ 将棋・駒を指す03.mp3   駒を動かしたときの音
│  └─ 激化.mp3    激化した瞬間の音
├─ css/
│  └─ style.css   見た目（色・大きさ・配置）
├─ js/
│  ├─ config.js   カードと数値の設定 ← バランス調整はここ
│  ├─ engine.js   ルールエンジン（画面・音に触れない。ブラウザでもサーバーでも使う）
│  ├─ cpu.js      CPUの思考（盤面を見て「次の操作」を返す。サーバーでも使える）
│  ├─ storage.js  データの保存（今は localStorage）
│  ├─ sound.js    BGMと効果音（使うファイル名と音量もここ）
│  ├─ match.js    対局の進行（操作をエンジンに渡し、結果でログ・音・画面を更新）
│  ├─ news.js     アップデートのお知らせとバージョン番号（APP_VERSION）
│  ├─ ui.js       対局画面の描画とタップ操作、メニュー
│  ├─ effects.js  効果の演出（落雷の稲妻・突風の風・死神の斬撃など。見た目だけでルールには関係しない）
│  ├─ deck.js     Myデッキ（デッキビルド画面）
│  └─ online.js   オンライン対戦（サーバーとの通信、ルーム作成・参加、再接続、残り時間）
├─ mobile/        アプリ版（Expo）。Web 版を WebView で表示する枠
│  ├─ App.js        画面の上下の余白、読み込み中・通信エラーの画面、裏に回ったときの処理
│  └─ app.json      アプリ名・アイコン・バンドルIDなどの設定
├─ server/        オンライン対戦サーバー（Cloudflare Workers + Durable Objects）
│  ├─ src/index.js  ルーム・審判・持ち時間・切断の判定
│  ├─ wrangler.jsonc  Cloudflare の設定
│  └─ package.json
└─ tests/
   ├─ selfplay.js     エンジンの動作確認（node tests/selfplay.js）
   └─ server-test.mjs 対戦サーバーの動作確認
```
JavaScript は config → engine → cpu → storage → sound → match → online → news → ui → effects → deck の順に読み込まれます。

## エンジンの仕組み
- 対局の状態（state）はただのデータで、そのまま JSON にして通信で送れる
- 操作もデータで表す
  - 援軍：`{ type:'summon', p:0, cardId:12, r:4, c:0 }`
  - 指令：`{ type:'command', p:0, cardId:15, picks:[{r:2,c:2},{r:3,c:1}] }`
  - 移動：`{ type:'move', p:0, from:{r:3,c:1}, to:{r:2,c:1} }`
  - 砲兵の撃ち出し：`{ type:'launch', p:0, from:{r:3,c:3}, to:{r:0,c:4} }`
  - ターン終了：`{ type:'endTurn', p:0 }`／降参：`{ type:'resign', p:0 }`
- `Engine.apply(state, 操作)` がルールを確認して state を更新し、起きたこと（events）を返す。ルール違反なら理由を返して何も変えない
- ログの文章や効果音は、画面側（match.js）が events を見て出す
- 山札のシャッフルはシード付きの乱数。同じシードなら同じ対局になる
- `Engine.viewFor(state, p)` で、プレイヤー p に見せてよい情報だけにしたコピーを作れる（相手の手札・山札の中身・乱数の種を隠す）

## オンライン対戦の方針（決定事項）
- 対戦相手はルームコードで探す
- ログインはなし。名前だけ入れて遊ぶ（裏で端末ごとのIDを使い、再接続に使う）
- サーバーが審判をする方式。山札・手札・盤面はサーバーが持ち、各プレイヤーには viewFor で見せてよい情報だけ送る
- 持ち時間：1ターン30秒＋各自の持ち時間5分（config.js の TURN_SEC・BANK_SEC）。0になったら負け
- 切断：60秒以内に戻れば続きから。戻らなければ負け
- Myデッキはスマホの中に保存したまま、対戦開始時にサーバーへ送ってサーバーで確認する（DBはまだ使わない）

## 音について
- 対局が始まるとBGMが流れ、対局が終わるかタイトルに戻ると止まる
- 駒を動かすと（CPUの手も含めて）駒を指す音が鳴る
- メニューの「BGM・効果音」でON/OFFを切り替えられる（設定は保存される）
- スマホはタップしたときしか音を鳴らし始められないため、最初のタップで音の準備をしている

## オンライン対戦サーバーの公開手順（Cloudflare）
初回だけ、PC（Windows）で次を行う。
1. Node.js（LTS版）を https://nodejs.org からインストールする
2. コマンドプロンプトで
   ```
   cd C:\Users\keisy\Documents\iphone_app\Shogi-King\server
   npm install
   npx wrangler login
   npx wrangler deploy
   ```
   - `wrangler login` でブラウザが開くので、Cloudflare にログインして「Allow」を押す
   - `wrangler deploy` が終わると `https://shogi-king-server.〇〇.workers.dev` というURLが表示される
3. 表示されたURLを `js/online.js` の `SERVER` に入れて push する（設定済み：https://shogi-king-server.sawa-d.workers.dev）
4. ブラウザで `https://shogi-king-server.〇〇.workers.dev/health` を開き、`{"ok":true,...}` と出れば動いている

サーバーのプログラムを変えたときは、server フォルダで `npx wrangler deploy` をもう一度実行する。

### PCだけで試す（公開しなくても動かせる）
- server フォルダで `npx wrangler dev` を実行する
- ブラウザを2つ（片方はシークレットウィンドウ）開き、`index.html?server=http://127.0.0.1:8787` を開いて対戦する

## 本番に出すときの手順
1. `div` で作業・確認する
2. `js/news.js` の `APP_VERSION` を上げ、`NEWS` のいちばん上に新しいお知らせを書き足す
3. `div` を `main` に反映して push（GitHub Pages が自動で更新される）
4. ルールを変えた場合は、`server` フォルダで `npx wrangler deploy`

見た目の調整など、お知らせを出すほどではない変更は、`APP_VERSION` を上げずにそのまま反映すればポップアップは出ない。

アップデート後に最初にタイトル画面を開くと、お知らせが1回だけポップアップで出る。お知らせ一覧を開くまで、タイトル右上の「お知らせ」ボタンに赤い点が付く。はじめて遊ぶ人には出さない。

## アプリ版（Expo）を iPhone で確認する（Expo Go）
Expo Go で開くと、**PC で動かしているテスト版**（`div` の内容）が表示される。友達が遊んでいる本番には影響しない。

初回だけ：iPhone に App Store から **Expo Go** をインストールし、PC で `mobile` フォルダの `npm install` を実行する。

毎回の手順（コマンドプロンプトを2つ使う）
1. 1つ目のウィンドウ：テスト版のゲームとテスト用サーバーを起動（閉じずにそのまま）
   ```
   cd C:\Users\keisy\Documents\iphone_app\Shogi-King
   git checkout div
   git pull
   cd mobile
   npm run test-servers
   ```
2. 2つ目のウィンドウ：Expo を起動
   ```
   cd C:\Users\keisy\Documents\iphone_app\Shogi-King\mobile
   npx expo start
   ```
3. 表示された QR コードを iPhone のカメラで読み取る → Expo Go でテスト版が開く（左下に「テスト版」と出る）
- PC と iPhone は同じ Wi-Fi に。Windows で「ファイアウォールの許可」が出たら「許可」
- PC のブラウザでも `http://localhost:8080/index.html?server=http://localhost:8787` を開けば、同じテスト版で遊べる（iPhone と対戦もできる）
- 終わったら、それぞれのウィンドウで Ctrl+C を押して止める
- 本番用にビルドしたアプリ（App Store に出すもの）は、必ず本番を表示する

### App Store に出すまで（予定）
- Apple Developer Program（年額）に登録する
- アイコン・起動画面・バンドルID（`app.json`）を決める
- `eas build --platform ios` で Expo のクラウドでビルド（Mac は不要）→ TestFlight で確認 → 審査に出す
- 注意：Web サイトをそのまま包んだだけのアプリは、審査ガイドライン4.2（最低限の機能）で断られることがある。オフラインでも遊べる・アプリならではの機能（振動など）を足すなどの対策を検討する

## React Native 版（native フォルダ）＝ Web 版とスマホアプリ版の両方
学習を兼ねて、画面を React Native（Expo SDK 58）で作り直したもの。ルール（js/engine.js）・CPU（js/cpu.js）・音のファイル・対戦サーバーは共通。
**2.0.0 から、Web 版（GitHub Pages）もこのコードから作る**（react-native-web）。1つのコードで iPhone アプリと Web 版の両方になる。

- Web 版を PC で試す：native フォルダで `npx expo start --web`（ブラウザで http://localhost:8081/Shogi-King が開く）
- 公開：main に push すると、GitHub Actions（.github/workflows/pages.yml）が Web 用に組み立てて GitHub Pages に置く。
  初回だけ、GitHub のリポジトリの Settings → Pages → Source を「GitHub Actions」にする
- Web 用のページのひな形は native/public/index.html、置き場所（/Shogi-King）は app.json の experiments.baseUrl
- Myデッキ・音の設定・名前・お知らせの既読は、今までの Web 版と同じ保存場所（localStorage の shogiking.〜）なので引き継がれる
- 古い Web 版のファイル（index.html・css・js/ui.js など）と mobile フォルダは、2.0.0 からは公開に使わない（js/engine.js・cpu.js・config.js は共通で使う）

```
cd native
npm install
npx expo start          # QR コードを Expo Go で読む
```

- 手元のサーバー（server フォルダで `npm run dev`）につなぐときは `EXPO_PUBLIC_SERVER=http://PCのIP:8787 npx expo start`
- タイトルの「演出の確認（開発用）」は `npx expo start` のときだけ出る
- お知らせは native/src/news.js（Web 版の js/news.js とは別）。アプリを更新するときは、いちばん上に書き足し、app.json の version も同じ番号にする

### ランダムマッチ・ランキング（React Native 版だけ）
- はじめてランダムマッチを押したときにニックネームを登録する（重複・NG ワードは不可）。サーバーが ID と合言葉（トークン）を発行し、スマホに保存する
- 待合室（Lobby）で2人そろえば対局。15〜20秒たっても相手がいなければ、サーバーの CPU（bot）が相手になる（ふつうの名前で表示。ルールに「CPU が相手になることがある」と記載）
- レート（Elo）：はじめは1500。人どうしは K=32、bot 戦は K=16。ランダムマッチでは再戦なし（「もう一度さがす」）
- ランキング：5戦以上・最近30日間に対戦した人の上位5人と自分の順位。bot は載らない
- アカウントの削除：ランキング画面から（App Store のルール）
- サーバー：server/src/accounts.js（名前・合言葉・レート・ランキング）、server/src/index.js の Lobby と Room（ranked・bot）
- データベース：Cloudflare D1（表は初回に自動で作る）。テスト：`npx wrangler dev --var BOT_WAIT_MS:2000 --var BOT_SPEED:0.05 --var MATCH_JOIN_MS:3000` を起動して `node tests/ranked-test.mjs`

#### 本番サーバーに出す手順（初回だけ D1 を作る）
```
cd server
npx wrangler d1 create shogi-king
```
表示された `database_id` を server/wrangler.jsonc の「ここに database_id を貼る」に入れてから
```
npx wrangler deploy
```
ルームコードの対戦（Web 版）はそのまま動く。

| 場所 | 中身 |
|---|---|
| native/app/ | 画面（index＝タイトル、game＝CPU戦、random＝ランダムマッチ、online＝ルームコードで対戦、ranking＝ランキング、deck＝Myデッキ、rules＝ルール、news＝お知らせ、fx-test＝演出の確認） |
| native/src/useGame.js | CPU 戦の進行 |
| native/src/useOnline.js | オンライン対戦の進行（接続・再接続・再戦・ランダムマッチ） |
| native/src/OnlineMatch.js | オンライン対局の画面（ルーム対戦とランダムマッチで共通） |
| native/src/useInput.js | タップ → 操作（CPU 戦・オンラインで共通） |
| native/src/useEvents.js | 出来事 → 記録・音・振動・演出（共通） |
| native/src/MatchView.js | 対局画面の中身（共通） |
| native/src/Board.js・Piece.js・Fx.js・Banner.js | 盤面・駒・演出 |
| native/src/sound.js・storage.js・online.js・news.js・account.js | 音と振動・データの保存・サーバーの設定・お知らせ・アカウント |

## データの保存について
Myデッキはブラウザの localStorage に保存されます（端末・ブラウザごと）。
オンライン対戦を作る段階で、`js/storage.js` の中身をDB（Firebase / Supabase など）に置き換える予定です。
保存形式：`{ "version":1, "name":"Myデッキ", "cards":{ "fu":6, "kin":2, ... }, "updatedAt":"..." }`

## 数値の調整方法
`js/config.js` の `CONFIG`（盤の広さ、初期手札、マナ、デッキ構成）と `CARDS`（各カードのコスト・動き・説明）を書き換えます。

## App Store に出すためのビルド（native フォルダ）
- バンドル ID：`io.github.sawad.shogiking`（App Store に出したあとは変えられない）
- 本番ビルドの設定は `native/eas.json`。ビルドは Expo のクラウド（EAS Build）で行うので、Mac はいらない
  - `production` … App Store・TestFlight 用。ビルド番号は EAS が自動で1つずつ上げる（`autoIncrement`）
  - `preview` … 登録した端末にだけ配る試し用
- 手順（PC のコマンドプロンプトで、native フォルダで）
  ```
  npm install -g eas-cli
  eas login                 # Expo のアカウントでログイン
  eas init                  # 初回だけ。Expo にプロジェクトを作る（app.json に projectId が書き込まれる）
  eas build --platform ios --profile production    # Apple のアカウントでのログインを聞かれる
  eas submit --platform ios --latest                # App Store Connect にアップロード → TestFlight
  ```
- 通信は HTTPS だけなので、`ITSAppUsesNonExemptEncryption: false`（暗号化の申告は不要）にしてある
