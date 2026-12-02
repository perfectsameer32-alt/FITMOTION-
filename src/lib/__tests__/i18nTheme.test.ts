import test from 'node:test';
import assert from 'node:assert/strict';

import { en, hi, kn, translate, LANGUAGE_OPTIONS, type TranslationKey } from '../../i18n';

test('all English translation keys exist and are non-empty in Hindi and Kannada', () => {
  const keys = Object.keys(en) as TranslationKey[];
  assert.ok(keys.length >= 60);

  for (const key of keys) {
    assert.ok(typeof en[key] === 'string' && en[key].trim().length > 0, `Missing en key: ${key}`);
    assert.ok(typeof hi[key] === 'string' && hi[key].trim().length > 0, `Missing hi key: ${key}`);
    assert.ok(typeof kn[key] === 'string' && kn[key].trim().length > 0, `Missing kn key: ${key}`);
  }
});

test('translate returns Hindi Devanagari and Kannada Unicode text and falls back to English', () => {
  assert.equal(translate('en', 'nav.dashboard'), 'Dashboard');
  assert.equal(translate('hi', 'nav.dashboard'), 'डैशबोर्ड');
  assert.equal(translate('kn', 'nav.dashboard'), 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್');

  // Brand name FITMOTION remains untranslated
  assert.ok(translate('hi', 'auth.signInSubtitle').includes('FITMOTION'));
  assert.ok(translate('kn', 'auth.signInSubtitle').includes('FITMOTION'));

  // Unsupported language code falls back to English
  assert.equal(translate('fr' as never, 'common.saveChanges'), 'Save Changes');
});

test('LANGUAGE_OPTIONS includes English, Hindi, and Kannada', () => {
  const codes = LANGUAGE_OPTIONS.map((o) => o.code);
  assert.deepEqual(codes, ['en', 'hi', 'kn']);
});
