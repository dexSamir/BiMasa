import {drawingSchema} from '../../../packages/game-cizgi/src/drawing';
import { z } from 'zod';
import { prompts } from '../../../packages/i18n/src/prompts';
import {
  avatars, avatarStyleOptions, challengeCategories, challengeEmojis, chatBubbleStyles, chatThemePatterns, chatThemePresets,
  gameIds, languages, playStyles, profileBadges, profileBanners, profileTones, tableReactions,
} from '../../../packages/shared/src/index';

const sid = z.string().uuid();
const roomCode = z.string().trim().toUpperCase().regex(/^[A-Z2-9]{6}$/);
export const challengePreviewSchema = z.object({code: roomCode, roomId: sid});
const text = z.string().trim().min(1).max(400);
const promptId = z.number().int().min(0).max(prompts.length - 1);
const color = z.enum(['red', 'yellow', 'green', 'blue']);
const challengeAnswer = {type: z.literal('challenge.answer'), matchId: sid, challengeId: sid};
const drawingStep = z.number().int().nonnegative();
const options = {
  cizgiPace:z.enum(['relaxed','normal','quick']).optional(),
  cizgiMode:z.enum(['chain','score']).optional(),
  cizgiTarget:z.union([z.literal(50),z.literal(100),z.literal(150)]).optional(),
  goygoyMode:z.enum(['cards','writing']).optional(),
  stacking: z.boolean().optional(),
  circularSequences: z.boolean().optional(),
  sevenZero: z.boolean().optional(),
  game: z.enum(gameIds),
  mode: z.enum(['duel', 'trio', 'classic', 'teams']),
  capacity: z.number().int().min(2).max(10).optional(),
  chat: z.boolean(),
  challenges: z.boolean().optional(),
  language: z.enum(languages),
  length: z.enum(['quick', 'standard', 'extended']).optional(),
  beginner: z.boolean().optional(),
  kelime: z.strictObject({mode:z.enum(['classic','party']).optional(),lives:z.number().int().min(1).max(5), turnSeconds:z.union([z.literal(5),z.literal(10),z.literal(15),z.literal(20),z.literal(30)]), difficulty:z.enum(['easy','medium','hard','mixed'])}).optional(),
};
const gameAction = z.union([
  z.strictObject({type:z.literal('cizgi.text'),text:z.string().trim().min(1).max(160),step:z.number().int().min(0).max(9)}),
  z.strictObject({type:z.literal('cizgi.drawing'),drawing:drawingSchema,step:drawingStep}),
  z.strictObject({type:z.literal('cizgi.choose'),choice:z.union([z.literal(0),z.literal(1)]),step:drawingStep}),
  z.strictObject({type:z.literal('cizgi.guess'),text:z.string().trim().min(1).max(80),step:drawingStep}),
  z.strictObject({type:z.literal('cizgi.revealReady'),ready:z.boolean()}),
  z.strictObject({type:z.literal('cizgi.consent'),allowed:z.boolean()}),
  z.strictObject({type:z.literal('cizgi.react'),chain:z.number().int().min(0).max(9),reaction:z.enum(['😂','❤️','👏'])}),
  z.object({type:z.literal('goygoy.caption'),text:z.string().trim().min(1).max(160)}),
  z.object({type:z.literal('kelime.answer'), text:z.string().trim().min(1).max(120)}),
  z.object({type:z.literal('kelime.skip')}),
  z.object({type:z.literal('kelime.jury'),approve:z.boolean()}),
  z.object({type:z.literal('kelime.predict'),tier:z.enum(['common','uncommon','rare','legendary'])}),
  z.object({type: z.literal('play'), id: z.string().min(1).max(64), color: color.optional(), declare: z.boolean().optional()}),
  z.object({type: z.literal('chooseColor'), color}),
  z.object({type: z.literal('chooseSwap'), player: sid}),
  z.object({type: z.enum(['draw', 'pass', 'declare', 'catch', 'accept', 'challenge', 'take', 'indicator'])}),
  z.object({type: z.enum(['discard', 'finish']), id: z.string().min(1).max(64)}),
  z.object({type: z.literal('goygoy.submit'), card: z.string().min(1).max(64)}),
  z.object({type: z.literal('goygoy.favorite'), entry: z.string().regex(/^r[1-7]-[1-8]$/).nullable()}),
  z.object({type: z.literal('goygoy.vote'), ratings: z.array(z.object({
    entry: z.string().regex(/^r[1-7]-[1-8]$/),
    rating: z.number().int().min(1).max(5).nullable(),
  })).max(8)}),
  z.object({type: z.literal('goygoy.ready'), ready:z.boolean().optional()}),
]);

