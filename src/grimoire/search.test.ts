import { test } from 'node:test';
import assert from 'node:assert/strict';
import { search } from './search';
import { SPELLS } from './pages';

const top = (q: string) => search(q)[0]?.page.id;

test('every suggested spell finds a page', () => {
  for (const s of SPELLS) assert.ok(top(s), `no answer for "${s}"`);
});

test('common recruiter questions land on the right page', () => {
  const cases: [string, string][] = [
    ['Who are you?', 'who'],
    ['What is your best project?', 'best'],
    ['Tell me about your internships', 'iit'],
    ['What hackathons have you won?', 'hackathons'],
    ['Why Japan?', 'japan'],
    ['How can I hire you?', 'hire'],
    ['what tech stack do you use', 'skills'],
    ['ICPC rank', 'icpc'],
    ['leetcode', 'dsa'],
    ['do you play guitar', 'music'],
    ['who is your f1 driver', 'sport'],
    ['medical imaging work', 'infosys'],
  ];
  for (const [q, want] of cases) assert.equal(top(q), want, q);
});

test('typos still match', () => {
  assert.equal(top('hackthon wins'), 'hackathons');
  assert.equal(top('intrenship experiance'), 'iit');
  assert.equal(top('japanes'), 'japan');
});

test('unrelated questions return nothing instead of a guess', () => {
  assert.equal(search('what is the capital of peru').length, 0);
  assert.equal(search('').length, 0);
  assert.equal(search('???').length, 0);
});
