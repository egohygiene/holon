import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import review from '../../blueprints/repository-checks/files/.config/holon/repository-checks/review.cjs';

const script = fileURLToPath(new URL('../../blueprints/repository-checks/files/.config/holon/repository-checks/review.cjs', import.meta.url));
const policy = { version: '1.0.0-alpha.1', approval: null, status: 'proposed', enforcement: 'observe',
  types: [{ type: 'feat', emoji: '✨', release_hint: 'minor' }] };
const section = { type: 'feat', section: 'Features', hidden: false };
const local = { types: [{ ...section, emoji: '✨', semver: 'minor' }], releaseTitle: 'example' };
const release = { 'pull-request-title-pattern': 'example', 'changelog-sections': [section] };

test('history compares projections and reports differences without exporting local content', () => {
  const base = review.compare(policy, local, release);
  assert.deepEqual(base, { mode: 'observe', shared: 1, localOnly: 0, upstreamOnly: 0,
    emojiDifferences: 0, releaseHintDifferences: 0, titleMatches: true, sectionsMatch: true });
  const edited = { ...local, types: [
    { ...local.types[0], emoji: 'x', semver: 'none' },
    { ...local.types[0], type: 'unpublished-example' },
  ] };
  const actual = review.compare(policy, edited, {});
  assert.equal(actual.emojiDifferences, 1);
  assert.equal(actual.releaseHintDifferences, 1);
  assert.equal(actual.localOnly, 1);
  assert.equal(actual.sectionsMatch, false);
  assert.equal(actual.titleMatches, false);
  assert.equal(JSON.stringify(actual).includes('unpublished-example'), false);
  assert.throws(() => review.compare(policy, { ...local, types: [...local.types, ...local.types] }, release));
  assert.throws(() => review.compare({ ...policy, enforcement: 'block' }, local, release));
});

test('contract matches the materializer and refuses a substituted policy', () => {
  const read = path => JSON.parse(readFileSync(path, 'utf8'));
  const contract = read(join(script, '..', 'contract.json'));
  const source = read(new URL('../../catalog/gitignore-materialization.json', import.meta.url));
  assert.equal(contract.ignores.source, source.repository + '@' + source.revision);
  assert.equal(contract.ignores.catalog_sha256, source.catalog_sha256);
  const bad = spawnSync(process.execPath, [script, 'history', script, script, script]);
  assert.equal(bad.status, 2);
  assert.equal(bad.stdout.length, 0);
  assert.ok(!bad.stderr.toString().includes(script));
});

test('effective rules include nested and local exclusions, negation and tracked matches', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'review-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const options = { cwd, env: { PATH: process.env.PATH, HOME: cwd, GIT_CONFIG_NOSYSTEM: '1' } };
  const git = (...args) => execFileSync('git', args, options);
  git('init', '-q');
  writeFileSync(join(cwd, 'once.txt'), 'one');
  git('add', 'once.txt');
  const before = git('ls-files', '--stage');
  writeFileSync(join(cwd, '.gitignore'), '.env*\n!.env.example\nnode_modules/\nonce.txt\n');
  writeFileSync(join(cwd, '.git/info/exclude'), 'private-*\n');
  mkdirSync(join(cwd, 'src'));
  writeFileSync(join(cwd, 'src/.gitignore'), '*.ts\n');
  writeFileSync(join(cwd, 'src/app.ts'), 'data');
  writeFileSync(join(cwd, 'private-file\nwith spaces'), 'local');
  const out = execFileSync(process.execPath, [script, 'ignores'], options);
  assert.deepEqual(JSON.parse(out), { mode: 'observe', ignoredUntracked: 2, trackedMatching: 1,
    unexpectedlyHidden: ['src/holon-probe.ts'], unexpectedlyVisible: [] });
  assert.deepEqual(git('ls-files', '--stage'), before);
});
