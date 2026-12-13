import {currentGames} from './game-availability'
import { cizgiScoreTargets, defaultKelimeSettings, goygoyMaxPlayers, goygoyMinPlayers, languages, seatCount, type GameId, type Language, type QueueOptions } from '@bimasa/shared'

const lastGameKey = 'bimasa.quickGame'

function chatLanguage(): Language {
  const candidates = [localStorage.getItem('bimasa.language'), ...navigator.languages.map(value => value.split('-')[0]?.toLowerCase())]
  return candidates.flatMap(candidate => languages.filter(language => language === candidate))[0] ?? 'tr'
}

export function quickOptions(game?: GameId, setupLanguage?: Language): QueueOptions {
  const gameIds=currentGames();
  const lastGame=localStorage.getItem(lastGameKey);
  const selected = (game&&gameIds.includes(game)?game:undefined) ?? gameIds.find(id=>id===lastGame) ?? 'renk'
  const defaults: QueueOptions = {
    game: selected, ...(selected === 'kelime' && {kelime:defaultKelimeSettings}), mode: selected === 'renk' || selected === 'kelime' ? 'duel' : selected === 'goygoy' ? 'trio' : 'classic',
    language: setupLanguage ?? chatLanguage(), chat: true, length: selected === 'kelime' || setupLanguage && selected !== 'goygoy' ? 'quick' : 'standard',
  }
  return parseSavedOptions(localStorage.getItem(`bimasa.quickOptions.${selected}`) ?? 'null',selected) ?? defaults
}

/** Shared validation for submitted preferences and tab-local unfinished setup. */
export function parseSavedOptions(value:string,selected:GameId):QueueOptions|undefined {
  try {
    const saved = JSON.parse(value) as QueueOptions | null
    if (saved && (saved.goygoyMode===undefined || selected==='goygoy'&&['cards','writing'].includes(saved.goygoyMode)) && saved.game === selected && Object.hasOwn(seatCount, saved.mode) &&
        (selected !== 'kelime' || saved.mode !== 'teams' && (saved.kelime?.mode === undefined || ['classic','party'].includes(saved.kelime.mode)) && (saved.kelime?.mode !== 'party' || (saved.capacity ?? seatCount[saved.mode])>=3) && (!saved.kelime || Number.isInteger(saved.kelime.lives) && saved.kelime.lives >= 1 && saved.kelime.lives <= 5 && [5,10,15,20,30].includes(saved.kelime.turnSeconds) && ['easy','medium','hard','mixed'].includes(saved.kelime.difficulty))) &&
        (selected !== 'cizgi' || !saved.beginner && ['trio','classic'].includes(saved.mode) && (!saved.cizgiPace || ['relaxed','normal','quick'].includes(saved.cizgiPace))) &&
        (saved.cizgiMode === undefined || selected==='cizgi' && ['chain','score'].includes(saved.cizgiMode)) &&
        (saved.cizgiTarget === undefined || selected==='cizgi' && saved.cizgiMode==='score' && cizgiScoreTargets.includes(saved.cizgiTarget)) &&
        (selected !== 'okey' || saved.mode === 'classic' || saved.mode === 'teams') &&
        languages.includes(saved.language) && typeof saved.chat === 'boolean' &&
        (saved.length === 'quick' || saved.length === 'standard' || selected === 'goygoy' && saved.length === 'extended') &&
        (saved.beginner === undefined || typeof saved.beginner === 'boolean') &&
        (saved.sevenZero === undefined || typeof saved.sevenZero === 'boolean' && (selected === 'renk' || !saved.sevenZero))) {
      const capacity = saved.capacity ?? seatCount[saved.mode]
      if (Number.isInteger(capacity) && capacity >= 2 && capacity <= 10 &&
          (selected !== 'cizgi' || capacity>=3) &&
          (selected !== 'goygoy' || capacity >= goygoyMinPlayers && capacity <= goygoyMaxPlayers &&
            (saved.mode === 'trio' || saved.mode === 'classic') && !saved.beginner) &&
          ((selected !== 'okey' && saved.mode !== 'teams') || capacity === 4)) return saved
    }
  } catch { /* An invalid browser preference falls back to the defaults. */ }
  return undefined
}

export function rememberQuickOptions(options: QueueOptions) {
  localStorage.setItem(lastGameKey, options.game)
  localStorage.setItem(`bimasa.quickOptions.${options.game}`, JSON.stringify(options))
}
