<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { detectPlatform, type DevicePlatform } from '../composables/useDeviceDetect'
import { copy, dateLocale, locale } from '../content/copy'
import { publicUrl } from '../utils/assets'
import {
  resolveDesktopBuilds,
  type DesktopBuild,
  type DesktopBuilds,
  type DesktopChannel,
} from '../utils/desktopDownloads'
import {
  MIRROR_CHANNELS,
  fetchSelfSignedUrl,
  orderedChannels,
  preferredChannelId,
  rememberChannel,
} from '../utils/githubMirror'

const DESKTOP_RELEASES = 'https://github.com/c1201y/ClassSoftwareHub-Desktop/releases'
const WIN7_RELEASES = 'https://github.com/c1201y/ClassSoftwareHub-windows7/releases'
const ANDROID_RELEASES = 'https://github.com/c1201y/ClassSoftwareHub-Android/releases'
const XP_REPO_URL = 'https://github.com/HelloCHLdev/ClassSoftwareHubCrossPlatformEdition'
const XP_RELEASES = 'https://github.com/Tiny-Nick/ClassSoftwareHub-OfficialWebsite-Preview/releases'
const REPO_URL = 'https://github.com/c1201y/ClassSoftwareHub'
/* 主站下载中心（多通道）：入口统一指过去，避免两站维护两套发版清单 */
const HUB_URL = 'https://classsoftwarehub.cn/#/desktop'
const OFFICIAL_CHANNEL_ID = 'github'

const channelId = ref(preferredChannelId())
const channels = computed(() => [
  ...orderedChannels(channelId.value),
  { id: OFFICIAL_CHANNEL_ID, name: 'GitHub 官方', prefix: '', self: false },
])
function chooseChannel(id: string): void {
  channelId.value = id
  if (id !== OFFICIAL_CHANNEL_ID) rememberChannel(id)
}

function triggerDownload(href: string): void {
  const a = document.createElement('a')
  a.href = href
  a.rel = 'noopener'
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
}

/* 与主站 DesktopPage 相同的线路选择：自建节点先换签名，失败回退前缀式地址 */
async function resolveTarget(url: string): Promise<'self' | 'mirror' | 'github'> {
  const id = channelId.value
  if (id === OFFICIAL_CHANNEL_ID) {
    triggerDownload(url)
    return 'github'
  }
  const channel = MIRROR_CHANNELS.find((item) => item.id === id) || MIRROR_CHANNELS[0]
  if (channel.self) {
    const signed = await fetchSelfSignedUrl(url)
    triggerDownload(signed ?? channel.prefix + url)
    return 'self'
  }
  triggerDownload(channel.prefix + url)
  return 'mirror'
}

const modules = computed(() => [
  {
    title: locale.value === 'en' ? 'File download accelerator' : '文件下载加速',
    desc:
      locale.value === 'en'
        ? 'Signed one-time links, generated automatically per download.'
        : '自动向本站换取一次性签名直链，失败回退前缀地址。',
    url: 'https://download.classsoftwarehub.cn/',
  },
  {
    title: locale.value === 'en' ? 'GitHub site accelerator' : 'GitHub 全站加速',
    desc:
      locale.value === 'en'
        ? 'Full-site proxy: pages, repos, API, Git and release assets.'
        : '全站代理：页面、仓库、API、Git 与 Release 资源。',
    url: 'https://download.classsoftwarehub.cn:8426/',
  },
  {
    title: locale.value === 'en' ? 'Repository reader (read-only)' : '仓库只读浏览',
    desc:
      locale.value === 'en'
        ? 'Read-only repository area, embeddable inside the GitHub page.'
        : '只读仓库区，可在 GitHub 页面内嵌打开。',
    url: 'https://gh.classsoftwarehub.cn/',
  },
  {
    title: locale.value === 'en' ? 'Documentation site' : '文档站',
    desc:
      locale.value === 'en' ? 'Install guides and FAQ, on the same acceleration stack.' : '安装说明与常见问题，同样走自建加速。',
    url: 'https://docs.classsoftwarehub.cn/',
  },
])

const builds = ref<DesktopBuilds>({
  stable: null,
  preview: null,
  win7: null,
  win7Preview: null,
  android: null,
  crossplatform: null,
})
const loading = ref(true)
const loadFailed = ref(false)
const busy = ref<Record<string, boolean>>({})
/* 提示只存状态码，切语言时按当前 copy 重新取文案 */
const hint = ref<Record<string, 'started' | 'fallback' | ''>>({})
const hintTimers: Record<string, number> = {}
/* 设备识别只影响排序与标注；未识别时三张平台卡照常并列。
   detectPlatform 为同步函数，放在 setup 里直接取值，避免首帧先渲染三卡再折叠。 */
const device = ref<DevicePlatform>(detectPlatform())
const othersOpen = ref(false)
const othersShow = ref<HTMLButtonElement | null>(null)
const copyState = ref<Record<string, 'ok' | 'fail'>>({})
const copyTimers: Record<string, number> = {}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString(dateLocale(), { year: 'numeric', month: 'long', day: 'numeric' })
}

function fmtSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + ' MB'
  return Math.max(1, Math.round(bytes / 1024)) + ' KB'
}

function metaOf(build: DesktopBuild): string {
  const date = fmtDate(build.publishedAt)
  const label =
    locale.value === 'en'
      ? `${copy.download.published} ${date}`
      : `${date} ${copy.download.published}`
  return `${label} · ${fmtSize(build.size)}`
}

function setHint(key: string, code: 'started' | 'fallback' | ''): void {
  hint.value = { ...hint.value, [key]: code }
  window.clearTimeout(hintTimers[key])
  if (code) hintTimers[key] = window.setTimeout(() => setHint(key, ''), 6000)
}

