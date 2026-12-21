import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { lockedIn, versionProblems, withCurrent } from '../scripts/check-versions.mjs';

const current = { '@garage/cli': '0.9.0', '@garage/screen-schema': '0.6.0' };
const repo = (ranges, locked) => ({ name: 'domain-x', ranges, locked });

describe('the platform packages each repo installs', () => {
  it('is fine when a repo asks for and locks what the sdk has now', () => {
    assert.deepEqual(versionProblems(current, [repo({ '@garage/cli': '^0.9.0' }, { '@garage/cli': ['0.9.0'] })]), []);
  });
  it('names a locked version the sdk no longer publishes: a fresh registry would not have it', () => {
    const [problem] = versionProblems(current, [repo({ '@garage/cli': '^0.9.0' }, { '@garage/cli': ['0.8.1'] })]);
    assert.match(problem, /domain-x.*@garage\/cli.*0\.8\.1.*0\.9\.0/);
  });
  it('names a range that does not ask for the current version', () => {
    assert.equal(versionProblems(current, [repo({ '@garage/screen-schema': '^0.1.0' }, {})]).length, 1);
  });
  it('reads locked versions from an npm lockfile and from a pnpm one, nested copies included', () => {
    assert.deepEqual(lockedIn('package-lock.json', JSON.stringify({ packages: { 'node_modules/@garage/cli': { version: '0.9.0' }, 'node_modules/@garage/cli/node_modules/@garage/screen-schema': { version: '0.1.0' }, 'node_modules/express': { version: '5.0.0' } } })), { '@garage/cli': ['0.9.0'], '@garage/screen-schema': ['0.1.0'] });
    assert.deepEqual(lockedIn('pnpm-lock.yaml', "packages:\n\n  '@garage/cli@0.9.0':\n    resolution: {}\n\n  '@garage/screen-schema@0.6.0':\n    resolution: {}\n"), { '@garage/cli': ['0.9.0'], '@garage/screen-schema': ['0.6.0'] });
  });
  it('writes the current version into a package file, and touches nothing else', () => {
    const before = '{\n  "dependencies": {\n    "@garage/cli": "^0.8.1",\n    "express": "^5.1.0"\n  }\n}\n';
    assert.equal(withCurrent(before, current), '{\n  "dependencies": {\n    "@garage/cli": "^0.9.0",\n    "express": "^5.1.0"\n  }\n}\n');
  });
});
