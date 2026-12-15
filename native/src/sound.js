// BGM・効果音・振動
// 画面の部品ではなく、アプリ全体で1つだけある「音の係」として作る
// （どの画面からでも playSe('move') のように呼べる）
import { AppState, Platform } from 'react-native';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';

// 音のファイル（Web 版と同じものを使う）
// require(...) … ファイルをアプリに入れるよう Metro に伝える書き方
const FILES = {
  bgmGame: require('../../bgm/bgm1.mp3'),
  bgmGekika: require('../../bgm/bgm2.mp3'),
  move: require('../../効果音/将棋・駒を指す03.mp3'),
  gekika: require('../../効果音/激化.mp3'),
};
const BGM_VOLUME = 0.35;
const SE_VOLUME = 0.9;
const KEY_SOUND = 'shogiking.sound.v1';   // Web 版と同じ名前（'on' / 'off'）

// ---------- 準備 ----------
let on = true;          // 音を出すか
let players = null;     // 再生する道具（最初に使うときに作る）
let bgmNow = null;      // 今流している BGM（'bgmGame' / 'bgmGekika' / null）
let sePool = null;      // 効果音のプレーヤー（同じ音を2つずつ持ち、交互に使う）
const seTurn = {};      // 次にどちらのプレーヤーを使うか（音の名前 → 0 か 1）
const SE_NAMES = ['move', 'gekika'];

// アプリの起動時に1回呼ぶ
export async function initSound() {
  // iPhone の横のスイッチでマナーモードにしているときは鳴らさない
  await setAudioModeAsync({ playsInSilentMode: false });
  on = (await AsyncStorage.getItem(KEY_SOUND)) !== 'off';

  // Web（とくに iPhone の Safari）は、タップした瞬間でないと音を鳴らし始められない。
  // そこで最初のタップのときに、すべての音を「音量0で一瞬だけ鳴らす」ことで準備しておく
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const unlock = () => {
      document.removeEventListener('pointerdown', unlock, true);
      const p = getPlayers();
      const all = [...Object.entries(p), ...SE_NAMES.map(s => [s, sePool[s][1]])];
      for (const [name, player] of all) {
        if (name === bgmNow) continue;   // 流している曲は止めない
        const vol = player.volume;
        player.volume = 0;
        try { player.play(); player.pause(); player.seekTo(0); } catch (e) {}
        player.volume = vol;
      }
    };
    document.addEventListener('pointerdown', unlock, true);
  }

  // アプリが裏に回ったら BGM を止め、戻ってきたら続きから流す
  AppState.addEventListener('change', s => {
    if (!players || !bgmNow) return;
    if (s === 'active') { if (on) players[bgmNow].play(); }
    else players[bgmNow].pause();
  });
}

function getPlayers() {
  if (!players) {
    players = {};
    for (const [name, file] of Object.entries(FILES)) players[name] = createAudioPlayer(file);
    for (const b of ['bgmGame', 'bgmGekika']) { players[b].loop = true; players[b].volume = BGM_VOLUME; }
    for (const s of SE_NAMES) players[s].volume = SE_VOLUME;
    // 効果音はもう1つずつ作っておく。自分の手のすぐあとに相手の手が来ても、
    // 鳴っている途中の音を止めずに、もう片方で鳴らせる
    sePool = {};
    for (const s of SE_NAMES) {
      const extra = createAudioPlayer(FILES[s]);
      extra.volume = SE_VOLUME;
      sePool[s] = [players[s], extra];
      seTurn[s] = 0;
    }
  }
  return players;
}

// ---------- 音の ON / OFF ----------
export const isSoundOn = () => on;

export function setSoundOn(value) {
  on = value;
  AsyncStorage.setItem(KEY_SOUND, value ? 'on' : 'off');
  if (!bgmNow) return;
  if (value) getPlayers()[bgmNow].play();
  else getPlayers()[bgmNow].pause();
}

// ---------- BGM ----------
// name … 'bgmGame'（ふつう）か 'bgmGekika'（激化してから）
export function playBgm(name = 'bgmGame') {
  const p = getPlayers();
  if (bgmNow && bgmNow !== name) p[bgmNow].pause();   // 別の曲が流れていたら止める
  if (bgmNow !== name) p[name].seekTo(0);               // 新しい曲は最初から
  bgmNow = name;
  if (on) p[name].play();
}

export function stopBgm() {
  if (bgmNow) getPlayers()[bgmNow].pause();
  bgmNow = null;
}

// ---------- 効果音 ----------
// name … 'move'（駒を指す音）か 'gekika'（激化）
export function playSe(name) {
  if (!on) return;
  getPlayers();
  const i = seTurn[name];
  seTurn[name] = 1 - i;          // 次はもう片方を使う
  const p = sePool[name][i];
  // 最初まで巻き戻してから鳴らす。
  // 学習ポイント：seekTo は「すぐには終わらない処理」（Promise を返す）。
  // iPhone では、巻き戻しが終わる前に play() すると、音が出ないことがある。
  // そこで .then(...) で「巻き戻しが終わってから」鳴らす
  p.pause();
  Promise.resolve(p.seekTo(0))
    .catch(() => {})
    .then(() => p.play());
}

// ---------- 振動（触ったときの手応え） ----------
// 音を OFF にしていても振動はする（音と振動は別のもの）
// 振動できない機種もあるので、失敗しても何もしない（.catch で失敗を受け止める）
const safe = f => () => { f().catch(() => {}); };
export const haptic = {
  tap: safe(() => Haptics.selectionAsync()),                                          // 選んだ：ごく軽く
  hit: safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)),             // 駒を取った：強く
  win: safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)), // 勝ち
  lose: safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),  // 負け
};
