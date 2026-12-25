import { createApp } from 'vue'

import App from './App.vue'
import { initTheme } from './composables/useTheme'
import { router } from './router'
import './styles/tokens.css'

function createRevealObserver(): IntersectionObserver | null {
  if (typeof IntersectionObserver === 'undefined') return null
  return new IntersectionObserver(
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
}

initTheme()

const app = createApp(App)
app.use(router)

app.directive('reveal', {
  mounted(el: HTMLElement) {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const io = reduce ? null : createRevealObserver()
    if (!io) {
      el.classList.add('in')
      return
    }
    el.classList.add('reveal')
    io.observe(el)
    ;(el as unknown as { _revealIo?: IntersectionObserver })._revealIo = io
  },
  unmounted(el: HTMLElement) {
    ;(el as unknown as { _revealIo?: IntersectionObserver })._revealIo?.disconnect()
  },
})

app.mount('#app')
