// 持ち時間の表示
// サーバーの時計と端末の時計は少しずれているので、offset（ずれ）を足して「サーバーの今」を使う（CPU 戦は 0）
// 0.25秒ごとに描き直すのは、この時計の文字だけ。盤面などは描き直さない（無駄に重くしないため）
import { useState, useEffect } from 'react';
import { Text, StyleSheet } from 'react-native';
import { Engine } from './game';
import { colors } from './colors';

// 0.25秒ごとに「今の時刻」を更新するフック（これを使う部品は 0.25秒ごとに描き直される）
export function useNow(offset = 0, active = true) {
  const [now, setNow] = useState(() => Date.now() + offset);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now() + offset), 250);
    return () => clearInterval(timer);
  }, [offset, active]);
  return now;
}

const fmt = ms => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

// p 番の人の時間
//   手番中は「このターンの残り秒数」と「持ち時間」。ターンの秒数を使い切ると持ち時間が減っていく
export function ClockText({ state, p, offset = 0 }) {
  const now = useNow(offset, !state.over && state.cur === p);   // 動いている時計だけ、0.25秒ごとに描き直す
  const info = Engine.clockInfo(state, now);
  if (!info) return null;
  const bank = info.bank[p];
  const ticking = !state.over && state.cur === p && !info.paused;
  return (
    <Text style={styles.clock}>
      {ticking && (
        <Text style={info.graceLeft > 0 ? styles.grace : styles.graceOut}>
          {Math.ceil(info.graceLeft / 1000)}秒{'  '}
        </Text>
      )}
      <Text style={[styles.bank, bank < 60000 && styles.low, ticking && info.graceLeft <= 0 && styles.bankTicking]}>
        {fmt(bank)}
      </Text>
    </Text>
  );
}

const styles = StyleSheet.create({
  clock: { fontSize: 15, fontVariant: ['tabular-nums'] },   // 数字の幅をそろえて、表示がガタガタしないように
  grace: { color: colors.accent, fontWeight: 'bold' },
  graceOut: { color: colors.red, fontWeight: 'bold' },
  bank: { color: colors.ink, fontWeight: 'bold' },
  bankTicking: { color: colors.red, fontWeight: 'bold' },
  low: { color: colors.red },
});
