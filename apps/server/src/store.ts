import {existsSync, readFileSync} from 'node:fs';
import {mkdir, rename, writeFile} from 'node:fs/promises';
import { dirname } from 'node:path';
import type { Room } from './rooms';
import type { MatchProgress } from './retention';
import type {SurveyAnswers} from './beta-feedback';
import type {DailyKelimeData} from './daily-kelime';
import type {PushData} from './push';
import type {KelimeAnswerFeedback} from './kelime-telemetry';
import type {RarityStatistics} from '../../../packages/game-kelime/src/rarity';
import type { Message, PlayerStatistics, Profile, ProfileDetails, PublicProfileSettings } from '../../../packages/shared/src/index';

export type Report = {
  id: string;
  reporter: string;
  player: string;
  contentId?: string;
  reason: string;
  created: number;
  evidence: Pick<Message, 'id' | 'text' | 'time'> | null;
  resolved?: number;
  context?: Array<Pick<Message, 'id' | 'text' | 'time'>>;
  assigned?: string;
  severity?: 'standard' | 'high' | 'urgent';
  escalated?: boolean;
};
export type Suspension = { until: number | null; reason: string; created: number };
export type AnalyticsEvent = { name: string; time: number; match?: string };
export type PlayerSession = {player:string; created:number; expires:number; providerSession?:string};
export type ModeratorSession = {id:string; operator:string; fingerprint:string; created:number; expires:number};
type Follow = {active: boolean; lastNotified: number};
type StoredFollowNotification = {id: string; follower: string; time: number; read: boolean};
export type SocialData = {
  dailyKelime?:DailyKelimeData;
  publicProfiles?:Record<string,PublicProfileSettings>;
  usernameClaims?:Record<string,string|null>;
  push?:PushData;
  kelimeRarityStatistics?:RarityStatistics;
  kelimeAnswerFeedback?:KelimeAnswerFeedback;
  profiles: Record<string, Profile>;
  profileDetails?: Record<string, ProfileDetails>;
  statistics?: Record<string, PlayerStatistics>;
  matchProgress?: Record<string, MatchProgress>;
  playerSessions: Record<string, PlayerSession>;
  legacySessionsDisabled: Record<string, boolean>;
  revokedProviderSessions: Record<string, boolean>;
  deletedProviderUsers: Record<string, boolean>;
  authUsers: Record<string, string>;
  rooms: Room[];
  blocks: Record<string, string[]>;
  friends: Record<string, string[]>;
  follows?: Record<string, Record<string, Follow>>;
  followNotifications?: Record<string, StoredFollowNotification[]>;
  requests: Record<string, string[]>;
  recent: Record<string, string[]>;
  dm: Record<string, Message[]>;
  dmRead: Record<string, number>;
  dmDelivered?: Record<string, number>;
  dmReadReceipts?: Record<string, number>;
  dmReceiptsDisabled?: Record<string, true>;
  dmMuted?: Record<string, true>;
  friendActivity?: Record<string, true>;
  dmHidden: Record<string, number>;
  reports: Report[];
  suspensions: Record<string, Suspension>;
  moderatorSessions: Record<string, ModeratorSession>;
  moderationActions: Array<{report:string; player:string; action:string; time:number; operator?:string; note?:string}>;
  analytics: AnalyticsEvent[];
  lastHumanPlayDay?: Record<string, number>;
  verifiedSocialProfiles?: Record<string, true>;
  betaFeedback?: Array<
    {kind: 'feedback' | 'bug'; text: string; time: number; receipt?: string} |
    {kind: 'survey'; answers: SurveyAnswers; text?: string; time: number; receipt: string}
  >;
};

function empty(): SocialData {
  return {
    profiles: {}, playerSessions: {}, legacySessionsDisabled: {}, revokedProviderSessions: {}, deletedProviderUsers: {}, authUsers: {}, rooms: [], blocks: {}, friends: {}, requests: {}, recent: {}, dm: {}, dmRead: {},
    dmHidden: {}, reports: [], suspensions: {}, moderatorSessions: {}, moderationActions: [], analytics: [],
  };
}

