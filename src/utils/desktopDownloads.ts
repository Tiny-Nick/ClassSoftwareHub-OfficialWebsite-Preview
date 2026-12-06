/* 桌面端安装包：版本查询与加速下载。
   版本经代理接口获取；下载优先取自建节点签名链接，
   签名不可用时直接用 GitHub 原始链接下载。 */

const DESKTOP_REPO = 'c1201y/ClassSoftwareHub-Desktop'
const WIN7_REPO = 'c1201y/ClassSoftwareHub-windows7'
const ANDROID_REPO = 'c1201y/ClassSoftwareHub-Android'
/* 跨平台实验预览包发布在本站部署仓库的 Releases，作为附件分发，不进 git 历史。
   该仓库同时也是 Pages 部署源，故不把大文件放进 public/ 目录。 */
const CROSSPLATFORM_REPO = 'Tiny-Nick/ClassSoftwareHub-OfficialWebsite-Preview'

export type DesktopChannel = 'stable' | 'preview' | 'win7' | 'win7Preview' | 'android' | 'crossplatform'
export type PackageKind = 'exe' | 'apk' | 'zip'

export interface ExtraPackage {
  name: string
  url: string
  size: number
  sha256?: string
}

export interface DesktopBuild {
  tag: string
  name: string
  url: string
  size: number
  publishedAt: string
  releaseUrl: string
  /* GitHub 在资产上给出的 digest 字段，形如 sha256:xxxx；未给出时不展示校验值 */
  sha256?: string
  portable?: ExtraPackage
  /* 更新包（无运行时）：从 dv1.2.3-insider1.5 起与完整安装包同批发布 */
  slim?: ExtraPackage
}

export interface DesktopBuilds {
  stable: DesktopBuild | null
  preview: DesktopBuild | null
  win7: DesktopBuild | null
  win7Preview: DesktopBuild | null
  android: DesktopBuild | null
  crossplatform: DesktopBuild | null
}

interface RawAsset {
  name: string
  size: number
  browser_download_url: string
  digest?: string | null
}

interface RawRelease {
  tag_name: string
  prerelease: boolean
  draft: boolean
  published_at: string
  html_url: string
  assets?: RawAsset[]
}

/* GitHub 接口未登录限流 60 次/小时/IP，四个仓库一次刷新消耗 4 次；
   版本发布频率低，缓存 30 分钟，刷新页面不必重新请求。 */
const CACHE_KEY = 'csh-site-desktop-builds-v4'
const CACHE_TTL = 30 * 60 * 1000
const API_TIMEOUT = 10_000
/* 单个仓库的整体等待上限：三个入口依次重试最坏要 30 秒，
   页面不能一直转圈，超时即按未取到处理，先给出重试与手动入口。 */
const REPO_DEADLINE = 12_000

/* 先走国内可达的代理，再退回 GitHub 原型。 */
function apiBases(repo: string): string[] {
  return [
    `https://service.132614.xyz/api/gh/repos/${repo}/releases?per_page=10`,
    `https://gh-proxy.com/https://api.github.com/repos/${repo}/releases?per_page=10`,
    `https://api.github.com/repos/${repo}/releases?per_page=10`,
  ]
}

async function fetchReleases(repo: string): Promise<RawRelease[] | null> {
  for (const base of apiBases(repo)) {
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), API_TIMEOUT)
    try {
      /* 不带自定义头，保持简单请求，不触发 CORS 预检 */
      const response = await fetch(base, { cache: 'no-store', signal: controller.signal })
      if (!response.ok) continue
      const data: unknown = await response.json()
      if (Array.isArray(data)) return data as RawRelease[]
    } catch {
      /* 这个入口不通，试下一个 */
    } finally {
      window.clearTimeout(timer)
    }
  }
  return null
}

function withDeadline<T>(task: Promise<T>, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(fallback), REPO_DEADLINE)
    task.then(
      (value) => {
        window.clearTimeout(timer)
        resolve(value)
      },
      () => {
        window.clearTimeout(timer)
        resolve(fallback)
      },
    )
  })
}

function pickAsset(release: RawRelease, pattern: RegExp): RawAsset | undefined {
  return (release.assets ?? []).find((asset) => pattern.test(asset.name))
}

/* 只认 GitHub 返回的 sha256 digest；发布未附摘要的资产返回 undefined，页面据此隐藏校验行 */
function digestOf(asset: RawAsset | undefined): string | undefined {
  const digest = asset?.digest ?? ''
  const match = /^sha256:([0-9a-f]{64})$/i.exec(digest.trim())
  return match ? match[1].toLowerCase() : undefined
}

function extraOf(asset: RawAsset | undefined): ExtraPackage | undefined {
  if (!asset?.browser_download_url) return undefined
  return {
    name: asset.name,
    url: asset.browser_download_url,
    size: asset.size,
    sha256: digestOf(asset),
  }
}

/* slim 资产名里带 Setup-slim，不能被主安装包的正则误选 */
function desktopInstaller(assets: RawAsset[]): RawAsset | undefined {
  return (
    assets.find((asset) => /Setup.*\.exe$/i.test(asset.name) && !/slim/i.test(asset.name)) ??
    assets.find((asset) => /\.exe$/i.test(asset.name) && !/slim/i.test(asset.name))
  )
}

function slimPackage(assets: RawAsset[]): RawAsset | undefined {
  return assets.find((asset) => /Setup.*slim.*\.exe$/i.test(asset.name))
}

