<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { copy } from '../content/copy'
import { loadAnnouncements, type Announcement, type AnnouncementType } from '../utils/announcements'

const DISMISS_KEY = 'csh-site-ann-dismissed'
const MAX_VISIBLE = 3

const announcements = ref<Announcement[]>([])
const dismissed = ref<Set<string>>(readDismissed())

function readDismissed(): Set<string> {
  try {
    const list = JSON.parse(localStorage.getItem(DISMISS_KEY) || '[]')
    return new Set(Array.isArray(list) ? list.slice(-50).map(String) : [])
  } catch {
    return new Set()
  }
}

function saveDismissed(): void {
  try {
    localStorage.setItem(DISMISS_KEY, JSON.stringify(Array.from(dismissed.value).slice(-50)))
  } catch {
    /* 无痕模式下仅本次生效 */
  }
}

const visible = computed(() =>
  announcements.value
    .filter((item) => item.closable === false || !dismissed.value.has(item.key))
    .slice(0, MAX_VISIBLE),
)

const labelOf = (type: AnnouncementType): string =>
  type === 'success' ? copy.announcements.typeSuccess : type === 'info' ? copy.announcements.typeInfo : copy.announcements.typeNotice

function dismiss(item: Announcement): void {
  dismissed.value.add(item.key)
  saveDismissed()
}

onMounted(() => {
  void loadAnnouncements()
    .then((list) => {
      announcements.value = list
    })
    .catch(() => {
      /* 公告是增强内容，接口不可达时不显示任何东西 */
    })
})
</script>

<template>
  <section v-if="visible.length" class="ann-list" aria-live="polite">
    <div v-for="item in visible" :key="item.key" class="ann" :class="`is-${item.type}`">
      <span class="ann-badge" aria-hidden="true"></span>
      <div class="ann-copy">
        <strong v-if="item.title" class="ann-title">{{ item.title }}</strong>
        <span class="ann-text">{{ item.content }}</span>
      </div>
      <span class="ann-tag">{{ labelOf(item.type) }}</span>
      <button
        v-if="item.closable !== false"
        type="button"
        class="ann-close"
        :aria-label="copy.announcements.dismiss"
        :title="copy.announcements.dismiss"
        @click="dismiss(item)"
      >
        <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true">
          <path d="M1 1l10 10M11 1L1 11" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
        </svg>
      </button>
    </div>
  </section>
</template>

<style scoped>
.ann-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: var(--page-max);
  margin: 0 auto;
  padding: 0 var(--gutter);
}

.ann {
  --ann-color: var(--accent-text);
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 9px 10px 9px 14px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-left: 3px solid var(--ann-color);
  border-radius: var(--radius-m);
}

.ann.is-info {
  --ann-color: #b7791f;
}

.ann.is-success {
  --ann-color: #0e8a6e;
}

.ann-badge {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--ann-color);
}

.ann-copy {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  flex: 1;
}

.ann-title {
  color: var(--ink);
  font-size: var(--fs-small);
  font-weight: 700;
  line-height: 1.5;
}

.ann-text {
  color: var(--ink-2);
  font-size: var(--fs-micro);
  line-height: 1.7;
  overflow-wrap: anywhere;
}

.ann-tag {
  flex: none;
  color: var(--ink-3);
  font-size: 11px;
  letter-spacing: 0.04em;
}

.ann-close {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  background: transparent;
  color: var(--ink-2);
  cursor: pointer;
  transition: color var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out);
}

.ann-close:hover {
  color: var(--ink);
  border-color: var(--ink-3);
}

@media (max-width: 640px) {
  .ann-tag {
    display: none;
  }
}
</style>
