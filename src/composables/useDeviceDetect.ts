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
