import { createApp } from 'vue'

import App from './App.vue'
import { initTheme } from './composables/useTheme'
import { router } from './router'
import './styles/tokens.css'
import './styles/new-year.css'

/* 所有 v-reveal 元素共用一个观察器，避免每个区块各建一份 IntersectionObserver */
let revealObserver: IntersectionObserver | null = null

function getRevealObserver(): IntersectionObserver | null {
  if (typeof IntersectionObserver === 'undefined') return null
  revealObserver ??= new IntersectionObserver(
    (entries, observer) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in')
          observer.unobserve(entry.target)
        }
      }
    },
    { threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
  )
  return revealObserver
}

initTheme()

const app = createApp(App)
app.use(router)

app.directive('reveal', {
  mounted(el: HTMLElement) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.classList.add('in')
      return
    }
    const io = getRevealObserver()
    if (!io) {
      el.classList.add('in')
      return
    }
    el.classList.add('reveal')
    io.observe(el)
  },
  unmounted(el: HTMLElement) {
    revealObserver?.unobserve(el)
  },
})

app.mount('#app')