/* 剪贴板：优先异步接口，非安全上下文（含 file:// 打开）退回选中复制 */
async function writeClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    /* 落到下面的兜底 */
  }
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  } catch {
    return false
  }
}

function flashCopy(key: string, state: 'ok' | 'fail'): void {
  copyState.value = { ...copyState.value, [key]: state }
  window.clearTimeout(copyTimers[key])
  copyTimers[key] = window.setTimeout(() => {
    const next = { ...copyState.value }
    delete next[key]
    copyState.value = next
  }, 4000)
}

async function copyText(text: string, key: string): Promise<void> {
  flashCopy(key, (await writeClipboard(text)) ? 'ok' : 'fail')
}

/* 失败提示按用途区分：校验值可手动选中，链接不行 */
function copyLabel(key: string, idle: string, fail = copy.downloadPage.shaCopyFailed): string {
  const state = copyState.value[key]
  if (state === 'ok') return copy.downloadPage.shaCopied
  if (state === 'fail') return fail
  return idle
}

/* 校验值较长，页面只展示前 12 位，完整值经 title 与复制按钮取用 */
function shortSha(sha: string): string {
  return `${sha.slice(0, 12)}…`
}

async function startDownload(key: string, target: { url: string }): Promise<void> {
  if (busy.value[key]) return
  busy.value = { ...busy.value, [key]: true }
  setHint(key, '')
  try {
    const via = await resolveTarget(target.url)
    setHint(key, via === 'github' ? 'fallback' : 'started')
  } finally {
    busy.value = { ...busy.value, [key]: false }
  }
}

function downloadBuild(key: DesktopChannel, build: DesktopBuild | null): void {
  if (!build) return
  void startDownload(key, build)
}

function downloadPortable(key: string, build: DesktopBuild | null): void {
  if (!build?.portable) return
  void startDownload(key, build.portable)
}

/* 更新包（无运行时）与完整安装包同属一个版本，使用独立状态键，
   避免一次下载把两个按钮同时置为忙态。 */
function slimKey(channel: DesktopChannel): string {
  return `${channel}Slim`
}

function downloadSlim(channel: DesktopChannel, build: DesktopBuild | null): void {
  if (!build?.slim) return
  void startDownload(slimKey(channel), build.slim)
}

/* 下载项统一描述，模板按同一结构渲染，避免各版本块排版分叉 */
interface VersionItem {
  key: DesktopChannel
  name: string
  build: DesktopBuild | null
  /* 完整安装包在更新包下方单独成行；Android 显示为 APK */
  fullName: string
  fullNote?: string
  fullAction: string
  action: string
  fallback: string
  emptyNote: string
  flag?: string
  portableKey?: string
  /* 更新包（无运行时）只为桌面端预留：Win10+ 与 Win7；Android 不显示 */
  slimEligible?: boolean
  hintKeys: string[]
}

interface PlatformCard {
  id: string
  icon: string
  title: string
  requirement: string
  desc: string
  foot: string
  noteTitle?: string
  noteText?: string
  items: VersionItem[]
}

const platforms = computed<PlatformCard[]>(() => {
  const d = copy.download
  const b = builds.value
  return [
    {
      id: 'win10',
      icon: '/brand/platform-windows.svg',
      title: d.win10Title,
      requirement: d.win10Requirement,
      desc: d.win10Desc,
      foot: d.win10Foot,
      items: [
        {
          key: 'stable',
          name: d.stableName,
          fullName: d.fullName,
          fullNote: d.fullNote,
          fullAction: d.fullAction,
          slimEligible: true,
          build: b.stable,
          action: d.stableAction,
          fallback: DESKTOP_RELEASES,
          emptyNote: d.stableNote,
          portableKey: 'stablePortable',
          hintKeys: ['stable', 'stablePortable'],
        },
        {
          key: 'preview',
          name: d.previewName,
          fullName: d.fullName,
          fullNote: d.fullNote,
          fullAction: d.fullAction,
          slimEligible: true,
          build: b.preview,
          action: d.previewAction,
          fallback: DESKTOP_RELEASES,
          emptyNote: d.previewNote,
          flag: d.previewNote,
          portableKey: 'previewPortable',
          hintKeys: ['preview', 'previewPortable'],
        },
      ],
    },
    {
      id: 'win7',
      icon: '/brand/platform-win7.png',
      title: d.win7Title,
      requirement: d.win7Requirement,
      desc: d.win7Desc,
      foot: d.win7Foot,
      items: [
        {
          key: 'win7',
          name: d.win7Name,
          fullName: d.fullName,
          fullNote: d.fullNote,
          fullAction: d.fullAction,
          slimEligible: true,
          build: b.win7,
          action: d.win7Action,
          fallback: WIN7_RELEASES,
          emptyNote: d.win7Note,
          portableKey: 'win7Portable',
          hintKeys: ['win7', 'win7Portable'],
        },
        {
          key: 'win7Preview',
          name: d.win7PreviewName,
          fullName: d.fullName,
          fullNote: d.fullNote,
          fullAction: d.fullAction,
          slimEligible: true,
          build: b.win7Preview,
          action: d.win7PreviewAction,
          fallback: WIN7_RELEASES,
          emptyNote: d.previewNote,
          flag: d.previewNote,
          portableKey: 'win7PreviewPortable',
          hintKeys: ['win7Preview', 'win7PreviewPortable'],
        },
      ],
    },
    {
      id: 'android',
      icon: '/brand/platform-android.png',
      title: d.androidTitle,
      requirement: d.androidRequirement,
      desc: d.androidDesc,
      foot: d.androidFoot,
      noteTitle: d.androidNoteTitle,
      noteText: d.androidNoteText,
      items: [
        {
          key: 'android',
          name: d.androidPkgName,
          fullName: d.androidPackageLabel,
          fullAction: d.androidAction,
          build: b.android,
          action: d.androidAction,
          fallback: ANDROID_RELEASES,
          emptyNote: d.androidNote,
          hintKeys: ['android'],
        },
      ],
    },
  ]
})