function buildOf(release: RawRelease, kind: PackageKind): DesktopBuild | null {
  const assets = release.assets ?? []
  const installer =
    kind === 'apk'
      ? pickAsset(release, /\.apk$/i)
      : kind === 'zip'
        ? pickAsset(release, /\.zip$/i)
        : desktopInstaller(assets)
  if (!installer?.browser_download_url || !release.tag_name) return null
  return {
    tag: release.tag_name,
    name: installer.name,
    url: installer.browser_download_url,
    size: installer.size,
    publishedAt: release.published_at,
    releaseUrl: release.html_url,
    sha256: digestOf(installer),
    portable: kind === 'exe' ? extraOf(pickAsset(release, /Portable.*\.zip$/i)) : undefined,
    slim: kind === 'exe' ? extraOf(slimPackage(assets)) : undefined,
  }
}

function pickBuild(releases: RawRelease[], channel: DesktopChannel): DesktopBuild | null {
  const wantPrerelease = channel === 'preview' || channel === 'win7Preview'
  const kind: PackageKind = channel === 'android' ? 'apk' : 'exe'
  for (const release of releases) {
    if (release.draft || release.prerelease !== wantPrerelease) continue
    const build = buildOf(release, kind)
    if (build) return build
  }
  return null
}

/* 实验包按 tag 前缀定位，不按 prerelease 泛取，
   避免部署仓库日后出现其他预发布时误取到无关附件。 */
function pickCrossplatform(releases: RawRelease[]): DesktopBuild | null {
  for (const release of releases) {
    if (release.draft || !/^crossplatform/i.test(release.tag_name)) continue
    const build = buildOf(release, 'zip')
    if (build) return build
  }
  return null
}

function readCache(allowStale = false): DesktopBuilds | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { at?: number; builds?: DesktopBuilds }
    /* 时间戳非法说明缓存结构已变，不能当兜底数据用 */
    if (typeof parsed.at !== 'number') return null
    if (Date.now() - parsed.at > CACHE_TTL && !allowStale) {
      /* 过期缓存在请求失败时仍可作为兜底：版本发布频率低，旧值比空页面有用 */
      return null
    }
    const builds = parsed.builds
    if (
      !builds ||
      (!builds.stable &&
        !builds.preview &&
        !builds.win7 &&
        !builds.win7Preview &&
        !builds.android &&
        !builds.crossplatform)
    )
      return null
    return {
      stable: builds.stable ?? null,
      preview: builds.preview ?? null,
      win7: builds.win7 ?? null,
      win7Preview: builds.win7Preview ?? null,
      android: builds.android ?? null,
      crossplatform: builds.crossplatform ?? null,
    }
  } catch {
    return null
  }
}

function writeCache(builds: DesktopBuilds): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), builds }))
  } catch {
    /* 隐私模式写不进存储，忽略 */
  }
}

export interface DesktopBuildsResult {
  builds: DesktopBuilds
  /* 本次是否一个仓库都没取到；为 true 时页面给出重试与复制入口 */
  failed: boolean
}

/* fresh=true 跳过缓存，用于页面上的“重新获取” */
export async function resolveDesktopBuilds(options?: { fresh?: boolean }): Promise<DesktopBuildsResult> {
  if (!options?.fresh) {
    const cached = readCache()
    if (cached) return { builds: cached, failed: false }
  }
  /* 四个仓库并行取；任一失败不影响其余 */
  const [desktop, win7, android, crossplatform] = await Promise.all([
    withDeadline(fetchReleases(DESKTOP_REPO), null),
    withDeadline(fetchReleases(WIN7_REPO), null),
    withDeadline(fetchReleases(ANDROID_REPO), null),
    withDeadline(fetchReleases(CROSSPLATFORM_REPO), null),
  ])
  const builds: DesktopBuilds = {
    stable: desktop ? pickBuild(desktop, 'stable') : null,
    preview: desktop ? pickBuild(desktop, 'preview') : null,
    win7: win7 ? pickBuild(win7, 'win7') : null,
    win7Preview: win7 ? pickBuild(win7, 'win7Preview') : null,
    android: android ? pickBuild(android, 'android') : null,
    crossplatform: crossplatform ? pickCrossplatform(crossplatform) : null,
  }
  const anyOk = Boolean(desktop || win7 || android || crossplatform)
  /* 只有四个仓库都返回才写缓存：超时或部分失败时写进去，
     会把 null 版本钉住 30 分钟，网络恢复后主按钮仍显示“暂未获取版本信息”。 */
  const allOk = Boolean(desktop && win7 && android && crossplatform)
  if (allOk) writeCache(builds)
  if (!anyOk) {
    const stale = readCache(true)
    if (stale) return { builds: stale, failed: true }
  }
  return { builds, failed: !anyOk }
}

/* ---- 加速下载 ---- */

/* 自建节点启用签名与 Referer 白名单，不能前缀直拼；由后端代签 15 分钟临时链接。 */
const SIGN_ENDPOINT = 'https://api.classsoftwarehub.cn/api/mirror-sign'
const SIGN_TIMEOUT = 8000

async function fetchSelfSignedUrl(target: string): Promise<string | null> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), SIGN_TIMEOUT)
  try {
    const response = await fetch(
      `${SIGN_ENDPOINT}?url=${encodeURIComponent(target)}`,
      { cache: 'no-store', signal: controller.signal },
    )
    if (!response.ok) return null
    const data: unknown = await response.json()
    const url = (data as { url?: unknown })?.url
    return typeof url === 'string' && url ? url : null
  } catch {
    return null
  } finally {
    window.clearTimeout(timer)
  }
}

function triggerDownload(url: string): void {
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
}

export type DownloadResult = 'mirror' | 'direct'

/* 点击下载：优先取自建节点签名链接；签名不可用就直接用 GitHub 原始链接下载。 */
export async function downloadInstaller(target: string): Promise<DownloadResult> {
  const signed = await fetchSelfSignedUrl(target)
  triggerDownload(signed ?? target)
  return signed ? 'mirror' : 'direct'
}
