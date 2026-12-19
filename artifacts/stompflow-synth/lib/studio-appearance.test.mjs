import assert from 'node:assert/strict';
import test from 'node:test';
import { isStudioTheme, STUDIO_THEME_OPTIONS } from '../constants/colors.ts';
import { makeInitialState, makeProjectBundle } from '../constants/studio.ts';

test('studio supports the source Neon Noir and Daylight themes', () => {
  assert.equal(isStudioTheme('neon_noir'), true);
  assert.equal(isStudioTheme('daylight'), true);
  assert.deepEqual(
    STUDIO_THEME_OPTIONS.map((option) => option.id),
    ['neon_noir', 'daylight', 'aurora_slate', 'dw8000_vintage', 'nocturne_brass'],
  );
  for (const option of STUDIO_THEME_OPTIONS) assert.equal(isStudioTheme(option.id), true);
  assert.equal(isStudioTheme('system'), false);
});

test('new .420 projects preserve the selected theme', () => {
  const state = makeInitialState();
  const bundle = makeProjectBundle(state, 'DAYLIGHT_SESSION', [], 'daylight');

  assert.equal(bundle.projectName, 'DAYLIGHT_SESSION');
  assert.equal(bundle.uiConfig.theme, 'daylight');
});

test('existing project exports keep the Neon Noir default', () => {
  const bundle = makeProjectBundle(makeInitialState(), 'NOIR_SESSION');

  assert.equal(bundle.uiConfig.theme, 'neon_noir');
});
