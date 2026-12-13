<script setup lang="ts">
import { RouterLink } from 'vue-router'

import { copy } from '../content/copy'
import { publicUrl } from '../utils/assets'

const DESKTOP_URL = 'https://github.com/c1201y/ClassSoftwareHub-Desktop/releases'
const REPO_URL = 'https://github.com/c1201y/ClassSoftwareHub'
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
        </nav>
      </div>

      <div class="foot-base">
        <p class="foot-legal micro">
          {{ copy.footer.license }} {{ copy.footer.notice }}
        </p>
        <p class="foot-sign micro">© 2026 c1201y · {{ copy.app.name }} · {{ copy.app.meta }}</p>
      </div>
    </div>
  </footer>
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

@media (max-width: 720px) {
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
</style>
