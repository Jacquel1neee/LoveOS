import { execFileSync, spawn } from 'node:child_process'

const cli = './node_modules/.bin/supabase'
try {
  execFileSync(
    cli,
    [
      'start',
      '-x',
      'studio,storage-api,imgproxy,realtime,edge-runtime,logflare,vector,supavisor',
    ],
    {
      stdio: ['ignore', 'pipe', 'inherit'],
    },
  )
  const status = execFileSync(cli, ['status', '-o', 'env'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  const value = (name) => {
    const match = status.match(new RegExp(`^${name}="([^"]+)"`, 'm'))
    if (!match) throw new Error(`Local Supabase status is missing ${name}`)
    return match[1]
  }
  const url = value('API_URL')
  if (url !== 'http://127.0.0.1:54321') {
    throw new Error('This command only supports the local Supabase stack')
  }
  const vite = spawn(
    './node_modules/.bin/vite',
    ['--host', '127.0.0.1', '--port', '5173', '--strictPort'],
    {
      stdio: 'inherit',
      env: {
        ...process.env,
        VITE_SUPABASE_URL: url,
        VITE_SUPABASE_ANON_KEY: value('ANON_KEY'),
      },
    },
  )
  vite.on('error', (error) => {
    console.error('Unable to start Vite:', error.message)
    process.exitCode = 1
  })
  vite.on('exit', (code) => {
    process.exitCode = code ?? 1
  })
} catch (error) {
  console.error(
    'Unable to start the local development environment:',
    error instanceof Error ? error.message : error,
  )
  process.exitCode = 1
}
