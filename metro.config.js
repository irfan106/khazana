const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Drizzle migrations (.sql) are imported directly.
config.resolver.sourceExts.push('sql');

module.exports = config;
