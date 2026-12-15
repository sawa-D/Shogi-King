// 音の ON / OFF を切り替える小さなボタン（スピーカーのアイコン）
import { useState, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { IconButton } from './Icon';
import { isSoundOn, setSoundOn } from './sound';

export default function SoundButton() {
  // 音の係（sound.js）が覚えている値を、表示用に state にも持つ
  // （state を変えないと、アイコンが描き直されないため）
  const [on, setOn] = useState(isSoundOn());

  // 画面に戻ってきたとき、別の画面で切り替えた結果に合わせる
  useFocusEffect(useCallback(() => setOn(isSoundOn()), []));

  function toggle() {
    setSoundOn(!on);
    setOn(!on);
  }

  return <IconButton name={on ? 'soundOn' : 'soundOff'} label={on ? '音：ON' : '音：OFF'} onPress={toggle} />;
}