export const commandSchema = z.union([
  z.strictObject({type:z.literal('cizgi.draft'),roomId:sid,matchId:sid,revision:z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),action:z.union([
    z.strictObject({type:z.literal('cizgi.text'),text:z.string().trim().max(160),step:z.number().int().min(0).max(9)}),
    z.strictObject({type:z.literal('cizgi.drawing'),drawing:drawingSchema,step:drawingStep}),
  ])}),
  z.object({type: z.enum(['queue.join', 'room.create', 'room.practice', 'room.challenge']), ...options}),
  z.object({type: z.literal('queue.practice'), keepSearching: z.boolean()}),
  z.object({type: z.enum(['queue.resume', 'queue.standard'])}),
  z.object({type: z.literal('room.public.join'), roomId: sid}),
  z.object({type: z.literal('room.settings'), roomId: sid, revision:z.number().int().nonnegative(), options:z.strictObject(options)}),
  z.object({type:z.enum(['room.ready','room.rematch','room.next','room.continue']),ready:z.boolean().optional()}),
  z.object({type: z.enum(['queue.cancel', 'room.leave', 'room.start', 'room.bot.add', 'room.bot.fill', 'chat.typing', 'prompt.dismiss', 'prompt.clear', 'room.requeue', 'room.stay'])}),
  z.object({type: z.literal('room.switch'), game: z.enum(gameIds), stay: z.boolean().optional(), poll: z.number().int().positive().optional()}),
  z.strictObject({type:z.literal('cizgi.report'),chain:z.number().int().min(0).max(9),step:drawingStep}),
  z.object({type: z.literal('goygoy.report'), card: z.string().regex(/^[a-z0-9-]{1,64}$/)}),
  z.object({type: z.enum(['room.challenges', 'friend.activity']), enabled: z.boolean()}),
  z.object({type: z.literal('room.spectators'), roomId: sid, enabled: z.boolean()}),
  z.object({type: z.literal('room.bot.remove'), bot: sid}),
  z.object({type: z.literal('room.join'), code: roomCode, viaLink: z.boolean().optional(), inviteRoom: sid.optional(), directChallenge: z.boolean().optional()}),
  z.object({type: z.literal('game.action'), roomId: sid, version: z.number().int().nonnegative(), actionId: sid, action: gameAction}),
  z.object({type: z.literal('chat.send'), text, replyTo: sid.optional(), prompt: promptId.optional()}),
  z.object({type: z.literal('chat.react'), message: sid, reaction: z.enum(['👏', '💚', '😄', '✨'])}),
  z.object({type: z.literal('social.react'), player: sid, reaction: z.enum(tableReactions)}),
  z.object({type: z.enum(['social.follow', 'social.unfollow']), player: sid}),
  z.object({type: z.literal('social.notification.read'), notification: sid}),
  z.object({type: z.enum(['social.like', 'friend.request', 'friend.accept', 'friend.remove', 'social.block', 'social.mute', 'dm.hide', 'friend.invite', 'revenge.nominate']), player: sid}),
  z.object({type: z.literal('dm.react'), player: sid, message: sid, reaction: z.enum(['👏', '💚', '😄', '✨'])}),
  z.object({type: z.literal('dm.receipts'), enabled:z.boolean()}),
  z.object({type: z.literal('dm.delivered'), player:sid, message:sid}),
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
  z.object({type: z.literal('analytics'), name: z.enum(['landing_visit', 'game_selected', 'invitation_shared', 'pwa_install_accepted', 'first_match_started', 'first_match_completed'])}),
]);

export const visitSchema = z.union([z.object({returning: z.boolean()}), z.object({event:z.enum(['game_selected', 'quick_play_clicked'])})]);
export const guestSchema = z.object({adult: z.literal(true), auth: z.enum(['link', 'login']).optional()});
const hexColor = z.string().regex(/^#[a-f\d]{6}$/i);
export const chatThemeSchema = z.strictObject({
  preset: z.enum(chatThemePresets),
  background: hexColor.optional(),
  incoming: hexColor.optional(),
  outgoing: hexColor.optional(),
  accent: hexColor.optional(),
  pattern: z.enum(chatThemePatterns).optional(),
  bubble: z.enum(chatBubbleStyles).optional(),
});
const profileDetails = z.object({
  bio: z.string().trim().max(160),
  interests: z.array(z.string().trim().min(1).max(24)).max(6),
  preferredLanguages: z.array(z.enum(languages)).max(languages.length),
  favorites: z.array(z.enum(gameIds)).max(gameIds.length),
  playStyle: z.enum(playStyles).optional(),
  tone: z.enum(profileTones),
  share: z.boolean(),
  showFollowCounts: z.boolean().optional(),
  banner: z.enum(profileBanners).optional(),
  badge: z.enum(profileBadges).optional(),
  weeklyRanking: z.boolean().optional(),
});
export const profileSchema = z.object({
  nickname: z.string().trim().min(2).max(24).regex(/^[\p{L}\p{M}\p{N}]+(?:[ _.-][\p{L}\p{M}\p{N}]+)*$/u),
  recentAllowed: z.boolean().optional(),
  avatar: z.enum(avatars),
  avatarStyle: z.strictObject({
    background: z.enum(avatarStyleOptions.background).optional(),
    pattern: z.enum(avatarStyleOptions.pattern).optional(),
    expression: z.enum(avatarStyleOptions.expression).optional(),
    accessory: z.enum(avatarStyleOptions.accessory).optional(),
    frame: z.enum(avatarStyleOptions.frame).optional(),
  }).optional(),
  language: z.enum(languages),
  details: profileDetails.optional(),
});
