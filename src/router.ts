import { createRouter, createWebHashHistory } from 'vue-router'

import ChangelogView from './views/ChangelogView.vue'
import DocsMovedView from './views/DocsMovedView.vue'
import DownloadView from './views/DownloadView.vue'
import GithubView from './views/GithubView.vue'
import HomeView from './views/HomeView.vue'
import NotFoundView from './views/NotFoundView.vue'

/* meta.pageKey 对应 copy.meta.pages 里的标题与描述，由 App.vue 统一写入 */
export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView, meta: { pageKey: 'home' } },
    { path: '/download', name: 'download', component: DownloadView, meta: { pageKey: 'download' } },
    { path: '/github', name: 'github', component: GithubView, meta: { pageKey: 'github' } },
    /* 文档正文已迁至独立文档站：保留旧 hash 路径，落到迁移页并按页给出跳转 */
    { path: '/docs/:doc*', name: 'docs', component: DocsMovedView, meta: { pageKey: 'docs' } },
    {
      path: '/changelog',
      name: 'changelog',
      component: ChangelogView,
      meta: { pageKey: 'changelog' },
    },
    /* 未知路径给 404 页，不再静默跳回首页 */
    {
      path: '/:pathMatch(.*)*',
      name: 'notFound',
      component: NotFoundView,
      meta: { pageKey: 'notFound' },
    },
  ],
  scrollBehavior: () => ({ top: 0 }),
})
