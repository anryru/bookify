#!/usr/bin/env node
import { readFile } from 'node:fs/promises';

function parseVersion(value) {
  const normalized = String(value).trim().replace(/^v/i, '').split(/[+-]/)[0];
  const parts = normalized.split('.').map((part) => Number(part));
  if (parts.some((part) => !Number.isInteger(part) || part < 0)) {
    throw new Error(`Invalid version: ${value}`);
  }
  while (parts.length < 3) parts.push(0);
  return parts.slice(0, 3);
}

function isGreaterVersion(left, right) {
  const a = parseVersion(left);
  const b = parseVersion(right);
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
}

function parseLatestVersion(text) {
  const match = text.match(/^version:\s*['"]?([^'"\s]+)['"]?/m);
  return match ? match[1] : null;
}

async function main() {
  const packageJson = JSON.parse(
    await readFile(new URL('../package.json', import.meta.url), 'utf8')
  );
  const currentVersion = packageJson.version;
  const currentTag = process.env.CURRENT_RELEASE_TAG;
  const repository = process.env.GITHUB_REPOSITORY;
  const token = process.env.GH_TOKEN;

  if (!currentTag || !repository) {
    throw new Error('CURRENT_RELEASE_TAG and GITHUB_REPOSITORY are required');
  }

  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'bookify-release-version-check',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const response = await fetch(
    `https://api.github.com/repos/${repository}/releases?per_page=100`,
    { headers }
  );
  if (!response.ok) {
    throw new Error(`GitHub releases request failed with HTTP ${response.status}`);
  }

  const releases = await response.json();
  const previousReleases = releases.filter(
    (release) =>
      !release.draft &&
      !release.prerelease &&
      release.tag_name !== currentTag
  );

  let previous = null;
  for (const release of previousReleases) {
    const asset = release.assets?.find((candidate) =>
      /^latest(?:-linux|-mac)?\.yml$/.test(candidate.name)
    );
    if (!asset) continue;

    const assetResponse = await fetch(asset.url, {
      headers: {
        ...headers,
        Accept: 'application/octet-stream',
      },
    });
    if (!assetResponse.ok) continue;

    const version = parseLatestVersion(await assetResponse.text());
    if (version) {
      previous = { tag: release.tag_name, version, asset: asset.name };
      break;
    }
  }

  if (!previous) {
    console.log('No previous release with update metadata found; version check skipped.');
    return;
  }

  if (!isGreaterVersion(currentVersion, previous.version)) {
    console.error(
      `package.json version ${currentVersion} must be greater than ${previous.version} from release ${previous.tag}.`
    );
    console.error('Run `npm run version:patch` (or bump the version manually) before creating a release.');
    process.exitCode = 1;
    return;
  }

  console.log(
    `Release version OK: package.json ${currentVersion} is newer than ${previous.version} from ${previous.tag}.`
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