/* 当前设备对应的推荐卡：Windows 归到 Win10 及以上，Android 归到安卓卡 */
const recommendedId = computed(() => {
  if (device.value === 'win-x64' || device.value === 'win-arm64') return 'win10'
  if (device.value === 'android') return 'android'
  return ''
})

const deviceLabel = computed(() => {
  if (device.value === 'win-x64') return copy.downloadPage.deviceWindowsX64
  if (device.value === 'win-arm64') return copy.downloadPage.deviceWindowsArm
  if (device.value === 'android') return copy.downloadPage.deviceAndroid
  return copy.downloadPage.deviceUnknown
})

/* “已识别 / 未能识别”是两种状态，不能拼在同一句里 */
const deviceKey = computed(() =>
  device.value === 'unknown' ? copy.downloadPage.detectFailed : copy.downloadPage.detected,
)

/* 有过期缓存兜底时版本块仍有内容，失败提示不能写成“取不到版本信息” */
const hasBuilds = computed(() => Object.values(builds.value).some((build) => build !== null))

/* 失败时复制哪一页的发布地址：跟随推荐卡，未识别时给桌面版 */
const releasePage = computed(() =>
  recommendedId.value === 'android' ? ANDROID_RELEASES : DESKTOP_RELEASES,
)

const orderedPlatforms = computed(() => {
  const list = platforms.value
  if (!recommendedId.value) return list
  return [...list].sort((a, b) => Number(b.id === recommendedId.value) - Number(a.id === recommendedId.value))
})

/* 识别成功时默认只留推荐卡，其余折叠；识别失败则不折叠，避免误判挡住安装包 */
const visiblePlatforms = computed(() => {
  if (!recommendedId.value || othersOpen.value) return orderedPlatforms.value
  return orderedPlatforms.value.filter((card) => card.id === recommendedId.value)
})

/* 收起状态下摘要条展示的其余平台；展开后不再使用 */
const hiddenPlatforms = computed(() =>
  platforms.value.filter((card) => card.id !== recommendedId.value),
)

/* 展开后把焦点交给首个新卡片，键盘用户不会落回 body；页头吸顶，留出偏移 */
async function openOthers(cardId?: string): Promise<void> {
  const focusId = cardId ?? hiddenPlatforms.value[0]?.id
  othersOpen.value = true
  await nextTick()
  if (!focusId) return
  const target = document.getElementById(`platform-${focusId}`)
  target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  target?.focus({ preventScroll: true })
}

/* 收起后焦点回到“显示其他平台”，避免键盘焦点丢失 */
async function closeOthers(): Promise<void> {
  othersOpen.value = false
  await nextTick()
  othersShow.value?.focus()
}

/* 跨平台实验包独立取用，不与平台卡共享版本块结构 */
const xp = computed(() => builds.value.crossplatform)

function metaText(item: VersionItem): string {
  if (item.build) return metaOf(item.build)
  return loading.value ? copy.download.loadingNote : item.emptyNote
}

function hintText(key: string): string {
  const code = hint.value[key]
  if (code === 'started') return copy.download.downloadStarted
  if (code === 'fallback') return copy.download.downloadFallback
  return ''
}

function itemHint(item: VersionItem): string {
  const keys =
    item.slimEligible && item.build?.slim
      ? [...item.hintKeys, slimKey(item.key)]
      : item.hintKeys
  for (const key of keys) {
    const text = hintText(key)
    if (text) return text
  }
  return ''
}

function portableOf(item: VersionItem) {
  return item.portableKey ? (item.build?.portable ?? null) : null
}

async function loadBuilds(fresh = false): Promise<void> {
  loading.value = true
  const result = await resolveDesktopBuilds({ fresh })
  builds.value = result.builds
  loadFailed.value = result.failed
  loading.value = false
}

onMounted(async () => {
  await loadBuilds()
})

onUnmounted(() => {
  Object.values(hintTimers).forEach((timer) => window.clearTimeout(timer))
  Object.values(copyTimers).forEach((timer) => window.clearTimeout(timer))
})
</script>

