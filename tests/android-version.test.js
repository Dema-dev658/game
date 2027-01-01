const assert = require('assert');
const { versionCode, applyVersion } = require('../packaging/android/set-version.js');

assert.strictEqual(versionCode('3.1.2'), 30102);
const order = ['3.1.2', '3.1.10', '3.2.0', '3.10.0', '4.0.0'].map(versionCode);
assert.deepStrictEqual(order, [...order].sort((a, b) => a - b));
assert.throws(() => versionCode('3.1'));
assert.throws(() => versionCode('3.100.0'));
assert.strictEqual(applyVersion('versionCode 1\nversionName "1.0"', '3.1.2'), 'versionCode 30102\nversionName "3.1.2"');
assert.throws(() => applyVersion('versionCode = x', '3.1.2'));
console.log('android-version: OK');
