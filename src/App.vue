<script setup lang="ts">
import { RouterView } from 'vue-router'

import AnnouncementBar from './components/AnnouncementBar.vue'
import CursorTrail from './components/CursorTrail.vue'
import SiteFooter from './components/SiteFooter.vue'
import SiteHeader from './components/SiteHeader.vue'
import { usePageMeta } from './composables/usePageMeta'

usePageMeta()
</script>

<template>
  <CursorTrail />
  <SiteHeader />
  <AnnouncementBar />
  <main class="wrap">
    <RouterView />
  </main>
  <SiteFooter />
</template>
