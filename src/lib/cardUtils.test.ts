import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCardShareUrl,
  buildWhatsAppShareUrl,
  generateUniqueCardId,
  GreetingCardInputSchema,
  isSafePhotoDataUrl,
  isValidCardId,
  parseAppRoute,
  splitMessageParagraphs,
} from './cardUtils';

test('GreetingCardInputSchema accepts valid card payload and trims whitespace', () => {
  const parsed = GreetingCardInputSchema.safeParse({
    receiverName: '  Clara  ',
    senderName: '  David  ',
    message: '  Wishing you warmth and snow!  ',
    theme: 'emerald-pine',
    musicEnabled: true,
    published: true,
  });
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.receiverName, 'Clara');
    assert.equal(parsed.data.senderName, 'David');
    assert.equal(parsed.data.message, 'Wishing you warmth and snow!');
  }
});

test('GreetingCardInputSchema rejects missing receiver name or unknown theme', () => {
  const missingName = GreetingCardInputSchema.safeParse({
    receiverName: '   ',
    senderName: 'Alex',
    message: 'Happy Holidays',
    theme: 'midnight-gold',
    musicEnabled: true,
    published: true,
  });
  assert.equal(missingName.success, false);

  const badTheme = GreetingCardInputSchema.safeParse({
    receiverName: 'Elena',
    senderName: 'Alex',
    message: 'Happy Holidays',
    theme: 'neon-pink',
    musicEnabled: true,
    published: true,
  });
  assert.equal(badTheme.success, false);
});

test('isValidCardId blocks path traversal and oversized IDs', () => {
  assert.equal(isValidCardId('clara-x7k2m9'), true);
  assert.equal(isValidCardId('demo-noel'), true);
  assert.equal(isValidCardId('ab'), false);
  assert.equal(isValidCardId('../admin'), false);
  assert.equal(isValidCardId('card/with/slash'), false);
  assert.equal(isValidCardId('a'.repeat(65)), false);
  assert.equal(isValidCardId('bad id with spaces'), false);
});

test('generateUniqueCardId produces safe slug IDs for Unicode names', () => {
  const id = generateUniqueCardId('Noël & José!', 'k9p2z4');
  assert.equal(id, 'noel-jose-k9p2z4');
  assert.equal(isValidCardId(id), true);
});

test('isSafePhotoDataUrl only allows bounded JPEG/PNG/WebP base64 URIs', () => {
  assert.equal(
    isSafePhotoDataUrl('data:image/jpeg;base64,' + 'A'.repeat(64)),
    true
  );
  assert.equal(
    isSafePhotoDataUrl('data:image/svg+xml;base64,' + 'A'.repeat(64)),
    false
  );
  assert.equal(isSafePhotoDataUrl('javascript:alert(1)'), false);
  assert.equal(
    isSafePhotoDataUrl('data:image/png;base64,' + 'A'.repeat(360000)),
    false
  );
});

test('share URL builders and message splitter format output cleanly', () => {
  const shareUrl = buildCardShareUrl('https://example.com/', 'elena-abc123');
  assert.equal(shareUrl, 'https://example.com/card/elena-abc123');

  const waUrl = buildWhatsAppShareUrl('Elena', shareUrl);
  assert.ok(waUrl.startsWith('https://wa.me/?text='));
  assert.ok(decodeURIComponent(waUrl).includes('Merry Christmas, Elena!'));
  assert.ok(decodeURIComponent(waUrl).includes(shareUrl));

  const lines = splitMessageParagraphs('Line one\n\n  Line two \r\n\r\nLine three');
  assert.deepEqual(lines, ['Line one', 'Line two', 'Line three']);
});

test('parseAppRoute distinguishes public home, hidden admin, and card paths', () => {
  assert.deepEqual(parseAppRoute('/'), { view: 'home' });
  assert.deepEqual(parseAppRoute('/admin'), { view: 'admin' });
  assert.deepEqual(parseAppRoute('/admin/'), { view: 'admin' });
  assert.deepEqual(parseAppRoute('/card/clara-99x'), {
    view: 'card',
    cardId: 'clara-99x',
  });
});
