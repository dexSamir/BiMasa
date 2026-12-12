import { useMemo, useSyncExternalStore, type CSSProperties } from 'react'
import { chatBubbleStyles, chatThemePatterns, chatThemePresets, type ChatTheme, type Profile } from '@bimasa/shared'
import './chat-theme.css'

type Colors = readonly [background: string, incoming: string, outgoing: string, accent: string]
const palettes: Record<ChatTheme['preset'], {dark: Colors; light: Colors}> = {
  bimasa: {dark:['#12271c', '#283b2d', '#c2ec9b', '#c2ec9b'], light:['#f5f2e8', '#ebe9dd', '#31543c', '#31543c']},
  night: {dark:['#141b2b', '#232e46', '#30466f', '#9fc1ff'], light:['#edf1fa', '#ffffff', '#dce7ff', '#385ca0']},
  lavender: {dark:['#211b2c', '#332942', '#503a64', '#dbc0f3'], light:['#f5effb', '#fffcff', '#eadcfa', '#71458c']},
  sunset: {dark:['#281d1a', '#3b2c29', '#654139', '#ffc297'], light:['#fff1e7', '#fffcf8', '#ffded0', '#994e3b']},
  ocean: {dark:['#102427', '#1d383d', '#285162', '#9ce1df'], light:['#eaf6f3', '#fbffff', '#c7e8ee', '#25616c']},
  coffee: {dark:['#251e18', '#392d24', '#574131', '#e9c299'], light:['#f7f1e6', '#fffdfa', '#eddccb', '#78563b']},
  cherry: {dark:['#291c24', '#422c39', '#633449', '#f6b0c5'], light:['#fff0f4', '#fffbfd', '#f4d4e1', '#974761']},
  minimal: {dark:['#18191a', '#292c2d', '#434648', '#dadcde'], light:['#f1f2f2', '#ffffff', '#e0e4e5', '#485457']},
}
const defaultTheme: ChatTheme = {preset:'bimasa'}
const isHex = (color: unknown): color is string => typeof color === 'string' && /^#[a-f\d]{6}$/i.test(color)
export const themeColorFields = ['background', 'incoming', 'outgoing', 'accent'] as const

function luminance(color: string) {
  const channels = [1, 3, 5].map(index => {
    const channel = Number.parseInt(color.slice(index, index + 2), 16) / 255
    return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4
  })
  return .2126 * channels[0]! + .7152 * channels[1]! + .0722 * channels[2]!
}

function readableInk(color: string) {
  const value = luminance(color)
  return (value + .05) / .05 >= 1.05 / (value + .05) ? '#000000' : '#FFFFFF'
}

export function themeColors(theme: ChatTheme, mode: 'dark' | 'light'): Colors {
  const defaults = (palettes[theme.preset] ?? palettes.bimasa)[mode]
  return [
    isHex(theme.background) ? theme.background : defaults[0],
    isHex(theme.incoming) ? theme.incoming : defaults[1],
    isHex(theme.outgoing) ? theme.outgoing : defaults[2],
    isHex(theme.accent) ? theme.accent : defaults[3],
  ]
}

export function chatThemeStyle(theme = defaultTheme): CSSProperties & Record<`--chat-${string}`, string> {
  const style: CSSProperties & Record<`--chat-${string}`, string> = {}
  for (const mode of ['dark', 'light'] as const) {
    const [background, incoming, outgoing, accent] = themeColors(theme, mode)
    Object.assign(style, {
      [`--chat-${mode}-bg`]: background,
      [`--chat-${mode}-text`]: readableInk(background),
      [`--chat-${mode}-in-bg`]: incoming,
      [`--chat-${mode}-in-text`]: readableInk(incoming),
      [`--chat-${mode}-out-bg`]: outgoing,
      [`--chat-${mode}-out-text`]: readableInk(outgoing),
      [`--chat-${mode}-accent`]: accent,
    })
  }
  return style
}

const storageEvent = 'bimasa:chat-theme'
const storageKey = (id: string) => `bimasa.chat-theme.${id}`

function subscribe(callback: () => void) {
  window.addEventListener(storageEvent, callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener(storageEvent, callback)
    window.removeEventListener('storage', callback)
  }
}

function localTheme(value: string | null): ChatTheme | undefined {
  if (!value) return
  try {
    const parsed = JSON.parse(value) as Partial<ChatTheme> | null
    if (parsed && parsed.preset && chatThemePresets.includes(parsed.preset)) {
      const theme: ChatTheme = {preset:parsed.preset}
      for (const field of themeColorFields) {
        if (isHex(parsed[field])) theme[field] = parsed[field]
      }
      if (parsed.pattern && chatThemePatterns.includes(parsed.pattern)) theme.pattern = parsed.pattern
      if (parsed.bubble && chatBubbleStyles.includes(parsed.bubble)) theme.bubble = parsed.bubble
      return theme
    }
  } catch { /* Discard invalid local settings. */ }
}

export function useChatTheme(profile: Pick<Profile, 'id' | 'chatTheme'>) {
  const stored = useSyncExternalStore(subscribe, () => localStorage.getItem(storageKey(profile.id)), () => null)
  return useMemo(() => localTheme(stored) ?? profile.chatTheme ?? defaultTheme, [profile.chatTheme, stored])
}

export function setLocalChatTheme(id: string, theme?: ChatTheme) {
  if (theme) localStorage.setItem(storageKey(id), JSON.stringify(theme))
  else localStorage.removeItem(storageKey(id))
  window.dispatchEvent(new Event(storageEvent))
}
