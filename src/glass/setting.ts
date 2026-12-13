/* 液态玻璃开关：默认开启，选择写进 localStorage。
   页面挂载前就把 data-glass 落到 html 上，CSS 才能在第一帧决定要不要极光底。 */

import { ref } from 'vue'

const KEY = 'csh-glass'

function read(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

export const glassOn = ref(read())

export function applyGlass(enabled: boolean): void {
  document.documentElement.setAttribute('data-glass', enabled ? 'on' : 'off')
}

export function setGlass(enabled: boolean): void {
  glassOn.value = enabled
  try {
    localStorage.setItem(KEY, enabled ? 'on' : 'off')
  } catch {
    /* 无痕模式写不进去，本次会话仍然生效 */
  }
  applyGlass(enabled)
}

export function toggleGlass(): void {
  setGlass(!glassOn.value)
}

export function initGlassSetting(): void {
  applyGlass(glassOn.value)
}
