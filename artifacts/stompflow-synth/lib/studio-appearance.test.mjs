import assert from 'node:assert/strict';
import test from 'node:test';
import { isStudioTheme } from '../constants/colors.ts';
import { makeInitialState, makeProjectBundle } from '../constants/studio.ts';

test('studio supports the source Neon Noir and Daylight themes', () => {
  assert.equal(isStudioTheme('neon_noir'), true);
  assert.equal(isStudioTheme('daylight'), true);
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
