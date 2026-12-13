import { createRouter, createWebHashHistory } from 'vue-router'

import HomeView from './views/HomeView.vue'

/* 首页同步加载，其余页面按需拉取：首屏 JS 更小，切换页面时才下载对应视图。 */
const DownloadView = () => import('./views/DownloadView.vue')
const GithubView = () => import('./views/GithubView.vue')
const DocsMovedView = () => import('./views/DocsMovedView.vue')
const ChangelogView = () => import('./views/ChangelogView.vue')
const NotFoundView = () => import('./views/NotFoundView.vue')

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
