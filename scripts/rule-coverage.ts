/**
 * Lists which rules in specs/rules.md have a passing test that names them.
 * Run the Vitest tests first. With --strict, gaps make it fail.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

export interface TestResult {
  name: string;
  passed: boolean;
}

export interface Coverage {
  covered: string[];
  missing: string[];
  /** IDs named by a test that rules.md does not contain. */
  unknown: string[];
}

const findIds = (text: string) => new Set(text.match(/\b[A-Z]+-\d+\b/g));

export function ruleCoverage(rules: string, tests: readonly TestResult[]): Coverage {
  const ruleIds = findIds(rules);
  const passing = findIds(
    tests
      .filter((test) => test.passed)
      .map((test) => test.name)
      .join('\n'),
  );
  const named = findIds(tests.map((test) => test.name).join('\n'));
  return {
    covered: [...ruleIds].filter((id) => passing.has(id)),
    missing: [...ruleIds].filter((id) => !passing.has(id)),
    unknown: [...named].filter((id) => !ruleIds.has(id)),
  };
}

interface VitestReport {
  testResults: {
    name: string;
    assertionResults: { fullName: string; status: string }[];
  }[];
}

function main() {
  const root = path.join(import.meta.dirname, '..');
  const rules = readFileSync(path.join(root, 'specs/rules.md'), 'utf8');

  let json: string;
  try {
    json = readFileSync(path.join(root, 'reports/vitest.json'), 'utf8');
  } catch {
    console.error('No test results found. Run "npm test" first.');
    process.exitCode = 1;
    return;
  }

  const report = JSON.parse(json) as VitestReport;
  // Tests of the tools are not tests of the rules, and bot tests have IDs of their own.
  const otherTests = ['tests/tools', 'tests/bots'].map((folder) => path.join(root, folder) + path.sep);
  const tests = report.testResults
    .filter((file) => !otherTests.some((folder) => path.normalize(file.name).startsWith(folder)))
    .flatMap((file) =>
      file.assertionResults.map((test) => ({
        name: test.fullName,
        passed: test.status === 'passed',
      })),
    );

  const { covered, missing, unknown } = ruleCoverage(rules, tests);
  const total = covered.length + missing.length;
  console.log(`Rule coverage: ${String(covered.length)} of ${String(total)} rules have a passing test.`);
  if (missing.length > 0) console.log(`No passing test: ${missing.join(', ')}`);
  if (unknown.length > 0) console.log(`Named by a test but not in rules.md: ${unknown.join(', ')}`);

  const complete = missing.length === 0 && unknown.length === 0;
  if (process.argv.includes('--strict') && !complete) process.exitCode = 1;
}

if (import.meta.main) main();