<template>
  <section class="page">
    <header class="page-head" v-reveal>
      <h1 class="page-title">{{ copy.download.title }}</h1>
      <p class="page-lede">{{ copy.download.lede }}</p>
      <p class="device-line">
        <span class="device-key">{{ deviceKey }}</span>
        <span class="device-val">{{ deviceLabel }}</span>
      </p>
    </header>

    <!-- 下载入口：主站多通道 + 本站线路选择（自建节点自动签名） -->
    <section class="hub-band" v-reveal>
      <a class="hub-main" :href="HUB_URL" target="_blank" rel="noopener">
        <span class="hub-k">{{ locale === 'en' ? 'Download center · all channels' : '下载中心 · 多通道' }}</span>
        <span class="hub-t">classsoftwarehub.cn/#/desktop ↗</span>
        <span class="hub-d">{{
          locale === 'en'
            ? 'Stable / Preview / Win7 / Android with AtomGit, public mirrors and the self-hosted accelerator.'
            : '稳定版 / 预览版 / Win7 / 安卓，含 AtomGit、公益镜像与本站自建加速线路。'
        }}</span>
      </a>
      <div class="hub-side">
        <b class="chan-head">{{ locale === 'en' ? 'Download route' : '下载线路' }}</b>
        <div class="chan-row">
          <button
            v-for="ch in channels"
            :key="ch.id"
            type="button"
            class="chan-chip"
            :class="{ active: channelId === ch.id }"
            @click="chooseChannel(ch.id)"
          >
            {{ ch.name }}
          </button>
        </div>
        <p class="chan-note">{{
          locale === 'en'
            ? 'Self-hosted node exchanges a one-time signed link; falls back to the prefix URL when signing is unavailable.'
            : '「本站自建节点」自动换取一次性签名链接；签名不可用时回退前缀式地址。'
        }}</p>
      </div>
    </section>

    <h2 class="mod-head">{{ locale === 'en' ? 'Self-hosted modules' : '自建加速模块' }}</h2>
    <ul class="mod-grid">
      <li v-for="m in modules" :key="m.url" class="mod-card">
        <a :href="m.url" target="_blank" rel="noopener">
          <b class="mod-title">{{ m.title }}</b>
          <span class="mod-desc">{{ m.desc }}</span>
          <span class="mod-url">{{ m.url.replace('https://', '') }} ↗</span>
        </a>
      </li>
    </ul>

    <!-- 版本信息取不到时给出原因与出口，不留空白等待 -->
    <div v-if="loadFailed" class="loadfail" role="status" v-reveal>
      <div class="loadfail-id">
        <b class="loadfail-title">
          {{ hasBuilds ? copy.downloadPage.staleTitle : copy.downloadPage.loadFailTitle }}
        </b>
        <p class="loadfail-text">
          {{ hasBuilds ? copy.downloadPage.staleText : copy.downloadPage.loadFailText }}
        </p>
      </div>
      <div class="loadfail-act">
        <button type="button" class="btn-ghost" :disabled="loading" @click="loadBuilds(true)">
          {{ copy.downloadPage.retry }}
        </button>
        <button type="button" class="vlink" @click="copyText(releasePage, 'releases')">
          {{ copyLabel('releases', copy.downloadPage.copyLink, copy.downloadPage.copyFailed) }}
        </button>
      </div>
    </div>

    <!-- 按平台分区：三张等宽卡，卡内版本块结构完全一致 -->
    <div class="platforms" :class="{ 'is-compact': recommendedId && !othersOpen }" v-reveal>
      <article
        v-for="card in visiblePlatforms"
        :id="`platform-${card.id}`"
        :key="card.id"
        class="platform"
        :class="{
          'is-pick': card.id === recommendedId,
          'has-multi': card.items.length > 1,
        }"
        tabindex="-1"
        :aria-labelledby="`pf-name-${card.id}`"
      >
        <header class="pf-head">
          <img class="pf-ico" :src="publicUrl(card.icon)" alt="" width="48" height="48" />
          <div class="pf-id">
            <div class="pf-name-line">
              <h2 :id="`pf-name-${card.id}`" class="pf-name">{{ card.title }}</h2>
              <span v-if="card.id === recommendedId" class="pf-pick">
                {{ copy.downloadPage.recommended }}
              </span>
            </div>
            <p class="pf-req">{{ card.requirement }}</p>
          </div>
        </header>
        <p class="pf-desc">{{ card.desc }}</p>

        <div class="pf-vers">
          <div v-for="item in card.items" :key="item.key" class="ver">
            <div class="ver-top">
              <div class="ver-title">
                <b class="ver-name">{{ item.name }}</b>
                <span v-if="item.build" class="ver-tag">{{ item.build.tag }}</span>
              </div>
            </div>

            <!-- 元信息独占一行，不与下载项争宽度 -->
            <p class="ver-meta">{{ metaText(item) }}</p>

            <!-- 更新包在前，全量包在后；两者使用同一套下载逻辑与按钮样式。
                 Win10+ 正式版/预览版与 Win7 预留更新包，Android 不显示。 -->
            <div class="ver-pkgs">
              <div v-if="item.slimEligible && item.build?.slim" class="ver-pkg">
                <div class="ver-pkg-id">
                  <b class="ver-pkg-name">{{ copy.download.slimName }}</b>
                  <span class="ver-pkg-note">{{ copy.download.slimNote }}</span>
                </div>
                <button
                  type="button"
                  class="btn-ghost ver-pkg-act"
                  :aria-label="`${copy.download.slimName} — ${copy.download.slimAction}`"
                  :disabled="busy[slimKey(item.key)]"
                  @click="downloadSlim(item.key, item.build)"
                >
                  {{ busy[slimKey(item.key)] ? copy.download.downloadBusy : copy.download.slimAction }}
                  <span v-if="!busy[slimKey(item.key)]" class="pkg-size">{{ fmtSize(item.build.slim.size) }}</span>
                  <span v-if="!busy[slimKey(item.key)]" class="arr" aria-hidden="true">↓</span>
                </button>
              </div>

              <div class="ver-pkg">
                <div class="ver-pkg-id">
                  <b class="ver-pkg-name">{{ item.fullName }}</b>
                  <span v-if="item.fullNote" class="ver-pkg-note">{{ item.fullNote }}</span>
                </div>
                <button
                  v-if="item.build"
                  type="button"
                  class="btn-ghost ver-pkg-act"
                  :disabled="busy[item.key]"
                  @click="downloadBuild(item.key, item.build)"
                >
                  {{ busy[item.key] ? copy.download.downloadBusy : item.fullAction }}
                  <span v-if="!busy[item.key]" class="pkg-size">{{ fmtSize(item.build.size) }}</span>
                  <span v-if="!busy[item.key]" class="arr" aria-hidden="true">↓</span>
                </button>
                <a v-else class="btn-ghost ver-pkg-act" :href="item.fallback" rel="noopener">
                  {{ item.action }}<span class="arr" aria-hidden="true">↗</span>
                </a>
              </div>
            </div>

            <!-- 校验值：发布未附摘要时不显示，不做占位 -->
            <p v-if="item.build?.sha256" class="ver-sha">
              <span class="sha-key">{{ copy.downloadPage.shaLabel }}</span>
              <code class="sha-val" :title="item.build.sha256">{{ shortSha(item.build.sha256) }}</code>
              <button
                type="button"
                class="sha-copy"
                @click="copyText(item.build!.sha256!, item.key)"
              >
                {{ copyLabel(item.key, copy.downloadPage.shaCopy) }}
              </button>
            </p>

            <div class="ver-links">
              <span v-if="item.flag" class="ver-flag">{{ item.flag }}</span>
              <button
                v-if="portableOf(item)"
                type="button"
                class="vlink"
                :disabled="busy[item.portableKey!]"
                @click="downloadPortable(item.portableKey!, item.build)"
              >
                {{ busy[item.portableKey!] ? copy.download.downloadBusy : copy.download.portableAction
                }}<span class="vlink-size">{{ fmtSize(portableOf(item)!.size) }}</span>
              </button>
              <a class="vlink" :href="item.build?.releaseUrl ?? item.fallback" rel="noopener">
                {{ copy.download.releaseLink }}<span aria-hidden="true">↗</span>
              </a>
            </div>

            <p v-if="itemHint(item)" class="ver-hint" role="status">{{ itemHint(item) }}</p>
          </div>

          <!-- 内容较少的平台补一块说明，使三张卡视觉密度一致 -->
          <div v-if="card.noteTitle" class="ver ver-note">
            <b class="ver-name">{{ card.noteTitle }}</b>
            <p class="note-text">{{ card.noteText }}</p>
          </div>
        </div>

        <p class="pf-foot">{{ card.foot }}</p>
      </article>

      <!-- 收起时在卡片下方给出其他平台摘要，避免推荐卡旁留下整块空白 -->
      <aside
        v-if="recommendedId && !othersOpen"
        class="pf-others"
        aria-labelledby="pf-others-title"
      >
        <div class="pf-others-head">
          <h2 id="pf-others-title" class="pf-others-title">
            {{ copy.downloadPage.othersPanelTitle }}
          </h2>
          <span class="pf-others-count">{{ hiddenPlatforms.length }}</span>
        </div>
        <p class="pf-others-note">{{ copy.downloadPage.othersPanelNote }}</p>
        <div class="pf-others-list">
          <button
            v-for="card in hiddenPlatforms"
            :key="card.id"
            type="button"
            class="pf-other"
            @click="openOthers(card.id)"
          >
            <img
              class="pf-other-ico"
              :src="publicUrl(card.icon)"
              alt=""
              width="32"
              height="32"
            />
            <span class="pf-other-id">
              <b class="pf-other-name">{{ card.title }}</b>
              <span class="pf-other-req">{{ card.requirement }}</span>
            </span>
            <span class="pf-other-arr" aria-hidden="true">→</span>
          </button>
        </div>
        <button
          ref="othersShow"
          type="button"
          class="vlink pf-others-all"
          @click="openOthers()"
        >
          {{ copy.downloadPage.othersShow }}
          <span class="pf-more-count">{{ hiddenPlatforms.length }}</span>
          <span aria-hidden="true">↓</span>
        </button>
      </aside>

      <!-- 展开后提供收起入口 -->
      <div v-if="recommendedId && othersOpen" class="pf-more">
        <button type="button" class="vlink" @click="closeOthers">
          {{ copy.downloadPage.othersHide }}
          <span aria-hidden="true">↑</span>
        </button>
      </div>
    </div>

    <!-- 跨平台实验版：前瞻实验性质，独立成区，不与三张正式平台卡并列 -->
    <section class="xp" v-reveal aria-labelledby="xp-title">
      <div class="xp-id">
        <img class="xp-ico" :src="publicUrl('/brand/repo-linux.png')" alt="" width="48" height="48" />
        <div class="xp-head">
          <div class="xp-title">
            <h2 id="xp-title" class="xp-name">{{ copy.download.xpTitle }}</h2>
            <span class="xp-badge">{{ copy.download.xpBadge }}</span>
          </div>
          <p class="xp-desc">{{ copy.download.xpDesc }}</p>
        </div>
      </div>

      <div class="xp-act">
        <div class="xp-meta">
          <b class="xp-pkg">{{ copy.download.xpPkgName }}</b>
          <span class="xp-size">{{
            xp ? metaOf(xp) : loading ? copy.download.loadingNote : copy.download.xpNote
          }}</span>
        </div>
        <div class="xp-btns">
          <button
            v-if="xp"
            type="button"
            class="btn-solid"
            :disabled="busy.crossplatform"
            @click="downloadBuild('crossplatform', xp)"
          >
            {{ busy.crossplatform ? copy.download.downloadBusy : copy.download.xpAction
            }}<span v-if="!busy.crossplatform" class="arr" aria-hidden="true">↓</span>
          </button>
          <a v-else class="btn-solid" :href="XP_RELEASES" rel="noopener">
            {{ copy.download.xpAction }}<span class="arr" aria-hidden="true">↗</span>
          </a>
          <a class="vlink" :href="XP_REPO_URL" rel="noopener">
            {{ copy.download.xpRepoLink }}<span aria-hidden="true">↗</span>
          </a>
          <a class="vlink" :href="xp?.releaseUrl ?? XP_RELEASES" rel="noopener">
            {{ copy.download.releaseLink }}<span aria-hidden="true">↗</span>
          </a>
        </div>
        <p v-if="hintText('crossplatform')" class="ver-hint" role="status">{{ hintText('crossplatform') }}</p>
      </div>

      <p class="xp-foot">{{ copy.download.xpFoot }}</p>
    </section>

    <!-- 选包说明：差异与系统要求，紧接平台区，不与入口区混排 -->
    <div class="explain" v-reveal>
      <div class="explain-main">
        <b class="explain-title">{{ copy.downloadPage.versionDiffTitle }}</b>
        <p class="explain-text">{{ copy.downloadPage.versionDiffText }}</p>
      </div>
      <p class="explain-note">{{ copy.downloadPage.requirementNote }}</p>
    </div>

    <!-- 非安装包入口：收成一行，不与平台卡并列 -->
    <div class="others" v-reveal>
      <h2 class="others-title">{{ copy.download.otherTitle }}</h2>
      <div class="others-links">
        <a
          v-for="line in copy.web.lines"
          :key="line.url"
          class="other"
          :href="line.url"
          rel="noopener"
        >
          <span class="other-name">{{ copy.download.webTitle }} · {{ line.label }}</span>
          <span class="other-meta">{{ line.host }}</span>
          <span class="other-arr" aria-hidden="true">↗</span>
        </a>
        <a class="other" :href="REPO_URL" rel="noopener">
          <span class="other-name">{{ copy.download.srcTitle }}</span>
          <span class="other-meta">GPL-3.0-only</span>
          <span class="other-arr" aria-hidden="true">↗</span>
        </a>
        <RouterLink :to="{ name: 'changelog' }" class="other">
          <span class="other-name">{{ copy.download.changelogShort }}</span>
          <span class="other-meta">{{ copy.changelog.eyebrow }}</span>
          <span class="other-arr" aria-hidden="true">→</span>
        </RouterLink>
      </div>
    </div>

    <p class="page-note">{{ copy.download.releasesNote }}</p>
  </section>
