/* 设备识别：仅用于下载页把最可能的安装包排到最前并加标注。
   UA 可伪造，且 Windows ARM64 上的浏览器通常上报 x64，
   故只在能确定时给出结论，其余一律按未知处理，页面照常展示全部平台。 */
export type DevicePlatform = 'win-x64' | 'win-arm64' | 'android' | 'unknown'

export function detectPlatform(): DevicePlatform {
  if (typeof navigator === 'undefined') return 'unknown'
  const ua = navigator.userAgent ?? ''
  if (/android/i.test(ua)) return 'android'
  const uaData = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData
  const isWindows = /windows/i.test(ua) || uaData?.platform === 'Windows'
  if (!isWindows) return 'unknown'
  /* ARM64 设备上报的 UA 多为 WOW64/x64，这里只在明确标注 ARM 时归为 ARM 版 */
  return /arm64|aarch64/i.test(ua) ? 'win-arm64' : 'win-x64'
}
