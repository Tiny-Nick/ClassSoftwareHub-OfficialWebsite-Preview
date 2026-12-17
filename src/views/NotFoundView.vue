<script setup lang="ts">
import { RouterLink } from 'vue-router'

import { copy } from '../content/copy'
</script>

<template>
  <section class="nf" v-reveal>
    <p class="micro eyebrow">{{ copy.notFound.eyebrow }}</p>
    <h1 class="title">{{ copy.notFound.title }}</h1>
    <p class="note">{{ copy.notFound.note }}</p>
    <div class="actions">
      <RouterLink :to="{ name: 'home' }" class="btn-solid">{{ copy.notFound.home }}</RouterLink>
      <RouterLink :to="{ name: 'download' }" class="btn-ghost">
        {{ copy.notFound.download }}
      </RouterLink>
    </div>
  </section>
</template>

<style scoped>
.nf {
  max-width: 640px;
  margin-top: 64px;
  padding: 40px 36px 36px;
}

.eyebrow {
  letter-spacing: 0.08em;
  color: var(--ink-3);
  margin-bottom: 14px;
  font-variant-numeric: tabular-nums;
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
  margin-bottom: 32px;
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
  background: var(--accent);
  color: var(--accent-ink);
  font-size: 14.5px;
  font-weight: 600;
  padding: 11px 24px;
  border-radius: 999px;
  transition: background-color var(--dur) linear;
}

.btn-solid:hover {
  background: var(--accent-strong);
}

.btn-ghost {
  display: inline-flex;
  align-items: center;
  font-size: 14.5px;
  font-weight: 600;
  padding: 11px 22px;
  border-radius: 999px;
  border: 1px solid var(--line-strong);
  transition:
    border-color var(--dur) linear,
    background-color var(--dur) linear;
}

.btn-ghost:hover {
  border-color: var(--accent-text);
  background: var(--surface-2);
}

@media (max-width: 720px) {
  .nf {
    margin-top: 44px;
    padding: 28px 22px 24px;
  }
}
</style>
