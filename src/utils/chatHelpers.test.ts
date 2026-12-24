import test from 'node:test';
import assert from 'node:assert/strict';
import {
  containsBurmeseScript,
  createConversation,
  deriveConversationTitle,
  formatRelativeTime,
  loadConversationsFromStorage,
  parseSseLines,
  removeConversation,
  upsertConversation,
} from './chatHelpers';

test('containsBurmeseScript detects Myanmar Unicode characters accurately', () => {
  assert.equal(containsBurmeseScript('မင်္ဂလာပါ Joe'), true);
  assert.equal(containsBurmeseScript('Hello Joe AI Agent'), false);
});

test('deriveConversationTitle normalizes whitespace and truncates cleanly', () => {
  assert.equal(deriveConversationTitle('   '), 'New Conversation');
  assert.equal(deriveConversationTitle('  Hello\n  world  '), 'Hello world');
  const longText = 'A'.repeat(60);
  const title = deriveConversationTitle(longText);
  assert.equal(title.endsWith('…'), true);
  assert.equal(Array.from(title).length, 43);
});

test('upsertConversation places newest updated conversation first', () => {
  const c1 = createConversation('auto', 100);
  const c2 = createConversation('my', 200);
  const list = upsertConversation([c1], c2);
  assert.equal(list[0].id, c2.id);

  const c1Updated = { ...c1, title: 'Updated', updatedAt: 300 };
  const reordered = upsertConversation(list, c1Updated);
  assert.equal(reordered[0].id, c1.id);
  assert.equal(reordered.length, 2);
});

test('removeConversation removes target id without mutating input', () => {
  const c1 = createConversation('auto', 100);
  const c2 = createConversation('en', 200);
  const next = removeConversation([c1, c2], c1.id);
  assert.equal(next.length, 1);
  assert.equal(next[0].id, c2.id);
});

test('loadConversationsFromStorage handles invalid JSON and preserves valid history', () => {
  assert.deepEqual(loadConversationsFromStorage(null), []);
  assert.deepEqual(loadConversationsFromStorage('{broken json'), []);

  const conv = createConversation('my', 500);
  const loaded = loadConversationsFromStorage(JSON.stringify([conv]));
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].id, conv.id);
  assert.equal(loaded[0].language, 'my');
});

test('parseSseLines extracts complete events and keeps trailing remainder', () => {
  const chunk =
    'data: {"type":"delta","text":"မင်္ဂလာ"}\n\n' +
    'data: {"type":"delta","text":"ပါ"}\n\n' +
    'data: {"type":"do';

  const { events, remainder } = parseSseLines(chunk);
  assert.equal(events.length, 2);
  assert.equal(events[0].text, 'မင်္ဂလာ');
  assert.equal(events[1].text, 'ပါ');
  assert.equal(remainder, 'data: {"type":"do');
});

test('formatRelativeTime returns readable labels', () => {
  const now = 1_000_000;
  assert.equal(formatRelativeTime(now - 10_000, now), 'Just now');
  assert.equal(formatRelativeTime(now - 5 * 60_000, now), '5m ago');
  assert.equal(formatRelativeTime(now - 3 * 3600_000, now), '3h ago');
});
