// Jest runs in Node: back react-native-quick-crypto with Node's crypto (same API surface).
const crypto = require('crypto');
const { Buffer } = require('buffer');

const QuickCrypto = { ...crypto, Buffer };

module.exports = { __esModule: true, default: QuickCrypto, ...QuickCrypto };
