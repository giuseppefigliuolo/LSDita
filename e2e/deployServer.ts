import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'

const DIST = new URL('../dist/', import.meta.url).pathname
const BASE = '/LSDita/'
const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
}

/**
 * The built app on its own little server, from a private copy of dist/, so a
 * spec can deploy a new version without touching what other specs load. The
 * browser's service worker update check can't be intercepted by Playwright,
 * so the deploy really happens on disk, the way GitHub Pages swaps files.
 */
export interface DeployServer {
  url: string
  /** Version of the build being served first */
  version: string
  /**
   * Publishes the next version (the patch after package.json's): a new hashed
   * copy of every chunk (they import one another, the pages the entry bundle),
   * where the version, and the changelog entry of the current one, read
   * `nextVersion`, the same in changelog.json, a new index.html and a new
   * sw.js precache list.
   */
  deploy(options?: { ignoreSkipWaiting?: boolean }): string
  /** While set, requests for the next version's files fail (bad signal) */
  failNextVersionFiles: boolean
  close(): Promise<void>
}

export async function startDeployServer(): Promise<DeployServer> {
  const root = mkdtempSync(join(tmpdir(), 'lsdita-deploy-'))
  cpSync(DIST, root, { recursive: true })
  const chunks = readdirSync(join(root, 'assets')).filter((f) => f.endsWith('.js'))
  const bundle = chunks.find((f) => /^index-.*\.js$/.test(f))!
  const version = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version
  const [major, minor, patch] = version.split('.').map(Number)
  const nextVersion = `${major}.${minor}.${patch + 1}`
  const next = (name: string) => name.replace(/\.js$/, '-next.js')
  /** Every chunk's name where a file names it ("./TimerPage-x.js", "assets/TimerPage-x.js"), for the next version's */
  const chunkNames = new RegExp(`(?<=[/"'\`])(${chunks.map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?=["'\`])`, 'g')
  const renameChunks = (text: string) => text.replace(chunkNames, (name) => next(name))

  const server: Server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)
    if (!path.startsWith(BASE)) return void res.writeHead(404).end()
    const file = join(root, path.slice(BASE.length) || 'index.html')
    let found = false
    try {
      found = statSync(file).isFile()
    } catch {
      // not there
    }
    if (!found) return void res.writeHead(404).end()
    const nextVersionFile = path.endsWith('-next.js') || /index\.html\?__WB_REVISION__=next/.test(req.url ?? '')
    if (api.failNextVersionFiles && nextVersionFile) return void res.writeHead(503).end()
    // GitHub Pages caches for 10 minutes too
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' })
    res.end(readFileSync(file))
  })
  await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve))
  const { port } = server.address() as { port: number }

  const edit = (name: string, change: (text: string) => string) =>
    writeFileSync(join(root, name), change(readFileSync(join(root, name), 'utf8')))

  const api: DeployServer = {
    url: `http://localhost:${port}${BASE}`,
    version,
    failNextVersionFiles: false,
    deploy({ ignoreSkipWaiting = false } = {}) {
      if (!readFileSync(join(root, 'assets', bundle), 'utf8').includes(`\`${version}\``)) {
        throw new Error('version not found in the bundle')
      }
      for (const chunk of chunks) {
        const code = readFileSync(join(root, 'assets', chunk), 'utf8')
        writeFileSync(join(root, 'assets', next(chunk)), renameChunks(code).replaceAll(`\`${version}\``, `\`${nextVersion}\``))
      }
      edit('changelog.json', (json) => {
        if (!json.includes(`"version":"${version}"`)) throw new Error('version not found in changelog.json')
        return json.replace(`"version":"${version}"`, `"version":"${nextVersion}"`)
      })
      edit('index.html', (html) => html.replace(bundle, next(bundle)))
      edit('sw.js', (sw) => {
        const shape = [`"assets/${bundle}"`, 'url:"index.html",revision:"', '"SKIP_WAITING"===']
        if (!shape.every((part) => sw.includes(part))) {
          throw new Error('sw.js changed shape: update e2e/deployServer.ts')
        }
        const nextSw = renameChunks(sw).replace(/url:"index\.html",revision:"[^"]+"/, 'url:"index.html",revision:"next"')
        // A worker that never answers SKIP_WAITING: the automatic apply can't work
        return ignoreSkipWaiting ? nextSw.replace('"SKIP_WAITING"===', '"NEVER"===') : nextSw
      })
      return nextVersion
    },
    async close() {
      server.closeAllConnections()
      await new Promise((resolve) => server.close(resolve))
      rmSync(root, { recursive: true, force: true })
    },
  }
  return api
}
