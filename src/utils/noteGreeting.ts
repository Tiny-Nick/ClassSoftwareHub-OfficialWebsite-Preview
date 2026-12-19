export type DesktopOs = 'windows' | 'macos' | 'linux' | 'other'

export const NOTE_HOST = 'note.classsoftwarehub.cn'
export const WINDOWS_NOTE_CMD = `nslookup -q=TXT ${NOTE_HOST}`
export const UNIX_NOTE_CMD = `dig +short TXT ${NOTE_HOST}`

/**
 * 仅在桌面设备返回系统类型；移动端返回空字符串，用于限制自动弹窗。
 * iPadOS 13+ 可能上报 Macintosh UA，通过触控点数量排除。
 */
export function detectDesktopOs(): DesktopOs | '' {
  if (typeof navigator === 'undefined') return ''
  const ua = navigator.userAgent ?? ''
  const uaData = (navigator as Navigator & { userAgentData?: { platform?: string; mobile?: boolean } }).userAgentData
  if (/android|iphone|ipad|ipod|opera mini|iemobile|mobile|harmonyos/i.test(ua) || uaData?.mobile === true) return ''
  if (/macintosh|mac os x/i.test(ua) && (navigator.maxTouchPoints ?? 0) > 1) return ''
  const platform = uaData?.platform ?? ''
  if (/windows/i.test(ua) || /windows/i.test(platform)) return 'windows'
  if (/macintosh|mac os x/i.test(ua) || /mac/i.test(platform)) return 'macos'
  if (/linux|x11|cros/i.test(ua) || /linux/i.test(platform)) return 'linux'
  return 'other'
}

export function noteCommandFor(os: DesktopOs | ''): string {
  return os === 'macos' || os === 'linux' ? UNIX_NOTE_CMD : WINDOWS_NOTE_CMD
}
