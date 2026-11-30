import { z } from 'zod';
import { prompts } from '../../../packages/i18n/src/prompts';
import { avatars, challengeCategories, challengeEmojis, languages, playStyles, profileTones, tableReactions } from '../../../packages/shared/src/index';

const sid = z.string().uuid();
const text = z.string().trim().min(1).max(400);
const promptId = z.number().int().min(0).max(prompts.length - 1);
const color = z.enum(['red', 'yellow', 'green', 'blue']);
const challengeAnswer = {type: z.literal('challenge.answer'), matchId: sid, challengeId: sid};
const options = {
  game: z.enum(['renk', 'okey']),
  mode: z.enum(['duel', 'trio', 'classic', 'teams']),
  capacity: z.number().int().min(2).max(10).optional(),
  chat: z.boolean(),
  challenges: z.boolean().optional(),
  language: z.enum(languages),
  length: z.enum(['quick', 'standard']).optional(),
};
const gameAction = z.union([
  z.object({type: z.literal('play'), id: z.string().min(1).max(64), color: color.optional(), declare: z.boolean().optional()}),
  z.object({type: z.literal('chooseColor'), color}),
  z.object({type: z.enum(['draw', 'pass', 'declare', 'catch', 'accept', 'challenge', 'take', 'indicator'])}),
  z.object({type: z.enum(['discard', 'finish']), id: z.string().min(1).max(64)}),
]);

export const commandSchema = z.union([
  z.object({type: z.enum(['queue.join', 'room.create', 'room.practice']), ...options}),
  z.object({type: z.enum(['queue.cancel', 'room.leave', 'room.ready', 'room.start', 'room.bot.add', 'room.bot.fill', 'room.rematch', 'room.next', 'chat.typing', 'prompt.dismiss', 'prompt.clear', 'room.continue', 'room.requeue', 'room.stay'])}),
  z.object({type: z.literal('room.switch'), game: z.enum(['renk','okey']), stay: z.boolean().optional(), poll: z.number().int().positive().optional()}),
  z.object({type: z.literal('room.challenges'), enabled: z.boolean()}),
  z.object({type: z.literal('room.spectators'), roomId: sid, enabled: z.boolean()}),
  z.object({type: z.literal('room.bot.remove'), bot: sid}),
  z.object({type: z.literal('room.join'), code: z.string().trim().toUpperCase().regex(/^[A-Z2-9]{6}$/), viaLink: z.boolean().optional(), inviteRoom: sid.optional()}),
  z.object({type: z.literal('game.action'), roomId: sid, version: z.number().int().nonnegative(), actionId: sid, action: gameAction}),
  z.object({type: z.literal('chat.send'), text, replyTo: sid.optional(), prompt: promptId.optional()}),
  z.object({type: z.literal('chat.react'), message: sid, reaction: z.enum(['👏', '💚', '😄', '✨'])}),
  z.object({type: z.literal('social.react'), player: sid, reaction: z.enum(tableReactions)}),
  z.object({type: z.enum(['social.like', 'friend.request', 'friend.accept', 'friend.remove', 'social.block', 'social.mute', 'dm.hide', 'friend.invite', 'revenge.nominate']), player: sid}),
  z.object({type: z.literal('dm.read'), player: sid, message: sid}),
  z.object({type: z.literal('dm.mute'), player: sid, muted: z.boolean()}),
  z.object({type: z.literal('social.report'), player: sid, reason: z.enum(['harassment', 'spam', 'underage', 'other']), message: sid.optional()}),
  z.object({type: z.literal('prompt.choose'), prompt: promptId, kind: z.enum(['icebreaker', 'winner', 'revenge'])}),
  z.object({type: z.literal('challenge.opt'), matchId: sid, participating: z.boolean(), volunteer: z.boolean().optional()}),
  z.object({type: z.literal('challenge.select'), matchId: sid, category: z.enum([...challengeCategories, 'surprise', 'confession', 'thoughtful']), after: sid.optional()}),
  z.object({type: z.enum(['challenge.reroll', 'challenge.skip']), matchId: sid, challengeId: sid}),
  z.strictObject({...challengeAnswer, text}),
  z.strictObject({...challengeAnswer, choice: z.number().int().nonnegative()}),
  z.strictObject({...challengeAnswer, emojis: z.array(z.enum(challengeEmojis)).length(3)}),
  z.object({type: z.literal('award.send'), player: sid, award: z.number().int().min(0).max(3)}),
  z.object({type: z.literal('dm.send'), player: sid, text, replyTo: sid.optional()}),
  z.object({type: z.literal('analytics'), name: z.enum(['landing_visit', 'game_selected'])}),
]);

export const visitSchema = z.union([z.object({returning: z.boolean()}), z.object({event:z.literal('game_selected')})]);
export const guestSchema = z.object({adult: z.literal(true)});
const profileDetails = z.object({
  bio: z.string().trim().max(160),
  interests: z.array(z.string().trim().min(1).max(24)).max(6),
  preferredLanguages: z.array(z.enum(languages)).max(languages.length),
  favorites: z.array(z.enum(['renk', 'okey'])).max(2),
  playStyle: z.enum(playStyles).optional(),
  tone: z.enum(profileTones),
  share: z.boolean(),
  weeklyRanking: z.boolean().optional(),
});
export const profileSchema = z.object({
  nickname: z.string().trim().min(2).max(24).regex(/^[\p{L}\p{M}\p{N}]+(?:[ _.-][\p{L}\p{M}\p{N}]+)*$/u),
  recentAllowed: z.boolean().optional(),
  avatar: z.enum(avatars),
  language: z.enum(languages),
  details: profileDetails.optional(),
});
