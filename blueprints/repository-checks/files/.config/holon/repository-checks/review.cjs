'use strict';

// Observe an existing consumer. Never load its plugins, execute hooks or write files.
const contract = require('./contract.json');
const { readFileSync, lstatSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { isDeepStrictEqual } = require('node:util');

function check(value) {
  if (!value) throw new Error('invalid review input');
}

function compare(policy, local, release) {
  check(policy.version === contract.history.version && policy.status === 'proposed' &&
    policy.approval === null && policy.enforcement === 'observe');
  const known = new Map(policy.types.map(row => [row.type, row]));
  check(Array.isArray(local.types) && local.types.length > 0);
  const seen = new Set();
  const report = { mode: 'observe', shared: 0, localOnly: 0, upstreamOnly: 0,
    emojiDifferences: 0, releaseHintDifferences: 0 };
  const sections = local.types.map(({ type, emoji, semver, section, hidden }) => {
    check([type, emoji, semver, section].every(v => typeof v === 'string' && v.trim()) &&
      typeof hidden === 'boolean' && !seen.has(type));
    seen.add(type);
    const origin = known.get(type);
    if (!origin) report.localOnly++;
    else {
      report.shared++;
      if (origin.emoji !== emoji) report.emojiDifferences++;
      if (origin.release_hint !== semver) report.releaseHintDifferences++;
    }
    return { type, section, hidden };
  });
  report.upstreamOnly = known.size - report.shared;
  check(typeof local.releaseTitle === 'string' && local.releaseTitle.trim());
  report.titleMatches = release['pull-request-title-pattern'] === local.releaseTitle;
  report.sectionsMatch = isDeepStrictEqual(release['changelog-sections'], sections);
  return report;
}

function git(args, input) {
  return execFileSync('git', ['--no-optional-locks', '-c', 'core.fsmonitor=false', ...args],
    { input, stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
}

function inventory() {
  check(git(['rev-parse', '--show-prefix']).toString().trim() === '');
  const count = mode => git(['ls-files', mode, '--ignored', '--exclude-standard', '-z'])
    .reduce((sum, byte) => sum + Number(byte === 0), 0);
  const { protected_examples: hidden, visible_examples: visible } = contract.ignores;
  const paths = [...hidden, ...visible];
  let matches;
  try {
    matches = git(['check-ignore', '--no-index', '--verbose', '--non-matching', '--stdin', '-z'], paths.join('\0') + '\0');
  } catch (error) {
    // No matches is a valid result. Other Git errors are not an empty inventory.
    if (error.status !== 1) throw error;
    matches = error.stdout;
  }
  const fields = matches.toString().split('\0');
  check(fields.pop() === '' && fields.length === paths.length * 4);
  const ignored = new Set();
  paths.forEach((path, index) => {
    const pattern = fields[index * 4 + 2];
    check(fields[index * 4 + 3] === path);
    if (pattern && !pattern.startsWith('!')) ignored.add(path);
  });
  return { mode: 'observe', ignoredUntracked: count('--others'), trackedMatching: count('--cached'),
    unexpectedlyVisible: hidden.filter(p => !ignored.has(p)),
    unexpectedlyHidden: visible.filter(p => ignored.has(p)) };
}

function read(path, sha) {
  const stat = lstatSync(path);
  check(stat.isFile() && stat.size <= 1024 * 1024);
  const bytes = readFileSync(path);
  if (sha) check(createHash('sha256').update(bytes).digest('hex') === sha);
  return JSON.parse(bytes.toString('utf8'));
}

if (require.main === module) {
  try {
    const [command, ...paths] = process.argv.slice(2);
    let report;
    if (command === 'history' && paths.length === 3) {
      report = compare(read(paths[0], contract.history.sha256), read(paths[1]), read(paths[2]));
    } else {
      check(command === 'ignores' && paths.length === 0);
      report = inventory();
    }
    console.log(JSON.stringify(report));
  } catch {
    console.error('Cannot complete review. Check arguments, policy digest and checkout root.');
    process.exitCode = 2;
  }
}

module.exports = { compare, inventory };
