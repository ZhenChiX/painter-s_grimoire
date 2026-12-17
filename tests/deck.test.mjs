import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const read = path => readFileSync(new URL('../' + path, import.meta.url));
const { cards, paints } = runInNewContext(read('deck.js') + '\n({cards, paints})');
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
    assert.ok(markup.includes('<option>' + card.subject + '</option>'));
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
