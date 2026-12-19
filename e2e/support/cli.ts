import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const cliDir = resolve(import.meta.dirname, '..', '..', 'cli')
const binary = join(cliDir, 'target', 'debug', 'orchestragent')

/** Builds the binary once per run, unless E2E_SKIP_BUILD=1. */
export function buildCli(): void {
  if (process.env.E2E_SKIP_BUILD !== '1') {
    execFileSync('cargo', ['build', '-q', '-p', 'orchestragent'], { cwd: cliDir, stdio: 'inherit' })
  }
}

/** One computer: its own data folder, the file credential store, no browser opened. */
export class Computer {
  readonly home = mkdtempSync(join(tmpdir(), 'oa-e2e-computer-'))

  private env(extra: Record<string, string> = {}): NodeJS.ProcessEnv {
    return {
      ...process.env,
      ...extra,
      ORCHESTRAGENT_HOME: this.home,
      ORCHESTRAGENT_CREDENTIAL_STORE: 'file',
      ORCHESTRAGENT_NO_BROWSER: '1',
    }
  }

  /** Runs a command to its end. */
  run(args: string[], env?: Record<string, string>): Promise<{ code: number | null; stdout: string; stderr: string }> {
    return new Promise((done) => {
      const child = spawn(binary, args, { env: this.env(env) })
      let stdout = ''
      let stderr = ''
      child.stdout.on('data', (d: Buffer) => (stdout += d.toString()))
      child.stderr.on('data', (d: Buffer) => (stderr += d.toString()))
      child.on('close', (code) => done({ code, stdout, stderr }))
    })
  }

  /** Starts `orchestragent login` and resolves the approval link it prints. */
  startLogin(server: string): { child: ChildProcess; link: Promise<string>; ended: Promise<{ code: number | null; output: string }> } {
    const child = spawn(binary, ['login', '--server', server], { env: this.env() })
    let output = ''
    const link = new Promise<string>((found, failed) => {
      child.stdout.on('data', (d: Buffer) => {
        output += d.toString()
        const match = /(https?:\/\/\S+\/device\?code=\S+)/.exec(output)
        if (match) found(match[1])
      })
      child.on('close', () => failed(new Error(`login ended without a link:\n${output}`)))
    })
    child.stderr.on('data', (d: Buffer) => (output += d.toString()))
    const ended = new Promise<{ code: number | null; output: string }>((done) => child.on('close', (code) => done({ code, output })))
    return { child, link, ended }
  }
}
