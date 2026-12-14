// Metro（アプリのコードを1つにまとめる道具）の設定
// ふつうは native フォルダの中のファイルしか読めないので、
// Web 版と共有しているルール（../js/engine.js など）も読めるように場所を教えている
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);
config.watchFolders = [path.resolve(__dirname, '../js')];

module.exports = config;
