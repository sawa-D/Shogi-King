// オンライン対戦の設定と、端末ID・名前の保存
import AsyncStorage from '@react-native-async-storage/async-storage';

// 対戦サーバーの場所（Web 版と同じサーバー）
// テストで手元のサーバーを使うときは、起動するときに場所を渡す：
//   EXPO_PUBLIC_SERVER=http://192.168.1.23:8787 npx expo start
// （EXPO_PUBLIC_ で始まる設定は、アプリを組み立てるときにコードの中へ埋め込まれる）
export const SERVER = (process.env.EXPO_PUBLIC_SERVER || 'https://shogi-king-server.sawa-d.workers.dev').replace(/\/$/, '');
export const WS_SERVER = SERVER.replace(/^http/, 'ws');   // http → ws、https → wss

const KEY_PID = 'shogiking.pid';    // 端末ごとのID（再接続のとき、同じ人だとサーバーに分かってもらうため）
const KEY_NAME = 'shogiking.name';  // 対戦で使う名前

// 端末IDを読む。なければ作って保存する
export async function loadPid() {
  let id = await AsyncStorage.getItem(KEY_PID);
  if (!id) {
    id = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    await AsyncStorage.setItem(KEY_PID, id);
  }
  return id;
}

export const loadName = async () => (await AsyncStorage.getItem(KEY_NAME)) || '';
export const saveName = name => AsyncStorage.setItem(KEY_NAME, name);
