import { watch } from 'vue'
import { useRoute } from 'vue-router'

import { copy, locale } from '../content/copy'

/* 页面元信息：随路由切换写入 title、description 与分享标签。
   hash 路由下爬虫不会执行脚本，社交平台抓到的仍是 index.html 里的静态标签；
   若要每页都正确，需在构建期预渲染，这里只保证浏览器标签与分享面板取到当前页文案。 */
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
  setMeta('property', 'og:locale', locale.value === 'zh' ? 'zh_CN' : 'en_US')
}

export function usePageMeta(): void {
  const route = useRoute()
  watch(
    [() => route.meta.pageKey, locale],
    ([key]) => applyPageMeta(typeof key === 'string' ? key : 'home'),
    { immediate: true },
  )
}
