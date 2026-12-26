// アプリの外のページ（プライバシーポリシー・サポート）へのリンク
// Linking.openURL … ブラウザ（Safari など）でページを開く。メールアドレスなら、メールのアプリが開く
import { Linking, Text, StyleSheet, Platform } from 'react-native';
import { colors } from './colors';
import { APP_VERSION } from './news';

const BASE = 'https://sawa-d.github.io/Shogi-King';
export const PRIVACY_URL = `${BASE}/privacy.html`;
export const SUPPORT_URL = `${BASE}/support.html`;
export const CONTACT_MAIL = 'sawadgames@gmail.com';

export const openUrl = url => Linking.openURL(url).catch(() => {});

// お問い合わせのメールを開く。件名と本文の下書きを入れておく
//   本文の最初に「種類」を置き、迷惑なニックネームの通報にもそのまま使えるようにする
//   いちばん下に版番号と機種を入れておくと、不具合の原因を探しやすい
// 学習ポイント：mailto: の URL では、件名や本文の日本語・改行を encodeURIComponent で「%E3%81…」の形に直す
export function openContactMail() {
  const device = Platform.OS === 'web' ? 'Web 版' : `${Platform.OS === 'ios' ? 'iOS' : Platform.OS} ${Platform.Version}`;
  const subject = '【Shogi King】お問い合わせ';
  const body = [
    'お問い合わせの種類（どれか1つを残してください）',
    '　不具合 ／ 質問・要望 ／ 迷惑なニックネームの通報',
    '',
    '内容：',
    '',
    '',
    '（通報のときは）相手のニックネーム：',
    '（通報のときは）見かけた場所と、だいたいの日時：',
    '',
    '――――',
    `アプリ：Shogi King v${APP_VERSION}（${device}）`,
  ].join('\n');
  openUrl(`mailto:${CONTACT_MAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
}

// 文の中に置ける、朱色の下線つきのリンク
export function TextLink({ url, children, style }) {
  return (
    <Text style={[styles.link, style]} onPress={() => openUrl(url)} accessibilityRole="link">{children}</Text>
  );
}

const styles = StyleSheet.create({
  link: { color: colors.accent, textDecorationLine: 'underline' },
});
