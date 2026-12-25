import { watch } from 'vue'
import { useRoute } from 'vue-router'

import { copy, locale } from '../content/copy'

type MetaPage = { title: string; description: string }

function setMeta(attr: 'name' | 'property', key: string, value: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', value)
}

function applyPageMeta(pageKey: string): void {
  const pages = copy.meta.pages as Record<string, MetaPage>
  const page = pages[pageKey] ?? pages.home
  if (!page) return
  document.title = page.title
  setMeta('name', 'description', page.description)
  setMeta('property', 'og:title', page.title)
  setMeta('property', 'og:description', page.description)
  setMeta('name', 'twitter:title', page.title)
  setMeta('name', 'twitter:description', page.description)
  setMeta(
    'property',
    'og:locale',
    locale.value === 'zh' ? 'zh_CN' : locale.value === 'zh-hant' ? 'zh_TW' : 'en_US',
  )
}

export function usePageMeta(): void {
  const route = useRoute()
  watch(
    [() => route.meta.pageKey, locale],
    ([key]) => applyPageMeta(typeof key === 'string' ? key : 'home'),
    { immediate: true },
  )
}
