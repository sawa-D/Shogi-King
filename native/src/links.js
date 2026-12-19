// アプリの外のページ（プライバシーポリシー・サポート）へのリンク
// Linking.openURL … ブラウザ（Safari など）でページを開く。メールアドレスなら、メールのアプリが開く
import { Linking, Text, StyleSheet } from 'react-native';
import { colors } from './colors';

const BASE = 'https://sawa-d.github.io/Shogi-King';
export const PRIVACY_URL = `${BASE}/privacy.html`;
export const SUPPORT_URL = `${BASE}/support.html`;
export const CONTACT_MAIL = 'sawadgames@gmail.com';

export const openUrl = url => Linking.openURL(url).catch(() => {});

// 文の中に置ける、朱色の下線つきのリンク
export function TextLink({ url, children, style }) {
  return (
    <Text style={[styles.link, style]} onPress={() => openUrl(url)} accessibilityRole="link">{children}</Text>
  );
}

const styles = StyleSheet.create({
  link: { color: colors.accent, textDecorationLine: 'underline' },
});
