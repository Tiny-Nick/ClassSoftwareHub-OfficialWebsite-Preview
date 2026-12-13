import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'public', 'releases')
const mapFile = join(root, 'src', 'content', 'release-images.json')

const REPOS = [
  'c1201y/ClassSoftwareHub-Desktop',
  'c1201y/ClassSoftwareHub-windows7',
  'c1201y/ClassSoftwareHub',
]
const ALLOWED = /(^|\.)github\.com$|(^|\.)githubusercontent\.com$/i
const IMAGE_EXT = /\.(png|jpe?g|webp|gif|avif)$/i

const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'csh-site-image-sync' }
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`

function imageUrls(body) {
  const out = []
  const text = String(body || '')
  const push = (raw) => {
    const url = raw.replace(/&amp;/g, '&').trim()
    try {
      const host = new URL(url).hostname
      if (ALLOWED.test(host) && !out.includes(url)) out.push(url)
    } catch {}
  }
  for (const m of text.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)) push(m[1])
  /* 发布正文里也有直接写 <img src="..."> 的附件，和 Markdown 图片一并镜像 */
  for (const m of text.matchAll(/<img\b[^>]*\bsrc=["']([^"']+)["']/gi)) push(m[1])
  return out
}

function extOf(url, type) {
  const m = new URL(url).pathname.match(IMAGE_EXT)
  if (m) return m[1].toLowerCase().replace('jpg', 'jpeg')
  if (/jpeg/.test(type)) return 'jpeg'
  if (/webp/.test(type)) return 'webp'
  if (/gif/.test(type)) return 'gif'
  return 'png'
}

async function main() {
  mkdirSync(outDir, { recursive: true })
  const mapping = existsSync(mapFile) ? JSON.parse(readFileSync(mapFile, 'utf8')) : {}
  let added = 0

  for (const repo of REPOS) {
    const r = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=10`, { headers })
    if (!r.ok) {
      console.warn(`skip ${repo}: HTTP ${r.status}`)
      continue
    }
    const releases = await r.json()
    for (const rel of releases) {
      for (const url of imageUrls(rel.body)) {
        if (mapping[url]) continue
        try {
          const res = await fetch(url, { headers: { 'User-Agent': headers['User-Agent'] } })
          const type = String(res.headers.get('content-type') || '')
          if (!res.ok) continue
          const buf = Buffer.from(await res.arrayBuffer())
          if (!buf.length || buf.length > 20 * 1024 * 1024) continue
          const ext = extOf(url, type)
          const name = `${rel.tag_name.replace(/[^\w.-]+/g, '_')}-${createHash('sha1').update(url).digest('hex').slice(0, 10)}.${ext}`
          writeFileSync(join(outDir, name), buf)
          mapping[url] = `/releases/${name}`
          added++
        } catch (e) {
          console.warn(`image failed: ${url} ${e.message}`)
        }
      }
    }
  }

  const sorted = Object.fromEntries(Object.keys(mapping).sort().map((k) => [k, mapping[k]]))
  writeFileSync(mapFile, `${JSON.stringify(sorted, null, 2)}\n`)
  console.log(`images added: ${added}, total: ${Object.keys(sorted).length}`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
