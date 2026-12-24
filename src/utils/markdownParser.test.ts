import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseInlineSegments,
  parseMarkdownBlocks,
  sanitizeHref,
} from './markdownParser';

test('parseMarkdownBlocks parses headings, lists, and fenced code blocks', () => {
  const sample = [
    '# Step-by-Step Guide',
    '',
    'Here is a quick example:',
    '',
    '1. First step',
    '2. Second step',
    '',
    '```ts',
    'const greeting = "မင်္ဂလာပါ";',
    '```',
  ].join('\n');

  const blocks = parseMarkdownBlocks(sample);
  assert.equal(blocks[0].type, 'heading');
  assert.equal(blocks[1].type, 'paragraph');
  assert.equal(blocks[2].type, 'list');
  if (blocks[2].type === 'list') {
    assert.equal(blocks[2].ordered, true);
    assert.deepEqual(blocks[2].items, ['First step', 'Second step']);
  }
  assert.equal(blocks[3].type, 'code');
  if (blocks[3].type === 'code') {
    assert.equal(blocks[3].language, 'ts');
    assert.equal(blocks[3].code, 'const greeting = "မင်္ဂလာပါ";');
  }
});

test('parseInlineSegments handles bold, inline code, and safe links', () => {
  const segments = parseInlineSegments(
    'Use `fetch()` with **TypeScript** or [Docs](https://example.com).'
  );

  assert.equal(segments.some((s) => s.type === 'code' && s.text === 'fetch()'), true);
  assert.equal(segments.some((s) => s.type === 'bold' && s.text === 'TypeScript'), true);
  assert.equal(
    segments.some(
      (s) => s.type === 'link' && s.label === 'Docs' && s.href === 'https://example.com'
    ),
    true
  );
});

test('sanitizeHref blocks javascript: URLs', () => {
  assert.equal(sanitizeHref('javascript:alert(1)'), null);
  assert.equal(sanitizeHref('https://ai.google.dev'), 'https://ai.google.dev');
});

test('parseMarkdownBlocks parses horizontal rules and tables', () => {
  const sample = [
    '---',
    '',
    '| Method | Meaning |',
    '| :--- | :--- |',
    '| GET | Read data |',
    '| POST | Create data |',
  ].join('\n');

  const blocks = parseMarkdownBlocks(sample);
  assert.equal(blocks[0].type, 'hr');
  assert.equal(blocks[1].type, 'table');
  if (blocks[1].type === 'table') {
    assert.deepEqual(blocks[1].headers, ['Method', 'Meaning']);
    assert.deepEqual(blocks[1].rows, [
      ['GET', 'Read data'],
      ['POST', 'Create data'],
    ]);
  }
});
