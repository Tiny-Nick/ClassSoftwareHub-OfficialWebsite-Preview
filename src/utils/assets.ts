type InlineAssets = Record<string, string>

export function publicUrl(path: string): string {
  const inline = (globalThis as { __CSH_ASSETS__?: InlineAssets }).__CSH_ASSETS__?.[path]
  if (inline) return inline
  /* 兼容外部地址与已内联的 data:，不能再拼 base */
  if (/^(data:|https?:\/\/)/.test(path)) return path
  return `${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`
}
