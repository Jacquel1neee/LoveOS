import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

// Remove these blockers only after the referenced release gates have been completed.
const blockers = [
  'Production authentication is deliberately disabled and hosted authorization is unverified.',
  'Privacy notices, cleanup, moderation and private-beta release gates are incomplete.',
]

for (const path of ['dist/index.html', 'dist/sw.js', 'dist/_headers']) {
  if (!existsSync(path)) blockers.push(`Missing ${path}; run npm run build first.`)
}
for (const key of Object.keys(process.env)) {
  if (key.startsWith('VITE_') && /secret|service.?role|private.?key/i.test(key)) {
    blockers.push(`Remove sensitive frontend environment variable ${key}.`)
  }
}

if (blockers.length) {
  console.error('Deployment blocked:\n- ' + blockers.join('\n- '))
  process.exitCode = 1
} else if (!process.argv.includes('--confirm-authorized')) {
  console.error('Deployment requires explicit authorization and --confirm-authorized.')
  process.exitCode = 1
} else {
  const project = process.env.CLOUDFLARE_PAGES_PROJECT
  const branch = process.env.CLOUDFLARE_PAGES_PRODUCTION_BRANCH
  if (!project || !/^[a-z0-9][a-z0-9-]*$/.test(project) || !branch || !/^[a-zA-Z0-9._/-]+$/.test(branch)) {
    console.error('Set valid CLOUDFLARE_PAGES_PROJECT and CLOUDFLARE_PAGES_PRODUCTION_BRANCH values.')
    process.exitCode = 1
  } else {
    const result = spawnSync('npx', [
      '--no-install', 'wrangler', 'pages', 'deploy', 'dist',
      '--project-name', project, '--branch', branch,
    ], { stdio: 'inherit' })
    if (result.error) console.error(`Unable to start Wrangler: ${result.error.message}`)
    process.exitCode = result.status ?? 1
  }
}
