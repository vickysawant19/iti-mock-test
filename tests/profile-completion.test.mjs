import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getMissingAdditionalStudentFields,
  normalizeAadharNumber,
  shouldPromptMissingDetails,
  validateAadharField,
} from '../src/utils/profileCompletion.js';
import { buildUserProfilePayload } from '../src/services/auth/userProfileCore.js';

test('getMissingAdditionalStudentFields detects missing DVET profile fields in order', () => {
  const emptyMissing = getMissingAdditionalStudentFields({ userId: 'u1' });
  assert.deepEqual(
    emptyMissing.map((f) => f.key),
    ['motherName', 'religion', 'category', 'qualification', 'aadharNo']
  );

  const partialMissing = getMissingAdditionalStudentFields({
    motherName: 'Sunita',
    religion: 'Hindu',
    category: '  ',
    qualification: null,
    aadharNo: '1234 5678 9012',
  });
  assert.deepEqual(
    partialMissing.map((f) => f.key),
    ['category', 'qualification']
  );

  const complete = getMissingAdditionalStudentFields({
    motherName: 'Sunita',
    religion: 'Hindu',
    category: 'OBC',
    qualification: '10th Pass (SSC)',
    aadharNo: '1234 5678 9012',
  });
  assert.equal(complete.length, 0);
});

test('normalizeAadharNumber & validateAadharField normalize 12-digit numbers and reject invalid ones', () => {
  assert.equal(normalizeAadharNumber('123456789012'), '1234 5678 9012');
  assert.equal(normalizeAadharNumber('1234-5678-9012'), '1234 5678 9012');
  assert.equal(validateAadharField('1234-5678-9012'), true);
  assert.equal(validateAadharField('12345'), 'Aadhar number must be exactly 12 digits.');
  assert.equal(validateAadharField(''), 'Aadhar number is required.');
});

test('shouldPromptMissingDetails respects role, active exam routes, and regular interval snooze', () => {
  const studentUser = { $id: 's1', labels: ['Student'] };
  const incompleteProfile = { $id: 's1', role: ['Student'], motherName: 'Sunita' };

  assert.equal(
    shouldPromptMissingDetails({
      profile: incompleteProfile,
      user: studentUser,
      pathname: '/arena',
      nowMs: 5000,
      nextPromptAt: 0,
    }),
    true
  );

  // Respects snooze interval until nextPromptAt arrives
  assert.equal(
    shouldPromptMissingDetails({
      profile: incompleteProfile,
      user: studentUser,
      pathname: '/arena',
      nowMs: 5000,
      nextPromptAt: 10000,
    }),
    false
  );
  assert.equal(
    shouldPromptMissingDetails({
      profile: incompleteProfile,
      user: studentUser,
      pathname: '/arena',
      nowMs: 10000,
      nextPromptAt: 10000,
    }),
    true
  );

  // Never prompts teachers or during live exams
  assert.equal(
    shouldPromptMissingDetails({
      profile: incompleteProfile,
      user: { $id: 't1', labels: ['Teacher'] },
      pathname: '/batches/records',
      nowMs: 5000,
    }),
    false
  );
  assert.equal(
    shouldPromptMissingDetails({
      profile: incompleteProfile,
      user: studentUser,
      pathname: '/start-mock-test/paper-1',
      nowMs: 5000,
    }),
    false
  );
});

test('buildUserProfilePayload preserves and normalizes the 5 additional profile fields', () => {
  const payload = buildUserProfilePayload({
    motherName: '  Sunita Sawant  ',
    religion: 'Hindu',
    category: 'OBC',
    qualification: '10th Pass (SSC)',
    aadharNo: '123456789012',
  });

  assert.deepEqual(payload, {
    motherName: 'Sunita Sawant',
    religion: 'Hindu',
    category: 'OBC',
    qualification: '10th Pass (SSC)',
    aadharNo: '1234 5678 9012',
  });
});
