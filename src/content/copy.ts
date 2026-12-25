import { reactive, ref, watch } from 'vue'

import { copyEn } from './copy.en'
import { copyZh } from './copy.zh'
import { copyZhHant } from './copy.zh-hant'

export type Locale = 'zh' | 'zh-hant' | 'en'

const STORAGE_KEY = 'csh-locale'

const COPY_BY_LOCALE: Record<Locale, typeof copyZh> = {
  zh: copyZh,
  'zh-hant': copyZhHant,
  en: copyEn,
}

function readInitialLocale(): Locale {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (stored === 'zh' || stored === 'zh-hant' || stored === 'en') return stored
  } catch {
    /* 隐私模式下 localStorage 可能不可用，回落到中文 */
  }
  return 'zh'
}

function syncDocumentLang(next: Locale): void {
  if (typeof document !== 'undefined') {
    document.documentElement.lang =
      next === 'zh' ? 'zh-CN' : next === 'zh-hant' ? 'zh-Hant' : 'en'
  }
}

export const locale = ref<Locale>(readInitialLocale())

/* 顶层键整体替换：模板读到的 copy.xxx 都经过 reactive 代理，
   响应式目标必须是副本，否则 Object.assign 会反向改写 copyZh，
   切回中文时拿到的仍是被替换过的英文对象。 */
export const copy: typeof copyZh = reactive(
  JSON.parse(JSON.stringify(copyZh)) as typeof copyZh,
)

watch(
  locale,
  (next) => {
    Object.assign(copy, COPY_BY_LOCALE[next])
    syncDocumentLang(next)
  },
  { immediate: true, flush: 'sync' },
)

export function setLocale(next: Locale): void {
  if (locale.value === next) {
    syncDocumentLang(next)
    return
  }
  locale.value = next
  try {
    window.localStorage.setItem(STORAGE_KEY, next)
  } catch {
    /* 存不下也不影响本次切换 */
  }
}

/* 日期格式跟随界面语言，避免英文界面出现“2026年11月13日” */
export function dateLocale(): string {
  if (locale.value === 'zh') return 'zh-CN'
  if (locale.value === 'zh-hant') return 'zh-Hant'
  return 'en-US'
}