</template>

<style scoped>
.page {
  padding: 56px 0 0;
}

.page-title {
  font-size: var(--fs-h1);
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.1;
  margin-bottom: 14px;
}

.page-lede {
  font-size: var(--fs-lead);
  line-height: 1.8;
  color: var(--ink-2);
  max-width: 62ch;
}

/* ---- 三张平台卡：等宽、按内容高度收口、卡内结构一致 ---- */

.platforms {
  display: grid;
  align-items: start;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin-top: 36px;
}

.platform {
  display: flex;
  flex-direction: column;
  padding: 22px 20px 18px;
  scroll-margin-top: 72px;
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
  background: var(--surface);
}

.pf-head {
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 48px;
}

.pf-ico {
  width: 48px;
  height: 48px;
  flex: 0 0 48px;
  object-fit: contain;
}

.pf-id {
  min-width: 0;
}

.pf-name {
  font-size: var(--fs-h3);
  font-weight: 700;
  letter-spacing: -0.01em;
  line-height: 1.3;
}

.pf-req {
  font-size: 12px;
  color: var(--ink-3);
  line-height: 1.5;
  margin-top: 2px;
}

.pf-desc {
  font-size: 13px;
  line-height: 1.8;
  color: var(--ink-2);
  margin-top: 18px;
  min-height: 70px;
}