export class Store {
  readonly data: SocialData;
  private readonly incomingRequests = new Map<string, Set<string>>();
  private readonly followers = new Map<string, Set<string>>();

  constructor(private readonly path?: string, initial?: Partial<SocialData>) {
    const previous: Partial<SocialData> = initial ?? (path && existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {});
    this.data = { ...empty(), ...previous };
    for (const [sender, recipients] of Object.entries(this.data.requests)) {
      for (const recipient of recipients) this.indexRequest(sender, recipient);
    }
    for (const [actor, follows] of Object.entries(this.data.follows ?? {})) {
      for (const [target, follow] of Object.entries(follows)) {
        if (follow.active) this.indexFollow(actor, target, true);
      }
    }
  }

  followerCount(player: string) {
    return this.followers.get(player)?.size ?? 0;
  }

  setFollow(actor: string, target: string, follow?: Follow) {
    const all = this.data.follows ??= {};
    const follows = all[actor] ??= {};
    if (follow) follows[target] = follow;
    else delete follows[target];
    if (!Object.keys(follows).length) delete all[actor];
    this.indexFollow(actor, target, follow?.active ?? false);
  }

  private indexFollow(actor: string, target: string, active: boolean) {
    const followers = this.followers.get(target) ?? new Set<string>();
    if (active) followers.add(actor);
    else followers.delete(actor);
    if (followers.size) this.followers.set(target, followers);
    else this.followers.delete(target);
  }

  clearFollows(player: string) {
    for (const target of Object.keys(this.data.follows?.[player] ?? {})) this.setFollow(player, target);
    for (const [actor, follows] of Object.entries(this.data.follows ?? {})) {
      if (follows[player]) this.setFollow(actor, player);
    }
    const notifications = this.data.followNotifications;
    if (!notifications) return;
    delete notifications[player];
    for (const [recipient, notices] of Object.entries(notifications)) {
      const remaining = notices.filter(notice => notice.follower !== player);
      if (remaining.length) notifications[recipient] = remaining;
      else delete notifications[recipient];
    }
  }

  requestSenders(player: string): ReadonlySet<string> | undefined {
    return this.incomingRequests.get(player);
  }

  private indexRequest(sender: string, recipient: string) {
    const senders = this.incomingRequests.get(recipient) ?? new Set<string>();
    senders.add(sender);
    this.incomingRequests.set(recipient, senders);
  }

  replaceRequests(sender: string, recipients: string[]) {
    for (const recipient of this.data.requests[sender] ?? []) {
      const senders = this.incomingRequests.get(recipient);
      senders?.delete(sender);
      if (!senders?.size) this.incomingRequests.delete(recipient);
    }
    if (recipients.length) this.data.requests[sender] = recipients;
    else delete this.data.requests[sender];
    for (const recipient of recipients) this.indexRequest(sender, recipient);
  }

  clearRequests(player: string) {
    const senders = [...(this.incomingRequests.get(player) ?? [])];
    this.replaceRequests(player, []);
    for (const sender of senders) {
      this.replaceRequests(sender, (this.data.requests[sender] ?? []).filter(recipient => recipient !== player));
    }
  }

  track(name: string, time: number, match?: string) {
    this.data.analytics.push({name, time, match});
    if (this.data.analytics.length > 10_000) this.data.analytics.splice(0, this.data.analytics.length - 10_000);
  }

  async save() {
    if (!this.path) return;
    await mkdir(dirname(this.path), { recursive: true, mode: 0o700 });
    const temporary = `${this.path}.tmp`;
    await writeFile(temporary, JSON.stringify(this.data), { mode: 0o600 });
    await rename(temporary, this.path);
  }
}
