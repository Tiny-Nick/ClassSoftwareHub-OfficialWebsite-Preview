import { orderedEndpoints } from './submitEndpoints'

/** 一条加速通道 */
export interface MirrorChannel {
  /** 稳定标识（用于记住用户上次的选择，一经发布不可变更） */
  id: string
  /** 列表中显示的名称（即域名） */
  name: string
  /** 前缀，其后直接拼接原始链接（须以 / 结尾） */
  prefix: string
  /** 本站自建节点（非第三方公益镜像），文案会区别处理 */
  self?: boolean
}

export const MIRROR_CHANNELS: MirrorChannel[] = [
  { id: 'self', name: '本站自建节点', prefix: 'https://download.classsoftwarehub.cn/', self: true },
  { id: 'ghfast', name: 'ghfast.top', prefix: 'https://ghfast.top/' },
  { id: 'ghproxy', name: 'gh-proxy.com', prefix: 'https://gh-proxy.com/' },
  { id: 'ghproxy-net', name: 'ghproxy.net', prefix: 'https://ghproxy.net/' },
  { id: 'ddlc', name: 'gh.ddlc.top', prefix: 'https://gh.ddlc.top/' },
]

/** 存储用户上次选择的通道；未存储或值已失效时回退默认通道 */
const CHANNEL_KEY = 'csh-gh-mirror-channel'

/** 页面本身是不是跑在 HTTPS 上（没有 location 的环境按不安全处理） */
const PAGE_IS_SECURE = typeof location !== 'undefined' && location.protocol === 'https:'

function isChannelUsable(channel: MirrorChannel): boolean {
  return !(PAGE_IS_SECURE && channel.prefix.startsWith('http:'))
}

/** 当前页面下可用的通道 */
function usableChannels(): MirrorChannel[] {
  return MIRROR_CHANNELS.filter(isChannelUsable)
}

/** 可用通道中用户上次选择的一条；未选择过或所选通道不可用时，返回清单第一条 */
export function preferredChannelId(): string {
  const usable = usableChannels()
  try {
    const saved = localStorage.getItem(CHANNEL_KEY)
    if (saved && usable.some((channel) => channel.id === saved)) return saved
  } catch {
    /* 无痕模式等读不到 localStorage，忽略即可 */
  }
  return (usable[0] || MIRROR_CHANNELS[0]).id
}

export function rememberChannel(id: string): void {
  try {
    localStorage.setItem(CHANNEL_KEY, id)
  } catch {
    /* 忽略 */
  }
}

export function orderedChannels(preferred = preferredChannelId()): MirrorChannel[] {
  const usable = usableChannels()
  if (!usable.length) return MIRROR_CHANNELS
  const first = usable.find((channel) => channel.id === preferred)
  if (!first) return usable
  return [first, ...usable.filter((channel) => channel !== first)]
}

/** 签名链接获取的单入口超时（毫秒）：与投稿服务共用入口，连不上时立即换下一个入口 */
const SIGN_TIMEOUT_MS = 8000

export async function fetchSelfSignedUrl(target: string): Promise<string | null> {
  for (const base of orderedEndpoints()) {
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), SIGN_TIMEOUT_MS)
    try {
      const response = await fetch(
        `${base}/api/mirror-sign?url=${encodeURIComponent(target)}`,
        { cache: 'no-store', signal: controller.signal },
      )
      if (!response.ok) continue
      const data: unknown = await response.json()
      const url = (data as { url?: unknown })?.url
      if (typeof url === 'string' && url) return url
    } catch {
      /* 这个入口不通，试下一个 */
    } finally {
      window.clearTimeout(timer)
    }
  }
  return null
}

/** 通过隐藏链接触发浏览器下载，统一下载行为 */
export function triggerDownload(url: string): void {
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.rel = 'noopener'
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
}
