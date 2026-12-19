import { randomBytes } from 'node:crypto'

/** E2E runs on its own ports, database and Redis database, never the developer's (frontend-structure.md, E2E). */
export const BACKEND_PORT = 18080
export const WEB_PORT = 15173
export const WEB_URL = `http://localhost:${WEB_PORT}`
export const BACKEND_URL = `http://localhost:${BACKEND_PORT}`
export const DATABASE = 'orchestragent_e2e'
export const REDIS_DATABASE = 15
/** Mailpit of docker-compose: SMTP on 1025, HTTP API on 8025. */
export const MAILPIT_URL = 'http://localhost:8025'
/** The fake Google of docker-compose (`mock-oidc`). */
export const OIDC_ISSUER = 'http://localhost:8090/google'

const password = process.env.DATABASE_PASSWORD
if (!password) {
  throw new Error('Set DATABASE_PASSWORD (the password of the docker-compose Postgres) before running E2E.')
}

const storageAccessKey = process.env.STORAGE_ACCESS_KEY
const storageSecretKey = process.env.STORAGE_SECRET_KEY
if (!storageAccessKey || !storageSecretKey) {
  throw new Error('Set STORAGE_ACCESS_KEY and STORAGE_SECRET_KEY (the keys of the docker-compose RustFS) before running E2E.')
}

/** Environment of the backend under test: a fresh signing key per run, nothing read from .env. */
export const backendEnv: Record<string, string> = {
  DATABASE_URL: `jdbc:postgresql://localhost:5432/${DATABASE}`,
  DATABASE_USERNAME: process.env.DATABASE_USERNAME || 'orchestragent',
  DATABASE_PASSWORD: password,
  STORAGE_ENDPOINT: process.env.STORAGE_ENDPOINT || 'http://localhost:9000',
  STORAGE_BUCKET: 'orchestragent-e2e',
  STORAGE_ACCESS_KEY: storageAccessKey,
  STORAGE_SECRET_KEY: storageSecretKey,
  REDIS_URL: `redis://localhost:6379/${REDIS_DATABASE}`,
  GOOGLE_CLIENT_ID: 'e2e-client',
  GOOGLE_CLIENT_SECRET: 'e2e-secret',
  AUTH_OIDC_ISSUER_URI: OIDC_ISSUER,
  AUTH_ALLOWED_DOMAINS: '',
  APP_BASE_URL: WEB_URL,
  SMTP_HOST: 'localhost',
  SMTP_PORT: '1025',
  SMTP_USERNAME: '',
  SMTP_PASSWORD: '',
  SMTP_STARTTLS: 'false',
  MAIL_FROM: 'Orchestragent E2E <no-reply@e2e.example>',
  JWT_SECRET: randomBytes(48).toString('base64'),
}
