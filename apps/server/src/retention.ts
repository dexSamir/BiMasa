import {gameIds, type ActivityView, type DailyTask, type GameResult, type MatchStatistics, type PlayerStatistics, type RecentMatchStats} from '../../../packages/shared/src/index';
import type {Room} from './rooms';
import type {SocialData} from './store';

export type MatchProgress = {
  completedDay?: number;
  currentWeek: {start: number; games: PlayerStatistics};
  summary: RecentMatchStats;
};

const dayMs = 86_400_000;
const tasks: readonly DailyTask[] = ['renk', 'okey', 'friend', 'human'];
const istanbul = new Intl.DateTimeFormat('en-CA', {
  timeZone:'Europe/Istanbul', year:'numeric', month:'numeric', day:'numeric',
  hour:'numeric', minute:'numeric', second:'numeric', hourCycle:'h23',
});

export function activityCalendar(time: number) {
  const parts = Object.fromEntries(istanbul.formatToParts(time).map(part => [part.type, Number(part.value)]));
  const midnight = Date.UTC(parts.year!, parts.month! - 1, parts.day!);
  const elapsed = (parts.hour! * 3_600 + parts.minute! * 60 + parts.second!) * 1_000 + (time % 1_000);
  const day = midnight / dayMs;
  const week = day - ((day + 3) % 7 + 7) % 7;
  return {day, week, resetAt:time - elapsed + dayMs, task:tasks[((day % tasks.length) + tasks.length) % tasks.length]!};
}

export function recordMatchProgress(data: SocialData, room: Room, result: GameResult, time: number) {
  const {day, week, task} = activityCalendar(time);
  const statistics = data.statistics ??= {};
  const progress = data.matchProgress ??= {};
  for (const seat of room.players) {
    const id = seat.id;
    const won = result.winners.includes(id);
    const partyDraw=room.game==='kelime'&&room.kelime?.mode==='party'&&result.reason==='draw';
    const outcome = room.game==='cizgi'&&room.cizgiMode!=='score'?'completed':partyDraw || result.winners.length === 0 ? 'draw' : won ? 'win' : 'loss';
    const hasFriend = room.players.some(other => other.id !== id && mutualFriend(data, id, other.id));
    const lifetime = statistics[id] ??= {};
    const previousMatches = totals(lifetime).played;
    addResult(lifetime, room.game, outcome);
    const previousSummary = progress[id]?.summary;
    const player = progress[id] ??= {
      currentWeek:{start:week, games:{}},
      summary:{since:time, friendMatches:0, rematches:0, lastMatch:{game:room.game, result:outcome, time}},
    };
    if (player.currentWeek.start !== week) player.currentWeek = {start:week, games:{}};
    if(room.game!=='cizgi') addResult(player.currentWeek.games, room.game, outcome);
    if (hasFriend) player.summary.friendMatches++;
    if (room.match?.rematch) player.summary.rematches++;
    const streak = previousSummary?.winningStreak;
    if(outcome!=='completed') player.summary.winningStreak = outcome !== 'win' ? {count:0, exact:true}
      : streak ? {count:streak.count + 1, exact:streak.exact}
        : previousSummary?.lastMatch.result === 'win' ? {count:2, exact:false}
          : {count:1, exact:previousMatches === 0 || previousSummary !== undefined};
    player.summary.lastMatch = {game:room.game, result:outcome, time};
    if (task === room.game || task === 'human' || task === 'friend' && hasFriend) player.completedDay = day;
  }
}

function addResult(games: PlayerStatistics, game: Room['game'], outcome: RecentMatchStats['lastMatch']['result']) {
  const total = games[game] ??= {played:0,wins:0};
  total.played++;
  if (outcome === 'win') total.wins++;
  else if (outcome === 'draw') total.draws = (total.draws ?? 0) + 1;
  else if(outcome==='loss') total.losses = (total.losses ?? 0) + 1;
}

export function mutualFriend(data: SocialData, first: string, second: string) {
  return Boolean(data.friends[first]?.includes(second) && data.friends[second]?.includes(first) &&
    !data.blocks[first]?.includes(second) && !data.blocks[second]?.includes(first));
}

function optedIn(data: SocialData, id: string) {
  const profile = data.profileDetails?.[id];
  return Boolean(profile?.share && profile.weeklyRanking);
}

function totals(games: PlayerStatistics): MatchStatistics {
  return gameIds.reduce((total, game) => ({
    played:total.played + (games[game]?.played ?? 0), wins:total.wins + (games[game]?.wins ?? 0),
  }), {played:0,wins:0});
}

export function activityView(data: SocialData, time: number, viewer?: string): ActivityView {
  const {day, week, resetAt, task} = activityCalendar(time);
  const enabled = viewer !== undefined && optedIn(data, viewer);
  const rows: ActivityView['weekly']['rows'] = [];
  if (enabled) {
    const visible = new Set([viewer, ...(data.friends[viewer] ?? []).filter(other => mutualFriend(data, viewer, other) && optedIn(data, other))]);
    for (const id of visible) {
      const profile = data.profiles[id];
      const result = data.matchProgress?.[id]?.currentWeek;
      if (!profile || result?.start !== week) continue;
      const {nickname, avatar, avatarStyle} = profile;
      rows.push({player:{id,nickname,avatar,avatarStyle}, stats:totals(result.games), games:result.games, self:id === viewer});
    }
    rows.sort((a,b) => b.stats.wins - a.stats.wins || b.stats.played - a.stats.played || a.player.id.localeCompare(b.player.id));
  }
  return {
    serverNow:time,
    daily:{task, resetAt, completed:viewer !== undefined && data.matchProgress?.[viewer]?.completedDay === day},
    weekly:{start:resetAt - (day - week + 1) * dayMs, enabled, rows},
  };
}
