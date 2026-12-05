import { spawnSync } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const clientRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repositoryRoot = resolve(clientRoot, '..');
const outputDirectory = resolve(repositoryRoot, 'tmp');
const testFiles = [
  'survey-question-input.test.tsx',
  'survey-responses-page.test.tsx',
  'survey-summary-page.test.tsx',
];
const outputFiles = testFiles.map((file) => resolve(outputDirectory, file.replace(/\.tsx$/, '.mjs')));

await mkdir(outputDirectory, { recursive: true });

try {
  await Promise.all(testFiles.map((file, index) => build({
    entryPoints: [resolve(clientRoot, 'tests', file)],
    outfile: outputFiles[index],
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node18',
    packages: 'external',
    jsx: 'automatic',
    define: { 'import.meta.env': '{}' },
  })));

  const result = spawnSync(process.execPath, ['--test', ...outputFiles], {
    cwd: repositoryRoot,
    stdio: 'inherit',
  });

  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  await Promise.all(outputFiles.map((file) => rm(file, { force: true })));
}
