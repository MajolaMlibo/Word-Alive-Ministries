const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const ts = require('typescript');
const source = fs.readFileSync(path.join(__dirname, '../src/services/bibleService.ts'), 'utf8');
const referenceSource = fs.readFileSync(path.join(__dirname, '../src/services/scriptureReference.ts'), 'utf8');
const cache = new Map();
const reader = {};
const references = {};
let requests = 0;
let offline = false;
const requestUrls = [];
const passage = { reference: 'John 1', text: 'Fixture', verses: [{ verse: 1, text: 'Fixture' }] };
vm.runInNewContext(ts.transpile(referenceSource, { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }), {
  exports: references,
});
vm.runInNewContext(ts.transpile(source, { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }), {
  exports: reader,
  require: module => module === './scriptureReference'
    ? references
    : ({ __esModule: true, default: { getItem: key => cache.get(key), setItem: async (key, value) => cache.set(key, value) } }),
  AbortController, setTimeout, clearTimeout, fetch: async url => {
    requests++;
    requestUrls.push(String(url));
    if (offline) throw new Error('offline');
    return { ok: true, json: async () => passage };
  },
});
(async () => {
  const fullSingleChapterReferences = {
    Obadiah: 'Obadiah 1:1-21',
    Philemon: 'Philemon 1:1-25',
    '2 John': '2 John 1:1-13',
    '3 John': '3 John 1:1-15',
    Jude: 'Jude 1:1-25',
  };
  for (const [book, reference] of Object.entries(fullSingleChapterReferences)) {
    assert.equal(reader.getReaderChapterReference(book, 1), reference, book);
  }
  assert.equal(reader.getReaderChapterReference('John', 3), 'John 3');

  assert.equal((await reader.fetchScripture('John 1')).text, 'Fixture');
  offline = true;
  assert.equal((await reader.fetchScripture('John 1')).text, 'Fixture');
  assert.equal(requests, 1);
  assert.match((await reader.fetchScripture('John 2')).text, /not been downloaded/);
  const beforeInvalidPreview = requests;
  const invalidPreview = await reader.getDailyVersePreview('Exodus 5-77');
  assert.equal(invalidPreview.preview, null);
  assert.match(invalidPreview.error.message, /could not be interpreted/i);
  assert.equal(requests, beforeInvalidPreview);
  offline = false;
  const obadiahReference = reader.getReaderChapterReference('Obadiah', 1);
  await reader.fetchScripture(obadiahReference);
  assert.match(requestUrls.at(-1), /Obadiah%201%3A1-21/);
  console.log('PASS: saved chapters open offline, invalid readings make no request, and single-chapter books request full explicit ranges.');
})().catch(error => { console.error(error); process.exitCode = 1; });
