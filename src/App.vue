<script setup lang="ts">
import { RouterView } from 'vue-router'

import SiteFooter from './components/SiteFooter.vue'
import SiteHeader from './components/SiteHeader.vue'
import { usePageMeta } from './composables/usePageMeta'

usePageMeta()
</script>

<template>
  <SiteHeader />
  <main class="wrap">
    <RouterView />
  </main>
  <SiteFooter />
</template>
