<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { copy } from '../content/copy'
import { writeClipboard } from '../utils/clipboard'
import { publicUrl } from '../utils/assets'
import { detectDesktopOs, noteCommandFor } from '../utils/noteGreeting'

const ThanksModal = defineAsyncComponent(() => import('./ThanksModal.vue'))
const thanksOpen = ref(false)

const DESKTOP_URL = 'https://github.com/c1201y/ClassSoftwareHub-Desktop/releases'
const REPO_URL = 'https://github.com/c1201y/ClassSoftwareHub'

const desktopOs = detectDesktopOs()
const noteCommand = noteCommandFor(desktopOs)
const noteOsLabel = computed(() => {
  if (desktopOs === 'windows') return copy.footer.noteOsWindows
  if (desktopOs === 'macos') return copy.footer.noteOsMac
  if (desktopOs === 'linux') return copy.footer.noteOsLinux
  return copy.footer.noteOsOther
})

const copyState = ref<{ target: 'foot' | 'popup'; ok: boolean } | null>(null)
let copiedTimer: ReturnType<typeof setTimeout> | undefined
let popupTimer: ReturnType<typeof setTimeout> | undefined
const showNotePopup = ref(false)
const NOTE_POPUP_KEY = 'csh-note-popup-closed-at'
const NOTE_POPUP_SUPPRESS_MS = 72 * 60 * 60 * 1000

function notePopupSuppressed(): boolean {
  try {
    const closedAt = Number(window.localStorage.getItem(NOTE_POPUP_KEY))
    return Number.isFinite(closedAt) && closedAt > 0 && Date.now() - closedAt < NOTE_POPUP_SUPPRESS_MS
  } catch {
    return false
  }
}

function copyLabel(target: 'foot' | 'popup'): string {
  const state = copyState.value
  if (state?.target !== target) return copy.footer.noteCopy
  return state.ok ? copy.footer.noteCopied : copy.footer.noteCopyFail
}

async function copyNoteCommand(target: 'foot' | 'popup') {
  const ok = await writeClipboard(noteCommand)
  copyState.value = { target, ok }
  if (copiedTimer) clearTimeout(copiedTimer)
  copiedTimer = setTimeout(() => {
    if (copyState.value?.target === target) copyState.value = null
  }, ok ? 1800 : 3000)
}

function closeNotePopup() {
  showNotePopup.value = false
  try {
    window.localStorage.setItem(NOTE_POPUP_KEY, String(Date.now()))
  } catch {
    /* localStorage 不可用时仅本次关闭 */
  }
}

onMounted(() => {
  if (!desktopOs || notePopupSuppressed()) return
  popupTimer = setTimeout(() => {
    if (!notePopupSuppressed()) showNotePopup.value = true
  }, 700)
})

onBeforeUnmount(() => {
  if (copiedTimer) clearTimeout(copiedTimer)
  if (popupTimer) clearTimeout(popupTimer)
})
</script>

<template>
  <footer class="site-foot">
    <div class="wrap">
      <div class="foot-grid">
        <div class="foot-brand">
          <img
            class="foot-ico"
            :src="publicUrl('/brand/app-icon.png')"
            alt=""
            width="22"
            height="22"
          />
          <div>
            <p class="foot-name">{{ copy.app.name }}</p>
            <p class="foot-sub">{{ copy.app.subtitle }}</p>
          </div>
        </div>

        <nav class="foot-col" :aria-label="copy.footer.siteNavAria">
          <p class="micro col-head">{{ copy.footer.siteNav }}</p>
          <RouterLink :to="{ name: 'home' }" class="flnk">{{ copy.nav.home }}</RouterLink>
          <RouterLink :to="{ name: 'download' }" class="flnk">{{ copy.nav.download }}</RouterLink>
          <RouterLink :to="{ name: 'changelog' }" class="flnk">{{ copy.nav.changelog }}</RouterLink>
          <RouterLink :to="{ name: 'github' }" class="flnk">{{ copy.nav.github }}</RouterLink>
          <a class="flnk" :href="copy.docsSite.url" rel="noopener">{{ copy.nav.docs }} ↗</a>
        </nav>

        <nav class="foot-col" :aria-label="copy.footer.externalAria">
          <p class="micro col-head">{{ copy.footer.external }}</p>
          <a class="flnk" :href="DESKTOP_URL" rel="noopener">{{ copy.footer.desktopInstaller }} ↗</a>
          <a class="flnk" :href="REPO_URL" rel="noopener">{{ copy.footer.repository }} ↗</a>
          <a class="flnk" :href="copy.web.lines[0].url" rel="noopener">
            {{ copy.download.webTitle }} ↗
          </a>
          <button type="button" class="flnk thanks-flnk" @click="thanksOpen = true">
            {{ copy.thanks.title }}
          </button>
        </nav>
      </div>

      <div class="foot-note">
        <div class="foot-note-copy">
          <p class="foot-note-title">{{ copy.footer.noteTitle }}</p>
          <p class="foot-note-desc">{{ copy.footer.noteDesc }}</p>
        </div>
        <div class="foot-note-cmd">
          <span class="foot-note-os">{{ noteOsLabel }}</span>
          <code class="note-command">{{ noteCommand }}</code>
          <button type="button" class="note-copy" @click="copyNoteCommand('foot')">
            {{ copyLabel('foot') }}
          </button>
        </div>
      </div>

      <div class="foot-base">
        <p class="foot-legal micro">
          {{ copy.footer.license }} {{ copy.footer.notice }}
        </p>
        <p class="foot-sign micro">© 2026 c1201y · {{ copy.app.name }} · {{ copy.app.meta }}</p>
      </div>
    </div>

    <Transition name="note-pop">
      <aside v-if="showNotePopup" class="note-popup" role="complementary" :aria-label="copy.footer.noteTitle">
        <button type="button" class="note-popup-close" :aria-label="copy.footer.noteClose" :title="copy.footer.noteCloseHint" @click="closeNotePopup">×</button>
        <p class="note-popup-title">{{ copy.footer.noteTitle }}</p>
        <p class="note-popup-desc">{{ copy.footer.notePopupDesc }}</p>
        <div class="note-popup-cmd">
          <span class="foot-note-os">{{ noteOsLabel }}</span>
          <code class="note-command">{{ noteCommand }}</code>
          <button type="button" class="note-copy" @click="copyNoteCommand('popup')">
            {{ copyLabel('popup') }}
          </button>
        </div>
      </aside>
    </Transition>
  </footer>

  <ThanksModal v-model:open="thanksOpen" />
