import { goygoyMaxPlayers, goygoyMinPlayers, languages, seatCount, type GameId, type Language, type QueueOptions } from '@bimasa/shared'

const lastGameKey = 'bimasa.quickGame'

function chatLanguage(): Language {
  const candidates = [localStorage.getItem('bimasa.language'), ...navigator.languages.map(value => value.split('-')[0]?.toLowerCase())]
  return candidates.flatMap(candidate => languages.filter(language => language === candidate))[0] ?? 'tr'
}

export function quickOptions(game?: GameId, setupLanguage?: Language): QueueOptions {
  const selected = game ?? (localStorage.getItem(lastGameKey) === 'okey' ? 'okey' : 'renk')
  const defaults: QueueOptions = {
    game: selected, mode: selected === 'renk' ? 'duel' : selected === 'goygoy' ? 'trio' : 'classic',
    language: setupLanguage ?? chatLanguage(), chat: true, length: setupLanguage && selected !== 'goygoy' ? 'quick' : 'standard',
  }
  try {
    const saved = JSON.parse(localStorage.getItem(`bimasa.quickOptions.${selected}`) ?? 'null') as QueueOptions | null
    if (saved && saved.game === selected && Object.hasOwn(seatCount, saved.mode) &&
        (selected !== 'okey' || saved.mode === 'classic' || saved.mode === 'teams') &&
        languages.includes(saved.language) && typeof saved.chat === 'boolean' &&
        (saved.length === 'quick' || saved.length === 'standard' || selected === 'goygoy' && saved.length === 'extended') &&
        (saved.beginner === undefined || typeof saved.beginner === 'boolean')) {
      const capacity = saved.capacity ?? seatCount[saved.mode]
      if (Number.isInteger(capacity) && capacity >= 2 && capacity <= 10 &&
          (selected !== 'goygoy' || capacity >= goygoyMinPlayers && capacity <= goygoyMaxPlayers &&
            (saved.mode === 'trio' || saved.mode === 'classic') && !saved.beginner) &&
          ((selected !== 'okey' && saved.mode !== 'teams') || capacity === 4)) return saved
    }
  } catch { /* An invalid browser preference falls back to the defaults. */ }
  return defaults
}

export function rememberQuickOptions(options: QueueOptions) {
  localStorage.setItem(lastGameKey, options.game)
  localStorage.setItem(`bimasa.quickOptions.${options.game}`, JSON.stringify(options))
}
