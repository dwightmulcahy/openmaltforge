const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('English translations preserve all dynamic fields', () => {
  const src = fs.readFileSync(path.join(__dirname, '../../web/js/i18n_seed.js'), 'utf8');
  const entries = Object.entries(vm.runInNewContext(src + '; I18N_SEED'));
  assert.ok(entries.length > 0);
  const fields = text => text.match(/\{\*?\}/g) || [];
  for (const [key, values] of entries) {
    assert.ok(values[0]?.trim(), 'Missing English text for ' + key);
    assert.deepEqual(fields(values[0]), fields(key), key);
  }
});
