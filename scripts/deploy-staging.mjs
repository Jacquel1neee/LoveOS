import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const project = 'loveos'
const previewBranch = 'beta-staging'

function run(command, args, env = process.env) {
  const result = spawnSync(command, args, { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'inherit'] })
  if (result.status !== 0) throw new Error(`${command} ${args[0]} failed`)
  return result.stdout
}

const listed = JSON.parse(run('npx', ['--no-install', 'wrangler', 'pages', 'project', 'list', '--json']))
const existing = listed.find((entry) => entry['Project Name'] === project)
if (!existing || !existing['Project Domains']?.includes('loveos-2fs.pages.dev')) {
  throw new Error('The existing LoveOS Pages project and assigned domain were not found')
}

const buildEnv = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith('VITE_')),
)
buildEnv.VITE_HOSTED_AUTH_ENABLED = 'false'
buildEnv.VITE_TRUSTED_CLOUD_AI_ENABLED = 'false'
run('npm', ['run', 'build'], buildEnv)

for (const path of ['dist/index.html', 'dist/sw.js', 'dist/manifest.webmanifest', 'dist/_headers']) {
  if (!existsSync(path)) throw new Error(`Staging build is missing ${path}`)
}
const bundlePaths = readdirSync('dist/assets')
  .filter((path) => path.endsWith('.js') || path.endsWith('.css'))
  .map((path) => `dist/assets/${path}`)
const assets = [
  'dist/index.html', 'dist/sw.js', ...bundlePaths,
].map((path) => readFileSync(path, 'utf8')).join('\n')
if (/vivptzseadoiyunitdlh\.supabase\.co|https:\/\/[a-z0-9.-]+\.workers\.dev\/ai|sb_secret_[A-Za-z0-9_-]{24,}|eyJ[A-Za-z0-9_-]{40,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/i.test(assets)) {
  throw new Error('Staging output unexpectedly contains hosted service configuration')
}

const deploymentOutput = run('npx', [
  '--no-install', 'wrangler', 'pages', 'deploy', 'dist',
  '--project-name', project, '--branch', previewBranch,
])
console.log(deploymentOutput.trim())
console.log('Restricted staging deploy completed. Auth and AI are disabled; this is not a functional Beta.')
