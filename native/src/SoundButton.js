// 音の ON / OFF を切り替える小さなボタン
import { useState, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import Button from './Button';
import { isSoundOn, setSoundOn } from './sound';

export default function SoundButton() {
  // 音の係（sound.js）が覚えている値を、表示用に state にも持つ
  // （state を変えないと、ボタンの文字が描き直されないため）
  const [on, setOn] = useState(isSoundOn());

  // 画面に戻ってきたとき、別の画面で切り替えた結果に合わせる
  useFocusEffect(useCallback(() => setOn(isSoundOn()), []));

  function toggle() {
    setSoundOn(!on);
    setOn(!on);
  }

  return <Button label={on ? '音 ON' : '音 OFF'} small sub onPress={toggle} />;
}
