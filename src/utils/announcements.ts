/* 站点公告数据源：与主站网页通知共用同一后台（gh-dash），经同源 /api/notifications 读取 */

export type AnnouncementType = 'notice' | 'info' | 'success'

export interface Announcement {
  id: string
  type: AnnouncementType
  title: string
  content: string
  closable: boolean
  updatedAt: number
  /** 只读展示键：内容更新后 id 相同也会重新展示 */
  key: string
}

let pending: Promise<Announcement[]> | null = null

/* 与站点其它远程数据一致：缓存 10 分钟，接口失败静默降级为无公告 */
const CACHE_KEY = 'csh-site-announcements'
const CACHE_TTL = 10 * 60 * 1000

function readCache(): Announcement[] | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const cached = JSON.parse(raw) as { at: number; list: Announcement[] }
    return Date.now() - cached.at < CACHE_TTL && Array.isArray(cached.list) ? cached.list : null
  } catch {
    return null
  }
}

function writeCache(list: Announcement[]): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), list }))
  } catch {
    /* 存储不可用时忽略，下次照常请求 */
  }
}

/* 后端字段不可信：与主站 HomePage 相同的二次归一化（长度裁剪 + id 派生 + 展示键） */
function normalize(raw: unknown): Announcement | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const content = String(r.content ?? '').trim().slice(0, 500)
  if (!content) return null
  const type: AnnouncementType =
    r.type === 'success' ? 'success' : r.type === 'info' ? 'info' : 'notice'
  const id = String(r.id ?? '').slice(0, 32) || `${type}-${content.slice(0, 16)}`
  const updatedAt = Number(r.updatedAt) || 0
  return {
    id,
    type,
    title: String(r.title ?? '').trim().slice(0, 80),
    content,
    closable: r.closable !== false,
    updatedAt,
    key: `${id}:${updatedAt}`,
  }
}

export function loadAnnouncements(): Promise<Announcement[]> {
  if (!pending) {
    const cached = readCache()
    pending = cached
      ? Promise.resolve(cached)
      : fetchAll().then((list) => {
          writeCache(list)
          return list
        })
    pending.catch(() => {
      pending = null
    })
  }
  return pending
}

async function fetchAll(): Promise<Announcement[]> {
  const response = await fetch('/api/notifications', {
    cache: 'no-store',
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(10000),
  })
  if (!response.ok) throw new Error(`公告接口返回异常：${response.status}`)
  const data = (await response.json()) as { ok?: boolean; items?: unknown[] }
  if (data.ok !== true || !Array.isArray(data.items)) throw new Error('公告接口返回格式异常')
  return data.items.map(normalize).filter((x): x is Announcement => !!x)
}
