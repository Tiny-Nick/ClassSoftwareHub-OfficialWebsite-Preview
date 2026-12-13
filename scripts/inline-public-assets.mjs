/* 把 dist-single/index.html 引用的 public/ 图片注入为全局映射，并内联 favicon。
   vite-plugin-singlefile 只处理 JS/CSS，不会动 public/ 下的静态文件；
   离线双击打开时这些图片不能依赖旁边的 brand/、shots/ 目录。 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, extname } from 'node:path'

const outDir = process.argv[2] ?? 'dist-single'
const htmlPath = join(outDir, 'index.html')
const publicDir = 'public'

if (!existsSync(htmlPath)) {
  throw new Error(`找不到 ${htmlPath}，请先执行 SINGLEFILE=1 vite build`)
}

const mime = {
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
}

let html = readFileSync(htmlPath, 'utf8')
const assets = {}

/* 只收集模板里实际引用到的资源；未使用的截图不必进包 */
for (const match of html.matchAll(/["'`](\/(?:brand|shots)\/[^"'`]+)["'`]/g)) {
  const path = match[1]
  if (assets[path]) continue
  const file = join(publicDir, path)
  const type = mime[extname(file)]
  if (!type) throw new Error(`未配置 MIME 类型：${file}`)
  assets[path] = `data:${type};base64,${readFileSync(file).toString('base64')}`
}

const mapScript = `<script>window.__CSH_ASSETS__=${JSON.stringify(assets)}</script>`
if (!html.includes('<script type="module"')) throw new Error('index.html 缺少入口模块')
/* 放在入口模块前、charset/meta 之后：经典脚本先执行，模块脚本随后才求值 */
html = html.replace('<script type="module"', `${mapScript}\n<script type="module"`)

const favicon = readFileSync(join(publicDir, 'favicon.ico')).toString('base64')
const faviconNeedle = 'href="./favicon.ico"'
if (!html.includes(faviconNeedle)) throw new Error('未找到 favicon 引用')
html = html.replace(faviconNeedle, `href="data:image/x-icon;base64,${favicon}"`)

const missing = Object.keys(assets).filter((path) => !html.includes(path))
if (missing.length) throw new Error(`资源注入后仍找不到引用：${missing.join(', ')}`)

writeFileSync(htmlPath, html)
console.log(`已注入 ${Object.keys(assets).length} 个资源，输出 ${htmlPath}（${Buffer.byteLength(html)} 字节）`)
