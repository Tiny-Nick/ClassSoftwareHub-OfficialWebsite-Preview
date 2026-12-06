/* public/ 里的资源按构建 base 解析：站点既可能部署在域名根，也可能在子路径（GitHub Pages 项目页）。
   单文件构建会在页面里注入 __CSH_ASSETS__ 映射，把同一张图只存一份。 */
type InlineAssets = Record<string, string>

export function publicUrl(path: string): string {
  const inline = (globalThis as { __CSH_ASSETS__?: InlineAssets }).__CSH_ASSETS__?.[path]
  if (inline) return inline
  /* 兼容外部地址与已内联的 data:，不能再拼 base */
  if (/^(data:|https?:\/\/)/.test(path)) return path
  return `${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`
}
