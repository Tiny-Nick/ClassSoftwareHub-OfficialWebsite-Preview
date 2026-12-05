import { createRouter, createWebHashHistory } from 'vue-router'

import ChangelogView from './views/ChangelogView.vue'
import DocsMovedView from './views/DocsMovedView.vue'
import DownloadView from './views/DownloadView.vue'
import GithubView from './views/GithubView.vue'
import HomeView from './views/HomeView.vue'

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/download', name: 'download', component: DownloadView },
    { path: '/github', name: 'github', component: GithubView },
    /* 文档正文已迁至独立文档站：保留旧 hash 路径，落到迁移页并按页给出跳转 */
    { path: '/docs/:doc*', name: 'docs', component: DocsMovedView },
    { path: '/changelog', name: 'changelog', component: ChangelogView },
    { path: '/:pathMatch(.*)*', redirect: { name: 'home' } },
  ],
  scrollBehavior: () => ({ top: 0 }),
})
