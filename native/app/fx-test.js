// 演出の確認画面（開発用）
// ボタンを押すと、その演出だけを盤面に出す。演出の動きを調整するときに使う
// タイトル画面のボタンは __DEV__（開発中）のときだけ表示される
import { useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Board from '../src/Board';
import Button from '../src/Button';
import { newGame, Engine } from '../src/game';
import { colors } from '../src/colors';

// 見本用の盤面：いくつか駒を置いておく
function sampleState() {
  const s = newGame(0);
  let id = 1000;
  const put = (r, c, owner, type) => { s.board[r][c] = { id: id++, owner, type }; };
  put(1, 1, 1, 'kin');
  put(1, 3, 1, 'kaku');
  put(2, 2, 1, 'fu');
  put(3, 1, 0, 'hi');
  put(3, 3, 0, 'houhei');
  put(2, 3, 0, 'fu');
  put(4, 1, 0, 'sakimori');   // 防人：まわりの味方に青い点線が付く
  return s;
}

let nextId = 1;
// ボタン → 出す演出
const SAMPLES = [
  ['駒を取る', { kind: 'burst', at: { r: 2, c: 2 }, color: '#ffcf6b', scale: 1.3 }],
  ['落雷', { kind: 'lightning', at: { r: 1, c: 1 }, piece: 'kin', enemy: true }, 5],
  ['迎撃', { kind: 'reticle', at: { r: 2, c: 2 }, piece: 'fu', enemy: true }, 3],
  ['死神', { kind: 'slash', at: { r: 1, c: 3 }, piece: 'kaku', enemy: true }],
  ['撤退', { kind: 'smoke', at: { r: 3, c: 1 }, piece: 'hi', enemy: false }],
  ['龍化', { kind: 'dragon', at: { r: 3, c: 1 }}],
  ['突風', { kind: 'wind', from: { r: 1, c: 3 }, to: { r: 1, c: 2 } }],
  ['総攻撃', { kind: 'charge', at: { r: 4, c: 2 }, delay: 0 }, 4],
  ['砲撃', { kind: 'cannon', from: { r: 2, c: 3 }, to: { r: 0, c: 3 }, captured: true }, 5],
];

export default function FxTest() {
  const [state, setState] = useState(sampleState);
  const [fx, setFx] = useState([]);
  const [shake, setShake] = useState(null);
  const [banner, setBanner] = useState(null);
  const [gekika, setGekika] = useState(false);
  const [sel, setSel] = useState(null);   // 目印の見本（駒を選んだときの表示）

  // 砲兵を選んだときの目印（行けるマス・撃ち出し先）を出したり消したりする
  function toggleSel() {
    if (sel) { setSel(null); return; }
    const targets = [...Engine.movesFor(state.board, 3, 3), ...Engine.launchesFor(state.board, 3, 3)];
    setSel({ type: 'piece', r: 3, c: 3, targets });
  }

  function play([, e, strength]) {
    setFx(old => [...old, { ...e, id: nextId++ }]);
    if (strength) setShake(old => ({ key: (old ? old.key : 0) + 1, strength }));
  }

  // 駒を動かす：左上の金を1マス左右に行ったり来たり（駒が滑る動きの確認）
  function movePiece() {
    const s = JSON.parse(JSON.stringify(state));
    const from = s.board[1][1] ? { r: 1, c: 1 } : { r: 1, c: 0 };
    const to = from.c === 1 ? { r: 1, c: 0 } : { r: 1, c: 1 };
    s.board[to.r][to.c] = s.board[from.r][from.c];
    s.board[from.r][from.c] = null;
    setState(s);
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.head}>
        <Button label="← 戻る" small sub onPress={() => router.back()} />
        <Text style={styles.title}>演出の確認（開発用）</Text>
      </View>
      <Board
        state={state}
        sel={sel}
        reapTargets={[]}
        onCellPress={() => {}}
        fx={fx}
        onFxDone={id => setFx(old => old.filter(e => e.id !== id))}
        shake={shake}
        banner={banner}
        onBannerDone={id => setBanner(b => (b && b.id === id ? null : b))}
        gekika={gekika}
      />
      <ScrollView contentContainerStyle={styles.buttons}>
        {SAMPLES.map(sample => <Button key={sample[0]} label={sample[0]} small onPress={() => play(sample)} />)}
        <Button label="駒が動く" small onPress={movePiece} />
        <Button label="YOUR TURN" small onPress={() => setBanner({ id: nextId++, text: 'YOUR TURN', kind: 'turn' })} />
        <Button label="激化！" small onPress={() => { setBanner({ id: nextId++, text: '激化！', kind: 'gekika' }); setGekika(true); }} />
        <Button label="激化の光 ON/OFF" small sub onPress={() => setGekika(g => !g)} />
        <Button label="駒を選んだときの目印" small sub onPress={toggleSel} />
        <Button label="駒を戻す" small sub onPress={() => { setSel(null); setState(sampleState()); }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', gap: 16, paddingHorizontal: 12 },
  head: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 8 },
  title: { color: colors.text, fontWeight: 'bold', fontSize: 16 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, paddingBottom: 24 },
});
