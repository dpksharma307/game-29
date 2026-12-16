import { expect, test } from 'vitest';
import { ruleCoverage } from '../../scripts/rule-coverage.ts';

const rules = `
- **PLAY-1.** The leader starts.
| SET-1 | Minimum bid |
### A complete deal (EX-13)
`;

test('sorts rules into covered and missing', () => {
  const result = ruleCoverage(rules, [
    { name: 'playing PLAY-1: the leader starts', passed: true },
    { name: 'a complete deal (EX-13)', passed: true },
  ]);
  expect(result).toEqual({ covered: ['PLAY-1', 'EX-13'], missing: ['SET-1'], unknown: [] });
});

test('does not count a test that was skipped or failed', () => {
  const result = ruleCoverage(rules, [{ name: 'PLAY-1 works', passed: false }]);
  expect(result.covered).toEqual([]);
  expect(result.missing).toContain('PLAY-1');
});

test('does not mistake a longer ID for a shorter one', () => {
  const result = ruleCoverage(rules, [{ name: 'PLAY-12 works', passed: true }]);
  expect(result.covered).toEqual([]);
  expect(result.unknown).toEqual(['PLAY-12']);
});
