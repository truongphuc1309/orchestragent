/**
 * Started by Playwright as a web server: resets the E2E database and Redis database, builds the jar unless
 * E2E_SKIP_BUILD=1, then runs it on the E2E port. Needs docker-compose's postgres, redis, rustfs and mock-oidc running.
 */
import { execFileSync, spawn } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { BACKEND_PORT, DATABASE, REDIS_DATABASE, backendEnv } from './env.ts'

const backend = resolve(import.meta.dirname, '..', '..', 'backend')
const run = (cmd: string, args: string[], cwd?: string) => execFileSync(cmd, args, { cwd, stdio: 'inherit' })

const psql = (sql: string) =>
  run('docker', ['exec', 'orchestragent-postgres', 'psql', '-q', '-U', backendEnv.DATABASE_USERNAME, '-d', 'postgres', '-c', sql])
psql(`DROP DATABASE IF EXISTS ${DATABASE} WITH (FORCE)`)
psql(`CREATE DATABASE ${DATABASE}`)
run('docker', ['exec', 'orchestragent-redis', 'redis-cli', '-n', String(REDIS_DATABASE), 'FLUSHDB'])

if (process.env.E2E_SKIP_BUILD !== '1') run('./mvnw', ['-B', '-q', '-ntp', '-DskipTests', 'package'], backend)
const jar = readdirSync(join(backend, 'target')).find((f) => f.endsWith('.jar') && !f.endsWith('-plain.jar'))
if (!jar) throw new Error('No jar in backend/target: build the backend or unset E2E_SKIP_BUILD.')

const child = spawn('java', ['-jar', join(backend, 'target', jar), `--server.port=${BACKEND_PORT}`], {
  env: { ...process.env, ...backendEnv },
  stdio: 'inherit',
})
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => child.kill(signal))
child.on('exit', (code) => process.exit(code ?? 1))
