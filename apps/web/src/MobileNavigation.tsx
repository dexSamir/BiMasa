import { useEffect } from 'react'
import { Gamepad2, Rows2, UserRound, UsersRound } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Navigation } from './ui/Reading'
import './mobile-navigation.css'

export type MainDestination = 'games' | 'tables' | 'friends' | 'profile'
export const tablesDestination = '/?view=masalar#canli-masalar'

export function MobileNavigation({ active, unreadLabel, openFriends, openProfile }: {
  active?: MainDestination
  unreadLabel?: string
  openFriends: () => void
  openProfile: () => void
}) {
  const { t } = useTranslation()
  const reduce = useReducedMotion()
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const root = document.documentElement
    const narrow = matchMedia('(max-width: 863px)')
    function sync() {
      if (!viewport) return
      const editor = document.activeElement?.matches('input:not([type=checkbox]):not([type=radio]), textarea, [contenteditable=true]')
      const keyboard = narrow.matches && (window.innerHeight - viewport.height > 120) && Boolean(editor)
      root.classList.toggle('main-keyboard-open', keyboard)
      root.style.setProperty('--main-viewport', `${viewport.height}px`)
      root.style.setProperty('--main-viewport-top', `${viewport.offsetTop}px`)
    }
    sync()
    viewport.addEventListener('resize', sync)
    viewport.addEventListener('scroll', sync)
    window.addEventListener('resize', sync)
    document.addEventListener('focusin', sync)
    return () => {
      viewport.removeEventListener('resize', sync)
      viewport.removeEventListener('scroll', sync)
      window.removeEventListener('resize', sync)
      document.removeEventListener('focusin', sync)
      root.classList.remove('main-keyboard-open')
      root.style.removeProperty('--main-viewport')
      root.style.removeProperty('--main-viewport-top')
    }
  }, [])

  const tabs = [
    { id:'games', label:'games', icon:Gamepad2, to:'/' },
    { id:'tables', label:'discoveryTablesTab', icon:Rows2, to:tablesDestination },
    { id:'friends', label:'friends', icon:UsersRound, action:openFriends },
    { id:'profile', label:'profile', icon:UserRound, action:openProfile },
  ] as const
  return <Navigation className="mobile-main-nav" label={t('mainNavigation')}>
    {tabs.map(({ id, label, icon: Icon, ...tab }) => {
      const selected = id === active
      const content = <>
        {selected && <motion.span aria-hidden="true" className="mobile-main-selected" layoutId="mobile-main-selected" transition={{duration:reduce ? 0 : .16}}/>}
        <Icon size={21} aria-hidden="true"/><span>{t(label)}</span>
        {id === 'friends' && unreadLabel && <i aria-hidden="true" className="mobile-main-unread"/>}
      </>
      return 'to' in tab
        ? <Link key={id} to={tab.to} aria-current={selected ? 'page' : undefined}>{content}</Link>
        : <button key={id} type="button" onClick={tab.action} aria-description={id === 'friends' ? unreadLabel : undefined} aria-current={selected ? 'page' : undefined}>{content}</button>
    })}
  </Navigation>
}
