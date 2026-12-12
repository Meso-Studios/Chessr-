import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesText = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');
const blueprint = JSON.parse(
  fs.readFileSync(new URL('./firebase-blueprint.json', import.meta.url), 'utf8')
);

test('firestore.rules includes default-deny global safety net and rules_version 2', () => {
  assert.match(rulesText, /rules_version = '2';/);
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
});

test('firestore.rules covers every collection declared in firebase-blueprint.json', () => {
  const paths = Object.keys(blueprint.firestore);
  assert.ok(paths.includes('/profiles/{userId}'));
  assert.ok(paths.includes('/users/{userId}'));
  assert.ok(paths.includes('/matches/{matchId}'));
  assert.ok(paths.includes('/matches/{matchId}/history/{moveId}'));
  assert.ok(paths.includes('/matchRecords/{recordId}'));

  assert.match(rulesText, /match \/profiles\/\{userId\}/);
  assert.match(rulesText, /match \/users\/\{userId\}/);
  assert.match(rulesText, /match \/matches\/\{matchId\}/);
  assert.match(rulesText, /match \/history\/\{moveId\}/);
  assert.match(rulesText, /match \/matchRecords\/\{recordId\}/);
});

test('Dirty Dozen security invariants are statically enforced in firestore.rules', () => {
  // 1. Verified email gate on writes
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  // 2. Path variable ID regex hardening
  assert.match(rulesText, /function isValidId\(id\)/);
  assert.match(rulesText, /id\.matches\('\^\[a-zA-Z0-9_\\\\-\]\+\$'\)/);
  // 3. PII isolation on /users/{userId}
  assert.match(rulesText, /match \/users\/\{userId\}[\s\S]*allow list: if false;/);
  // 4. Strict server timestamps
  assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesText, /incoming\(\)\.updatedAt == request\.time/);
  // 5. Terminal state lock on matches
  assert.match(rulesText, /existing\(\)\.status in \['waiting', 'active'\]/);
  // 6. Action-based update key allowlisting
  assert.match(rulesText, /affectedKeys\(\)\.hasOnly\(/);
  // 7. No blanket isSignedIn() list rules
  assert.doesNotMatch(rulesText, /allow list:\s*if\s*isSignedIn\(\);/);
  // 8. Validation blueprint invoked on every update
  assert.match(rulesText, /allow update:[\s\S]*isValidProfile\(incoming\(\), userId\)/);
  assert.match(rulesText, /allow update:[\s\S]*isValidUserPrivate\(incoming\(\), userId\)/);
  assert.match(rulesText, /allow update:[\s\S]*isValidMatch\(incoming\(\), matchId\)/);
});
