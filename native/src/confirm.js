// 「本当に〜しますか？」の確認（iPhone では標準の Alert、Web で試すときは confirm）
//   okLabel … 実行するボタンの文字（「やめる」「破棄して戻る」など）
//   onOk    … 実行するボタンが押されたときに呼ぶ関数
import { Alert, Platform } from 'react-native';

export function confirmDialog(title, message, okLabel, onOk) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n${message}`)) onOk();
    return;
  }
  Alert.alert(title, message, [
    { text: 'キャンセル', style: 'cancel' },
    { text: okLabel, style: 'destructive', onPress: onOk },
  ]);
}