.pf-vers {
  display: grid;
  gap: 10px;
  align-content: start;
  flex: 1 1 auto;
}

/* ---- 版本块：标题 / 元信息 / 包下载项 / 次要链接 ---- */

.ver {
  padding: 14px 14px 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  background: var(--surface-2);
}

.ver-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.ver-title {
  display: flex;
  align-items: baseline;
  gap: 6px;
  flex-wrap: wrap;
  min-width: 0;
}

.ver-name {
  font-size: 14px;
  font-weight: 700;
  white-space: nowrap;
}

.ver-tag {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: var(--accent-text);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
  padding: 1px 6px;
  overflow-wrap: anywhere;
}

.ver-meta {
  margin-top: 7px;
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--ink-2);
  font-variant-numeric: tabular-nums;
}

/* 同一版本的两个包：更新包在上，全量包在下，下载按钮样式一致 */
.ver-pkgs {
  display: grid;
  gap: 8px;
  margin-top: 10px;
  padding-top: 9px;
  border-top: 1px dashed var(--line);
}

.ver-pkg {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ver-pkg + .ver-pkg {
  padding-top: 8px;
  border-top: 1px dashed var(--line);
}

.ver-pkg-id {
  flex: 1 1 auto;
  min-width: 0;
}

.ver-pkg-name {
  display: block;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.5;
  color: var(--ink);
}

.ver-pkg-note {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  line-height: 1.5;
  color: var(--ink-3);
}

.ver-pkg-act {
  flex: 0 0 auto;
  padding: 7px 11px;
  font-size: 12px;
}

.pkg-size {
  font-size: 11px;
  font-weight: 400;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}

.ver-links {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
  margin-top: 11px;
  padding-top: 10px;
  border-top: 1px solid var(--line);
  min-height: 20px;
}

.ver-flag {
  font-size: 11.5px;
  color: var(--ink-3);
}

.vlink {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  padding: 0;
  border: 0;
  background: none;
  font-family: inherit;
  font-size: 12px;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  cursor: pointer;
  transition: color var(--dur) linear;
}

.vlink:hover {
  color: var(--accent-text);
}

.vlink:disabled {
  opacity: 0.6;
  cursor: progress;
}

.vlink-size {
  font-size: 11px;
  color: var(--ink-3);
}

.ver-hint {
  margin-top: 8px;
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--accent-text);
}

.ver-note {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 8px;
  min-height: 96px;
}

.note-text {
  font-size: 12px;
  line-height: 1.75;
  color: var(--ink-2);
}

.pf-foot {
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--ink-3);
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}

/* ---- 跨平台实验版：独立横条，与三张正式平台卡区分层级 ---- */

.xp {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 18px 28px;
  margin-top: 20px;
  padding: 20px 22px 16px;
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
  background: var(--surface);
}

.xp-id {
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
}

.xp-ico {
  width: 48px;
  height: 48px;
  flex: 0 0 48px;
  object-fit: contain;
}

.xp-head {
  min-width: 0;
}

