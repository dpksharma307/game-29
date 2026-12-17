import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { expect, test } from 'vitest';

// The real lint settings, without the rules that need the file to exist on disk.
const eslint = new ESLint({ overrideConfig: tseslint.configs.disableTypeChecked });

const LIMIT_RULES = ['local/folder-limits', 'no-restricted-globals', 'no-restricted-properties'];

async function brokenLimits(filePath: string, code: string) {
  const [result] = await eslint.lintText(code, { filePath });
  const messages = result?.messages ?? [];
  expect(messages.filter((message) => message.fatal)).toEqual([]);
  return messages.map((message) => message.ruleId).filter((id) => LIMIT_RULES.includes(id ?? ''));
}

test.each([
  ['src/engine/a.ts', "import { b } from './b'; b();"],
  ['src/engine/deep/a.ts', "import { b } from '../b'; b();"],
  ['src/bots/a.ts', "import type { Seat } from '../engine/seats'; export type A = Seat;"],
  ['src/bots/a.ts', "import { type Seat } from '../engine/seats'; export type A = Seat;"],
  ['src/bots/a.ts', "import { rank } from '../engine/cards'; rank();"],
  ['src/match/a.ts', "import { x } from '../engine/state'; x();"],
  ['src/match/a.ts', "import { x } from '../bots/random'; x();"],
  ['src/ui/a.ts', "import { x } from '../match/runner'; x();"],
  ['src/ui/a.ts', "import { x } from '../voice/voice'; x();"],
  ['src/voice/a.ts', "import { x } from '../match/online'; x();"],
  ['src/voice/a.ts', "import type { Seat } from '../engine/seats'; export type A = Seat;"],
  ['src/server/a.ts', "import { x } from '../match/live'; x();"],
  ['src/server/a.ts', "import { DurableObject } from 'cloudflare:workers'; DurableObject();"],
  ['src/ui/a.ts', "import type { Seat } from '../engine/seats'; export type A = Seat;"],
  ['src/ui/a.ts', "import { createRoot } from 'react-dom/client'; createRoot();"],
])('%s may contain: %s', async (file, code) => {
  expect(await brokenLimits(file, code)).toEqual([]);
});

test.each([
  ['src/engine/a.ts', "import { x } from '../ui/Table'; x();"],
  ['src/engine/a.ts', "import type { X } from '../match/runner'; export type A = X;"],
  ['src/engine/a.ts', "import { x } from './../bots/random'; x();"],
  ['src/engine/a.ts', "export { x } from '../bots/random';"],
  ['src/engine/a.ts', "export * from '../bots/random';"],
  ['src/engine/a.ts', "export const x = import('../bots/random');"],
  ['src/engine/a.ts', "export const x = (name: string) => import(name);"],
  ['src/engine/a.ts', "export type A = import('../bots/random').X;"],
  ['src/engine/a.ts', "import { readFileSync } from 'node:fs'; readFileSync('x');"],
  ['src/bots/a.ts', "import { x } from '../engine/state'; x();"],
  ['src/bots/a.ts', "import { x } from '../engine/cards-secret'; x();"],
  ['src/bots/a.ts', "import type { X } from '../match/runner'; export type A = X;"],
  ['src/match/a.ts', "import { x } from '../ui/Table'; x();"],
  ['src/match/a.ts', "import { useState } from 'react'; useState();"],
  ['src/ui/a.ts', "import { x } from '../engine/state'; x();"],
  ['src/ui/a.ts', "import { x } from '../bots/random'; x();"],
  ['src/ui/a.ts', "import { x } from 'some-library'; x();"],
  ['src/ui/a.ts', "import { x } from '../../tests/helper'; x();"],
  ['src/ui/a.ts', "import { x } from '../server/table'; x();"],
  ['src/match/a.ts', "import type { X } from '../server/table'; export type A = X;"],
  ['src/server/a.ts', "import { x } from '../ui/text'; x();"],
  ['src/server/a.ts', "import { x } from 'react'; x();"],
  ['src/voice/a.ts', "import { x } from '../ui/text'; x();"],
  ['src/match/a.ts', "import { x } from '../voice/voice'; x();"],
  ['src/a.ts', 'export const x = 1;'],
  ['src/other/a.ts', 'export const x = 1;'],
])('%s may not contain: %s', async (file, code) => {
  expect(await brokenLimits(file, code)).toEqual(['local/folder-limits']);
});

test('the engine may not use random numbers', async () => {
  const code = 'export const x = Math.random();';
  expect(await brokenLimits('src/engine/a.ts', code)).toEqual(['no-restricted-properties']);
});

test('the engine may not use the clock', async () => {
  const code = 'export const x = Date.now();';
  expect(await brokenLimits('src/engine/a.ts', code)).toEqual(['no-restricted-globals']);
});
