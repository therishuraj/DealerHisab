// Serves the built app (out/) on a free local port, for the smoke test and store screenshots.
import { createServer } from "node:http"
import { readFile, stat } from "node:fs/promises"
import { extname, join } from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = fileURLToPath(new URL("../out/", import.meta.url))
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".txt": "text/plain" }

export async function serveOut() {
  const server = createServer(async (req, res) => {
    let p = join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname))
    try { if ((await stat(p)).isDirectory()) p = join(p, "index.html") } catch { p = join(ROOT, "404.html") }
    try {
      const body = await readFile(p)
      res.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" })
      res.end(body)
    } catch { res.writeHead(404); res.end() }
  })
  await new Promise(r => server.listen(0, r))
  return { server, base: `http://localhost:${server.address().port}` }
}
