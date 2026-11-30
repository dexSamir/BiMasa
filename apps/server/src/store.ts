import {existsSync, readFileSync} from 'node:fs';
import {mkdir, rename, writeFile} from 'node:fs/promises';
import { dirname } from 'node:path';
import type { Room } from './rooms';
import type { MatchProgress } from './retention';
import type {SurveyAnswers} from './beta-feedback';
import type { Message, PlayerStatistics, Profile, ProfileDetails } from '../../../packages/shared/src/index';

export type Report = {
  id: string;
  reporter: string;
  player: string;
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
export type SocialData = {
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
  requests: Record<string, string[]>;
  recent: Record<string, string[]>;
  dm: Record<string, Message[]>;
  dmRead: Record<string, number>;
  dmMuted?: Record<string, true>;
  dmHidden: Record<string, number>;
  reports: Report[];
  suspensions: Record<string, Suspension>;
  moderatorSessions: Record<string, ModeratorSession>;
  moderationActions: Array<{report:string; player:string; action:string; time:number; operator?:string; note?:string}>;
  analytics: AnalyticsEvent[];
  lastHumanPlayDay?: Record<string, number>;
  verifiedSocialProfiles?: Record<string, true>;
  betaFeedback?: Array<
    {kind: 'feedback' | 'bug'; text: string; time: number} |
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

  constructor(private readonly path?: string, initial?: Partial<SocialData>) {
    const previous: Partial<SocialData> = initial ?? (path && existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {});
    this.data = { ...empty(), ...previous };
    for (const [sender, recipients] of Object.entries(this.data.requests)) {
      for (const recipient of recipients) this.indexRequest(sender, recipient);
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