.xp-title {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.xp-name {
  font-size: var(--fs-h3);
  font-weight: 700;
  letter-spacing: -0.01em;
  line-height: 1.3;
}

.xp-badge {
  font-size: 11px;
  color: var(--accent-text);
  border: 1px solid var(--line);
  border-radius: 999px;
  padding: 2px 9px;
  background: var(--surface-2);
  white-space: nowrap;
}

.xp-desc {
  margin-top: 8px;
  font-size: 13px;
  line-height: 1.8;
  color: var(--ink-2);
}

.xp-act {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 10px;
}

.xp-meta {
  display: flex;
  align-items: baseline;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
}

.xp-pkg {
  font-size: 14px;
  font-weight: 700;
  white-space: nowrap;
}

.xp-size {
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--ink-2);
  font-variant-numeric: tabular-nums;
}

.xp-btns {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 14px;
  flex-wrap: wrap;
}

.xp-foot {
  grid-column: 1 / -1;
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--ink-3);
  padding-top: 12px;
  border-top: 1px solid var(--line);
}

/* ---- 底部次要入口 ---- */

.others {
  display: flex;
  align-items: center;
  gap: 24px;
  margin-top: 20px;
  padding: 16px 20px;
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
  background: var(--surface);
}

.others-title {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--ink-3);
  white-space: nowrap;
  flex: 0 0 auto;
}

.others-links {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  flex: 1 1 auto;
}

.other {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 3px;
  min-width: 0;
  padding: 9px 26px 9px 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
  transition:
    border-color var(--dur) linear,
    background-color var(--dur) linear;
}

.other:hover {
  border-color: var(--accent-text);
  background: var(--surface-2);
}

.other-name {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ink);
  white-space: nowrap;
  flex: 0 0 auto;
}

.other-meta {
  font-size: 11px;
  color: var(--ink-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
  max-width: 100%;
}

.other-arr {
  position: absolute;
  right: 11px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--ink-3);
  font-size: 12px;
}

.page-note {
  margin-top: 16px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--ink-3);
}

/* ---- 按钮（与首页同款，窄卡内略收） ---- */

.btn-solid,
.btn-ghost {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 600;
  padding: 9px 15px;
  border-radius: 999px;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color var(--dur) linear,
    border-color var(--dur) linear;
}

.btn-solid {
  background: var(--accent);
  color: var(--accent-ink);
  border: 0;
}

.btn-solid:hover {
  background: var(--accent-strong);
}

.btn-ghost {
  background: none;
  color: var(--ink);
  border: 1px solid var(--line-strong);
}

.btn-ghost:hover {
  border-color: var(--accent-text);
  background: var(--surface-2);
}

.btn-solid:disabled,
.btn-ghost:disabled {
  opacity: 0.6;
  cursor: progress;
}

.btn-solid .arr,
.btn-ghost .arr {
  transition: transform var(--dur) linear;
}

.btn-solid:hover .arr,
.btn-ghost:hover .arr {
  transform: translateX(2px);
}

/* ---- 设备识别与推荐 ---- */

.device-line {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 16px;
  font-size: 12.5px;
  color: var(--ink-3);
}

