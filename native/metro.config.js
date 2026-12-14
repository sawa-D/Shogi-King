// Metro（アプリのコードを1つにまとめる道具）の設定
// ふつうは native フォルダの中のファイルしか読めないので、
// Web 版と共有しているルール（../js/engine.js など）と、音のファイル（../bgm、../効果音）も
// 読めるように場所を教えている
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);
config.watchFolders = [
  path.resolve(__dirname, '../js'),
  path.resolve(__dirname, '../bgm'),
  path.resolve(__dirname, '../効果音'),
];
// native の外にあるファイルが部品（react-native など）を使うときも、native/node_modules から探す
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')];

module.exports = config;
