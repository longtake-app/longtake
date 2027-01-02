/**
 * Gives the page of the phone from `website/output/remote`, with the same rules as the website, to
 * this PC alone.
 */
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'

const PORT = 18222
const KINDS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }
export const REMOTE = `http://127.0.0.1:${PORT}/remote/`

export function serveRemote(folder, headers) {
  const text = readFileSync(headers, 'utf8').replaceAll('\r', '')
  const rules = /\/remote\/\*\n\s+Content-Security-Policy: (.+)/.exec(text)[1]
  return createServer(({ url }, answer) => {
    const { pathname } = new URL(url, REMOTE)
    const file = join(folder, pathname.replace(/^\/remote/, '').replace(/\/$/, '/index.html'))
    if (!existsSync(file)) return answer.writeHead(404).end()
    answer.setHeader('Content-Security-Policy', rules)
    answer.setHeader('Content-Type', KINDS[extname(file)] ?? 'application/octet-stream')
    answer.end(readFileSync(file))
  }).listen(PORT, '127.0.0.1')
}
