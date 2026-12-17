import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const read = path => readFileSync(new URL('../' + path, import.meta.url));
const { cards, paints } = runInNewContext(read('deck.js') + '\n({cards, paints})');
const { messages, cardTranslations } = runInNewContext(
  read('translations.js') + '\n({messages, cardTranslations})'
);

test('Each language has complete controls, guides and five paint roles per card', () => {
  const markup = read('index.html').toString();
  const languages = [...markup.matchAll(/<option lang="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(languages.sort(), Object.keys(messages).sort());
  const placeholders = value => (value.match(/\{\w+\}/g) || []).sort();
  for (const lang of languages) {
    const strings = messages[lang];
    for (const [key, source] of Object.entries(messages.en)) {
      assert.ok(strings[key]?.trim(), lang + ' ' + key);
      assert.deepEqual(placeholders(strings[key]), placeholders(source), lang + ' ' + key);
    }
    for (const { number, genre, subject, harmony } of cards) {
      const label = lang + ' card ' + number;
      assert.ok(strings[genre] && strings[subject] && strings[harmony], label);
      if (lang === 'en') continue;
      const card = cardTranslations[lang][number];
      for (const key of ['title', 'scene', 'tip', 'reason']) assert.ok(card?.[key]?.trim(), label + ' ' + key);
      assert.equal(card.roles.length, 5, label);
      assert.ok(card.roles.every(role => role.trim()), label);
    }
  }
});
const ranges = {
  ap: ['thearmypainter.com', 'Warpaints Fanatic'],
  v: ['vallejocolors.com', 'Game Color'],
  c: ['www.mightylancergames.co.uk', 'Base', 'Layer']
};

test('Every card has unique artwork, a title, a guide and a supported subject', () => {
  const markup = read('index.html').toString();
  assert.ok(markup.includes('one of ' + cards.length + ' illustrated schemes'));
  assert.equal(new Set(cards.map(c => c.title)).size, cards.length);
  const images = new Set();
  for (const [i, card] of cards.entries()) {
    assert.equal(card.number, i + 1);
    assert.ok(card.title && card.scene && card.harmony && card.tip && card.reason);
    assert.ok(markup.includes('<option value="' + card.subject + '"'));
    assert.ok(['Fantasy', 'Grimdark'].includes(card.genre));
    const art = read('art/' + card.number + '.webp');
    assert.equal(art.toString('ascii', 8, 12), 'WEBP');
    images.add(art.toString('base64'));
  }
  assert.equal(images.size, cards.length);
});

for (const [brand, [host, ...series]] of Object.entries(ranges)) {
  test(host + ' supplies five distinct, identified paints for every card', () => {
    for (const { title, paints: palette } of cards) {
      assert.equal(palette.length, 5, title);
      const codes = new Set();
      for (const [id, role] of palette) {
        const [name, code, range, href] = paints[id][brand];
        assert.match(paints[id].hex, /^#[0-9a-f]{6}$/i);
        assert.ok(role && name && code && series.includes(range), title);
        assert.equal(new URL(href).origin, 'https://' + host);
        codes.add(code);
      }
      assert.equal(codes.size, 5, title);
    }
  });
}
