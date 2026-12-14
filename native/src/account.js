// アカウント（ランダムマッチ・ランキング用）
// 登録するとサーバーから { id, token, name } が届くので、スマホに保存しておく
// token（合言葉）は、本人だと確かめるために毎回サーバーへ送る。ほかの人に見せないもの
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SERVER } from './online';

const KEY = 'shogiking.account.v1';

export async function loadAccount() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}
const saveAccount = acc => AsyncStorage.setItem(KEY, JSON.stringify(acc));
export const forgetAccount = () => AsyncStorage.removeItem(KEY);

// サーバーとのやりとり（失敗したら { error } を返す）
async function api(path, { method = 'GET', body, token } = {}) {
  try {
    const res = await fetch(SERVER + path, {
      method,
      body: body && JSON.stringify(body),
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    });
    const data = await res.json();
    if (!res.ok) return { error: data.error || 'エラーが起きました', code: data.code, status: res.status };
    return data;
  } catch (e) {
    return { error: 'サーバーにつながりませんでした。通信状態を確かめてください' };
  }
}

// ニックネームを登録する（成功したらスマホに保存する）
export async function registerAccount(name) {
  const res = await api('/users', { method: 'POST', body: { name } });
  if (res.error) return res;
  const acc = { id: res.id, token: res.token, name: res.name };
  await saveAccount(acc);
  return acc;
}

// ランキングと自分の成績
export const fetchRanking = token => api('/ranking', { token });

// アカウントを削除する（サーバーとスマホの両方から消す）
export async function deleteAccount(acc) {
  const res = await api('/me', { method: 'DELETE', token: acc.token });
  if (res.error && res.status !== 401) return res;   // 401 … サーバーにはもうない。スマホからも消してよい
  await forgetAccount();
  return { ok: true };
}
