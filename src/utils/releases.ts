/* GitHub Releases 数据源：优先走日本 VPS 的 GitHub 代理，失败再回退直连 GitHub。
   首页摘要与更新日志页共用同一次请求。 */

import { publicUrl } from './assets'
import releaseImages from '../content/release-images.json'

export type ReleaseProduct = 'desktop' | 'win7' | 'site'

export interface GhAsset {
  name: string
  size: number
  browser_download_url: string
}

export interface GhRelease {
  id: number
  tag_name: string
  name: string | null
  body: string
  published_at: string
  prerelease: boolean
  html_url: string
  author: { login: string }
  assets: GhAsset[]
  product: ReleaseProduct
}

const VPS_API = 'https://download.classsoftwarehub.cn:8426/gh/api.github.com'
const DIRECT_API = 'https://api.github.com'

const SOURCES: { path: string; product: ReleaseProduct }[] = [
  { path: '/repos/c1201y/ClassSoftwareHub-Desktop/releases', product: 'desktop' },
  { path: '/repos/c1201y/ClassSoftwareHub-windows7/releases', product: 'win7' },
  { path: '/repos/c1201y/ClassSoftwareHub/releases', product: 'site' },
]

/* 发布图片走 csh-api 的缓存代理：GitHub 的 releases/download 直连在部分网络下会失败。 */
const IMG_PROXY = 'https://api.classsoftwarehub.cn/api/gh-img?u='

export function releaseImage(url: string): string {
  const local = (releaseImages as Record<string, string>)[url]
  if (local) return publicUrl(local)
  try {
    const host = new URL(url).hostname.toLowerCase()
    if (host === 'github.com' || host.endsWith('.githubusercontent.com')) {
      return IMG_PROXY + encodeURIComponent(url)
    }
  } catch {
    /* 相对地址或非法 URL 原样返回 */
  }
  return url
}

let pending: Promise<GhRelease[]> | null = null

/* 匿名 GitHub API 每小时只有 60 次，一次加载要花 3 次；缓存半小时，首页与更新日志共用。 */
const CACHE_KEY = 'csh-site-releases-v2'
const CACHE_TTL = 30 * 60 * 1000

function readCache(allowStale = false): GhRelease[] | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const cached = JSON.parse(raw) as { at: number; list: GhRelease[] }
    if (Array.isArray(cached.list) && cached.list.length === 0) return null
    if (Date.now() - cached.at < CACHE_TTL) return cached.list
    /* 请求失败时用过期缓存兜底：发布频率低，旧记录比空白页有用 */
    return allowStale && Array.isArray(cached.list) ? cached.list : null
  } catch {
    return null
  }
}

function writeCache(list: GhRelease[]): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), list }))
  } catch {
    /* 存不下就算了，下次照常请求 */
  }
}

/* 是否退回过期缓存；更新日志页据此给出“展示的是上次记录”的说明 */
let servedStale = false

export function lastLoadWasStale(): boolean {
  return servedStale
}

function loadFromCacheOrFetch(): Promise<GhRelease[]> {
  const cached = readCache()
  if (cached) return Promise.resolve(cached)
  return fetchAll().then(
    (list) => {
      writeCache(list)
      servedStale = false
      return list
    },
    (error: unknown) => {
      const stale = readCache(true)
      if (stale) {
        servedStale = true
        return stale
      }
      throw error
    },
  )
}

/* fresh=true 跳过进程内与本地缓存，用于页面上的“重新获取” */
export function loadReleases(options?: { fresh?: boolean }): Promise<GhRelease[]> {
  if (options?.fresh) pending = null
  if (!pending) {
    pending = loadFromCacheOrFetch()
    pending.catch(() => {
      pending = null
    })
  }
  return pending
}

async function fetchJson(url: string, timeoutMs: number): Promise<Omit<GhRelease, 'product'>[]> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const r = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/vnd.github+json' },
    })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return (await r.json()) as Omit<GhRelease, 'product'>[]
  } finally {
    clearTimeout(timer)
  }
}

/* 单个仓库：先 VPS（8 秒超时），失败再直连 GitHub。 */
async function fetchSource(path: string): Promise<Omit<GhRelease, 'product'>[]> {
  try {
    return await fetchJson(`${VPS_API}${path}`, 8000)
  } catch {
    return fetchJson(`${DIRECT_API}${path}`, 12000)
  }
}

async function fetchAll(): Promise<GhRelease[]> {
  const lists = await Promise.all(SOURCES.map((source) => fetchSource(source.path)))
  return lists
    .flatMap((list, idx) =>
      list.map((rel) => ({ ...rel, product: SOURCES[idx].product }) as GhRelease),
    )
    .sort((a, b) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime())
}

/* 首页摘要：取正文第一条正文段落，跳过标题、独立图片与小标题，去掉 Markdown 标记后截断 */
export function summaryOf(body: string): string {
  for (const raw of body.split(/\r?\n/)) {
    if (/^\s{0,3}#{1,6}\s/.test(raw)) continue
    const line = raw
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/^[\s>*+-]+/, '')
      .replace(/[*`_]/g, '')
      .trim()
    if (!line || line.startsWith('<')) continue
    if (line.length < 9 && !/[，。：；、！？]/.test(line)) continue
    return line.length > 48 ? `${line.slice(0, 48)}…` : line
  }
  return ''
}