</template>

<style scoped>
.site-foot {
  background: var(--paper);
  border-top: 1px solid var(--line);
  margin-top: 72px;
  padding: 32px 0 24px;
}

.foot-grid {
  display: grid;
  grid-template-columns: 1.6fr 1fr 1fr;
  gap: 28px;
}

.foot-brand {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.foot-ico {
  width: 22px;
  height: 22px;
  border-radius: 6px;
  display: block;
  margin-top: 1px;
}

.foot-name {
  font-size: 14.5px;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.foot-sub {
  font-size: 12px;
  color: var(--ink-2);
  margin-top: 2px;
}

.col-head {
  color: var(--ink);
  margin-bottom: 8px;
}

.flnk {
  display: block;
  font-size: 12.5px;
  color: var(--ink-2);
  padding: 3px 0;
  transition: color var(--dur) linear;
}

.flnk:hover {
  color: var(--accent-text);
}

.thanks-flnk {
  border: 0;
  background: none;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}

.foot-base {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px 24px;
  flex-wrap: wrap;
  margin-top: 26px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
  color: var(--ink-3);
}

.foot-legal {
  color: var(--ink-3);
  font-weight: 400;
}

.foot-sign {
  color: var(--ink-3);
  font-weight: 400;
}

.foot-note {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px 20px;
  flex-wrap: wrap;
  margin-top: 26px;
  padding: 14px 16px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  background: var(--surface-2);
}

.foot-note-copy {
  flex: 1 1 360px;
  min-width: 0;
}

.foot-note-title {
  font-size: 13px;
  font-weight: 700;
  color: var(--ink);
}

.foot-note-desc {
  margin-top: 3px;
  font-size: 12px;
  line-height: 1.65;
  color: var(--ink-2);
  overflow-wrap: anywhere;
}

.foot-note-cmd {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  min-width: 0;
  max-width: 100%;
}

.foot-note-os {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.5;
  color: var(--ink-3);
  white-space: nowrap;
}

.note-command {
  max-width: 100%;
  padding: 6px 9px;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
  background: var(--paper);
  color: var(--ink);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  line-height: 1.5;
  white-space: nowrap;
  overflow-x: auto;
}

.note-copy {
  height: 32px;
  padding: 0 12px;
  border: 1px solid var(--accent-strong);
  border-radius: var(--radius-s);
  background: var(--accent);
  color: var(--accent-ink);
  font-size: 12.5px;
  font-weight: 600;
  white-space: nowrap;
  transition: background var(--dur) linear, border-color var(--dur) linear;
}

.note-copy:hover {
  background: var(--accent-strong);
  border-color: var(--accent-strong);
}

.note-popup {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 1200;
  width: min(420px, calc(100vw - 32px));
  padding: 14px 16px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-l);
  background: var(--surface);
  box-shadow: var(--shadow-2);
}

.note-popup-close {
  position: absolute;
  top: 8px;
  right: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  font-size: 18px;
  line-height: 1;
  color: var(--ink-3);
}

.note-popup-close:hover {
  background: var(--surface-2);
  color: var(--ink);
}

.note-popup-title {
  padding-right: 28px;
  font-size: 13px;
  font-weight: 700;
  color: var(--ink);
}

.note-popup-desc {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.65;
  color: var(--ink-2);
}

.note-popup-cmd {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 10px;
}

.note-pop-enter-active,
.note-pop-leave-active {
  transition: opacity 220ms ease, transform 220ms var(--ease-out);
}

.note-pop-enter-from,
.note-pop-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

@media (max-width: 720px) {
  .note-popup {
    display: none;
  }

  .foot-note {
    align-items: flex-start;
    flex-direction: column;
  }

  .foot-note-copy {
    flex: 0 0 auto;
  }

  .foot-note-cmd {
    width: 100%;
  }

  .site-foot {
    margin-top: 52px;
    padding: 26px 0 20px;
  }

  .foot-grid {
    grid-template-columns: 1fr 1fr;
    gap: 18px 20px;
  }

  .foot-brand {
    grid-column: 1 / -1;
  }

  .foot-base {
    margin-top: 20px;
    padding-top: 12px;
    flex-direction: column;
    gap: 4px;
  }
}

@media (max-width: 480px) {
  .foot-note .note-command {
    flex: 1 1 100%;
    white-space: normal;
    overflow-wrap: anywhere;
    word-break: break-all;
  }
}
</style>
