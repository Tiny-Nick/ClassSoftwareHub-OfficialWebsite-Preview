<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'

import { copy } from '../content/copy'

const props = defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  (event: 'update:open', value: boolean): void
}>()

const cardRef = ref<HTMLElement | null>(null)
const closeBtn = ref<HTMLButtonElement | null>(null)
let keyHandler: ((event: KeyboardEvent) => void) | undefined
let lastFocus: HTMLElement | null = null

function close(): void {
  emit('update:open', false)
}

function onKey(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    close()
    return
  }
  if (event.key !== 'Tab') return
  const root = cardRef.value
  if (!root) return
  const items = Array.from(
    root.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'),
  ).filter((el) => el.offsetParent !== null)
  if (!items.length) {
    event.preventDefault()
    return
  }
  const first = items[0]
  const last = items[items.length - 1]
  const active = document.activeElement
  if (!root.contains(active)) {
    event.preventDefault()
    first.focus()
  } else if (event.shiftKey && active === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && active === last) {
    event.preventDefault()
    first.focus()
  }
}

function lock(): void {
  document.documentElement.classList.add('csh-thanks-lock')
  keyHandler = onKey
  document.addEventListener('keydown', keyHandler)
}

function unlock(): void {
  document.documentElement.classList.remove('csh-thanks-lock')
  if (keyHandler) {
    document.removeEventListener('keydown', keyHandler)
    keyHandler = undefined
  }
}

watch(
  () => props.open,
  async (open) => {
    if (open) {
      /* 打开时记住触发元素，关闭后把焦点还回去 */
      lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
      lock()
      await nextTick()
      closeBtn.value?.focus()
    } else {
      unlock()
      lastFocus?.focus()
      lastFocus = null
    }
  },
  { immediate: true },
)

onBeforeUnmount(unlock)
</script>

<template>
  <Teleport to="body">
    <Transition name="thanks">
      <div v-if="open" class="thanks-mask" @click.self="close">
        <section ref="cardRef" class="thanks-card" role="dialog" aria-modal="true" :aria-label="copy.thanks.title">
          <header class="thanks-head">
            <div class="thanks-head-id">
              <h2 class="thanks-title">{{ copy.thanks.title }}</h2>
              <p class="thanks-lede">{{ copy.thanks.lede }}</p>
            </div>
            <button
              ref="closeBtn"
              type="button"
              class="thanks-close"
              :aria-label="copy.thanks.close"
              :title="copy.thanks.close"
              @click="close"
            >
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                <path
                  d="M3.5 3.5l9 9M12.5 3.5l-9 9"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                />
              </svg>
            </button>
          </header>

          <div class="thanks-body">
            <section v-for="group in copy.thanks.groups" :key="group.title" class="thanks-group">
              <div class="thanks-group-head">
                <h3 class="thanks-group-title">{{ group.title }}</h3>
                <span class="thanks-rule" aria-hidden="true" />
              </div>
              <ul class="thanks-list">
                <li v-for="person in group.items" :key="person.name" class="thanks-item">
                  <a
                    v-if="'url' in person"
                    class="thanks-name thanks-link"
                    :href="person.url"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {{ person.name }}
                  </a>
                  <span v-else class="thanks-name">{{ person.name }}</span>
                  <span class="thanks-desc">{{ person.desc }}</span>
                </li>
              </ul>
            </section>
          </div>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
:global(html.csh-thanks-lock) {
  overflow: hidden;
}

.thanks-mask {
  position: fixed;
  inset: 0;
  z-index: 1300;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(14, 19, 25, 0.45);
}

.thanks-card {
  display: flex;
  flex-direction: column;
  width: min(900px, 100%);
  max-height: min(86vh, 760px);
  overflow: hidden;
  border: 1px solid var(--line-strong);
  border-radius: 20px;
  background: var(--surface);
  color: var(--ink);
  box-shadow: var(--shadow-2);
}

.thanks-head {
  flex: none;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 22px 28px 16px;
  border-bottom: 1px solid var(--line);
}

.thanks-head-id {
  min-width: 0;
}

.thanks-title {
  font-size: var(--fs-h2);
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.02em;
}

.thanks-lede {
  margin-top: 8px;
  font-size: 14px;
  line-height: 1.7;
  color: var(--ink-2);
}

.thanks-close {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-s);
  color: var(--ink-2);
  line-height: 0;
  transition:
    color var(--dur) linear,
    border-color var(--dur) linear,
    background-color var(--dur) linear,
    transform var(--dur-fast) var(--ease-out);
}

.thanks-close svg {
  display: block;
}

.thanks-close:hover {
  color: var(--ink);
  border-color: var(--accent-text);
  background: var(--surface-2);
}

.thanks-close:active {
  transform: scale(0.92);
}

.thanks-body {
  flex: 1 1 auto;
  min-height: 0;
  padding: 18px 28px 22px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.thanks-group + .thanks-group {
  margin-top: 20px;
}

.thanks-group-head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 10px;
}

.thanks-group-title {
  flex: none;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.01em;
}

.thanks-rule {
  flex: 1 1 auto;
  height: 1px;
  background: var(--line);
}

.thanks-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.thanks-item {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 2px 14px;
  padding: 5px 0;
  line-height: 1.7;
}

.thanks-name {
  flex: none;
  font-size: 15px;
  font-weight: 700;
  color: var(--accent-text);
}

.thanks-link {
  text-decoration: underline;
  text-decoration-color: transparent;
  text-underline-offset: 3px;
  transition: text-decoration-color var(--dur) linear;
}

.thanks-link:hover {
  text-decoration-color: currentColor;
}

.thanks-desc {
  flex: 1 1 240px;
  min-width: 0;
  font-size: 14px;
  color: var(--ink-2);
}

.thanks-enter-active,
.thanks-leave-active {
  transition: opacity 200ms ease;
}

.thanks-enter-active .thanks-card,
.thanks-leave-active .thanks-card {
  transition: transform 240ms var(--ease-out);
}

.thanks-enter-from,
.thanks-leave-to {
  opacity: 0;
}

.thanks-enter-from .thanks-card,
.thanks-leave-to .thanks-card {
  transform: translateY(10px) scale(0.98);
}

@media (max-width: 640px) {
  .thanks-mask {
    padding: 12px;
  }

  .thanks-card {
    max-height: calc(100vh - 24px);
    border-radius: 16px;
  }

  .thanks-head {
    padding: 20px 20px 16px;
  }

  .thanks-body {
    padding: 18px 20px 22px;
  }

  .thanks-item {
    gap: 1px 10px;
    padding: 6px 0;
  }

  .thanks-desc {
    flex-basis: 100%;
  }
}
</style>