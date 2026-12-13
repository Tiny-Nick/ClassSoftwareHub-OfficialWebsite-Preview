<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

import { copy } from '../content/copy'

const DOC_PATHS: Record<string, string> = {
  overview: 'doc/overview',
  web: 'doc/guide/web',
  desktop: 'doc/guide/desktop',
  win7: 'doc/guide/win7',
  win10: 'doc/guide/win10',
  faq: 'doc/guide/faq',
  'basic-settings': 'faq/basic-settings',
  'ipc-url': 'faq/ipc-url-faq',
  'startup-issues': 'faq/startup-issues',
  admin: 'doc/guide/admin',
  troubleshooting: 'doc/guide/troubleshooting',
  download: 'download',
  'appendix-api': 'doc/appendix/api',
  'appendix-config': 'doc/appendix/config',
  'appendix-glossary': 'doc/appendix/glossary',
  'appendix-models': 'doc/appendix/models',
  'appendix-scripts': 'doc/appendix/scripts',
  'dev-index': 'dev/index',
  'dev-architecture': 'dev/architecture',
  'dev-api': 'dev/api',
  'dev-build': 'dev/build',
  'dev-cicd': 'dev/cicd',
  'dev-config': 'dev/config',
  'dev-contribute': 'dev/contribute',
  'dev-desktop': 'dev/desktop',
  'dev-requirements': 'dev/requirements',
  'dev-security': 'dev/security',
  'dev-stack': 'dev/stack',
  'dev-web': 'dev/web',
  'dev-win7': 'dev/win7',
  team: 'team',
  friends: 'friends',
}

function docsUrl(raw?: string | string[]): string {
  const key = (Array.isArray(raw) ? raw.join('/') : raw ?? '')
    .replace(/\.md$/, '')
    .replace(/\.html$/, '')
  if (!key) return copy.docsSite.url
  /* 优先按旧短名匹配；旧完整路径仅接受文档站真实存在的三个目录 */
  const path = DOC_PATHS[key] ?? (/^(doc|dev|faq)\//.test(key) ? key : '')
  if (!path) return copy.docsSite.url
  const href = path.endsWith('/')
    ? path
    : path.endsWith('/index')
      ? path.replace(/\/index$/, '/')
      : `${path}.html`
  return `${copy.docsSite.url}${href}`
}

const route = useRoute()
const target = computed(() => docsUrl(route.params.doc))
</script>

<template>
  <section class="moved" v-reveal>
    <p class="micro eyebrow">{{ copy.nav.docs }}</p>
    <h1 class="title">{{ copy.docsSite.movedTitle }}</h1>
    <p class="note">{{ copy.docsSite.movedNote }}</p>
    <p class="note-sub">{{ copy.docsSite.unavailableNote }}</p>
    <div class="actions">
      <a class="btn-solid" :href="target" rel="noopener">
        {{ copy.docsSite.action }}<span class="arr" aria-hidden="true">↗</span>
      </a>
      <RouterLink :to="{ name: 'home' }" class="btn-ghost">
        {{ copy.docsSite.backHome }}
      </RouterLink>
    </div>
  </section>
</template>

<style scoped>
.moved {
  max-width: 640px;
  padding: 96px 0 0;
}

.eyebrow {
  letter-spacing: 0.08em;
  color: var(--ink-3);
  margin-bottom: 14px;
}

.title {
  font-size: var(--fs-h1);
  line-height: 1.15;
  letter-spacing: -0.02em;
  margin-bottom: 18px;
}

.note {
  font-size: var(--fs-lead);
  line-height: 1.85;
  color: var(--ink-2);
  margin-bottom: 14px;
}

/* 跨域探测不可行，只能给静态提示，字号与正文区分开 */
.note-sub {
  font-size: 12.5px;
  line-height: 1.75;
  color: var(--ink-3);
  margin-bottom: 30px;
  max-width: 56ch;
}

.actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.btn-solid {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  background: var(--accent);
  color: var(--accent-ink);
  font-size: 14.5px;
  font-weight: 600;
  padding: 11px 24px;
  border-radius: 999px;
  transition:
    background-color var(--dur) linear,
    transform 200ms var(--ease-out),
    box-shadow 200ms var(--ease-out);
}

.btn-solid:hover {
  background: var(--accent-strong);
  transform: translateY(-1px);
  box-shadow: var(--shadow-1);
}

.btn-ghost {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 14.5px;
  font-weight: 600;
  padding: 11px 22px;
  border-radius: 999px;
  border: 1px solid var(--line-strong);
  color: var(--ink);
  transition:
    border-color var(--dur) linear,
    background-color var(--dur) linear;
}

.btn-ghost:hover {
  border-color: var(--accent-text);
  background: var(--surface-2);
}

.arr {
  transition: transform var(--dur) linear;
}

.btn-solid:hover .arr {
  transform: translateX(3px);
}

@media (max-width: 720px) {
  .moved {
    padding-top: 56px;
  }
}
</style>
