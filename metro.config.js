// Metro. `.data` files are assets of the app, not JavaScript modules: the WaniKani course is one (assets/wanikani).
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
if (!config.resolver.assetExts.includes('data')) config.resolver.assetExts.push('data');

module.exports = config;
