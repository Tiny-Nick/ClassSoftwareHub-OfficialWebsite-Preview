import { createApp, watch } from 'vue'

import App from './App.vue'
import { initTheme } from './composables/useTheme'
import { glassOn, initGlassSetting } from './glass/setting'
import { startGlass, stopGlass, syncGlass } from './glass/surfaces'
import { router } from './router'
import './styles/tokens.css'
import './styles/glass.css'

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

/* 玻璃开关同样先落到 html 上，CSS 首帧就能决定用极光底还是原来的白底网格 */
initGlassSetting()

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

/* 玻璃层：开关控制启停，路由切换后补挂新视图里的面 */
watch(glassOn, (on) => {
  if (on) startGlass()
  else stopGlass()
})

if (glassOn.value) startGlass()

router.afterEach(() => syncGlass())