.device-val {
  color: var(--ink);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.pf-name-line {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.pf-pick {
  font-size: 11px;
  font-weight: 600;
  color: var(--accent-ink);
  background: var(--accent);
  border-radius: 999px;
  padding: 1px 9px;
  white-space: nowrap;
}

.platform.is-pick {
  border-color: var(--accent-strong);
  box-shadow: var(--shadow-card);
}

/* 只留推荐卡时占满整行，版本块左右并排，其他平台收成下方摘要条 */
.platforms.is-compact {
  grid-template-columns: minmax(0, 1fr);
}

.platforms.is-compact .platform {
  grid-column: 1;
}

.platforms.is-compact .platform.has-multi .pf-vers {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.platforms.is-compact .pf-desc {
  min-height: 0;
}

.pf-others {
  grid-column: 1;
  display: grid;
  grid-template-columns: minmax(0, 230px) minmax(0, 1fr) auto;
  grid-template-areas:
    "head list all"
    "note list all";
  align-items: center;
  gap: 4px 24px;
  padding: 16px 20px;
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
  background: var(--surface-2);
}

.pf-others-head {
  grid-area: head;
  align-self: end;
  display: flex;
  align-items: center;
  gap: 8px;
}

.pf-others-title {
  font-size: var(--fs-h3);
  font-weight: 700;
  letter-spacing: -0.01em;
}

.pf-others-count {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: var(--ink-3);
  border: 1px solid var(--line);
  border-radius: 999px;
  padding: 0 6px;
}

.pf-others-note {
  grid-area: note;
  align-self: start;
  max-width: 34ch;
  font-size: 11.5px;
  line-height: 1.7;
  color: var(--ink-3);
}

.pf-others-list {
  grid-area: list;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.pf-other {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  background: var(--surface);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color var(--dur) linear;
}

.pf-other:hover {
  border-color: var(--accent-text);
}

.pf-other-ico {
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  object-fit: contain;
}

.pf-other-id {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.pf-other-name {
  font-size: 13px;
  font-weight: 700;
  color: var(--ink);
}

.pf-other-req {
  font-size: 11px;
  line-height: 1.5;
  color: var(--ink-3);
}

.pf-other-arr {
  margin-left: auto;
  font-size: 12px;
  color: var(--ink-3);
  transition: transform var(--dur) linear;
}

.pf-other:hover .pf-other-arr {
  transform: translateX(2px);
}

.pf-others-all {
  grid-area: all;
  align-self: stretch;
  display: flex;
  align-items: center;
  padding-left: 20px;
  border-left: 1px solid var(--line);
  font-weight: 600;
  color: var(--ink-2);
}

.pf-more {
  grid-column: 1 / -1;
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 8px;
  margin-top: 2px;
}

.pf-more .vlink {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ink-2);
}

.pf-more .vlink:hover {
  color: var(--accent-text);
}

.pf-more-count {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: var(--ink-3);
  border: 1px solid var(--line);
  border-radius: 999px;
  padding: 0 6px;
}

/* ---- 加载失败兜底 ---- */

.loadfail {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  flex-wrap: wrap;
  margin-top: 28px;
  padding: 16px 20px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-l);
  background: var(--surface);
}

.loadfail-id {
  min-width: 0;
}

.loadfail-title {
  font-size: 13.5px;
  font-weight: 700;
}

.loadfail-text {
  margin-top: 5px;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--ink-2);
  max-width: 68ch;
}

.loadfail-act {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}

/* 兜底区里的次要动作需要可点感知，不用默认的浅灰 */
.loadfail-act .vlink {
  color: var(--accent-text);
  font-size: 12.5px;
}

/* ---- 校验值 ---- */

.ver-sha {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 7px;
  font-size: 11px;
  line-height: 1.5;
}

.sha-key {
  color: var(--ink-3);
  letter-spacing: 0.04em;
}

.sha-val {
  font-family: Consolas, "Cascadia Mono", monospace;
  font-size: 11px;
  color: var(--ink-2);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 4px;
  padding: 0 6px;
  cursor: help;
  overflow-wrap: anywhere;
}

.sha-copy {
  font-size: 11px;
  color: var(--accent-text);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.sha-copy:hover {
  color: var(--accent-strong);
}

/* ---- 选包说明 ---- */

.explain {
  display: grid;
  gap: 10px;
  margin-top: 20px;
  padding: 16px 20px;
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
  background: var(--surface);
}

.explain-title {
  font-size: 13px;
  font-weight: 700;
}

.explain-text {
  margin-top: 5px;
  font-size: 12.5px;
  line-height: 1.75;
  color: var(--ink-2);
}

.explain-note {
  font-size: 11.5px;
  line-height: 1.7;
  color: var(--ink-3);
  padding-top: 10px;
  border-top: 1px solid var(--line);
}

/* ---- 窄屏 ---- */

@media (max-width: 1000px) {
  .platforms {
    grid-template-columns: 1fr;
  }

  .platforms.is-compact {
    grid-template-columns: 1fr;
  }

  .platforms.is-compact .platform,
  .platforms.is-compact .pf-others,
  .platforms.is-compact .pf-more {
    grid-column: auto;
  }

  .platforms.is-compact .platform.has-multi .pf-vers {
    grid-template-columns: 1fr;
  }

  .pf-others {
    grid-template-columns: 1fr;
    grid-template-areas:
      "head"
      "note"
      "list"
      "all";
    gap: 10px;
  }

  .pf-others-all {
    align-self: start;
    padding: 12px 0 0;
    border-top: 1px solid var(--line);
    border-left: 0;
  }

  .pf-desc {
    min-height: 0;
  }

  .xp {
    grid-template-columns: 1fr;
    align-items: start;
  }

  .xp-act {
    align-items: flex-start;
  }

  .xp-meta,
  .xp-btns {
    justify-content: flex-start;
  }

  .others {
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
  }

  .others-links {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .page {
    padding-top: 40px;
  }

  .platforms {
    margin-top: 28px;
  }

  .others-links {
    grid-template-columns: 1fr;
  }

  .pf-others-list {
    grid-template-columns: 1fr;
  }

  .ver-top {
    flex-wrap: wrap;
  }

  .ver-pkg {
    align-items: flex-start;
    flex-direction: column;
    gap: 6px;
  }

  .ver-pkg-act {
    width: 100%;
    justify-content: center;
  }
}

/* ---- 下载入口带 / 自建加速模块 ---- */
.hub-band {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 16px;
  margin-top: 28px;
}

.hub-main {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 20px 22px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
  background: var(--surface);
  transition:
    border-color var(--dur) linear,
    background-color var(--dur) linear;
}

.hub-main:hover {
  border-color: var(--accent-text);
  background: var(--surface-2);
}

.hub-k {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--accent-text);
}

.hub-t {
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.hub-d {
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--ink-2);
}

.hub-side {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 18px 20px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  background: var(--surface);
}

.chan-head {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--ink-3);
}

.chan-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.chan-chip {
  font-size: 12.5px;
  font-weight: 600;
  padding: 6px 12px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--surface);
  color: var(--ink-2);
  transition:
    border-color var(--dur) linear,
    color var(--dur) linear,
    background-color var(--dur) linear;
}

.chan-chip:hover {
  border-color: var(--line-strong);
  color: var(--ink);
}

.chan-chip.active {
  border-color: var(--accent-text);
  color: var(--accent-text);
  background: var(--surface-2);
}

.chan-note {
  font-size: 11.5px;
  line-height: 1.65;
  color: var(--ink-3);
}

.mod-head {
  font-size: var(--fs-h2);
  font-weight: 700;
  letter-spacing: -0.01em;
  margin: 40px 0 16px;
}

.mod-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.mod-card a {
  display: flex;
  flex-direction: column;
  gap: 6px;
  height: 100%;
  padding: 16px 18px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  background: var(--surface);
  transition:
    border-color var(--dur) linear,
    background-color var(--dur) linear;
}

.mod-card a:hover {
  border-color: var(--line-strong);
  background: var(--surface-2);
}

.mod-title {
  font-size: 14px;
  font-weight: 700;
}

.mod-desc {
  font-size: 12px;
  line-height: 1.65;
  color: var(--ink-2);
}

.mod-url {
  margin-top: auto;
  font-size: 11.5px;
  color: var(--ink-3);
}

@media (max-width: 1080px) {
  .mod-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 860px) {
  .hub-band {
    grid-template-columns: 1fr;
  }
  .mod-grid {
    grid-template-columns: 1fr;
  }
}
</style>
