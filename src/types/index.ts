export type CurrencyCode = "USD" | "EUR" | "UAH";

export type VideoFormat = "long" | "shorts";

export type ActiveTab =
  | "folder"
  | "files"
  | "overview"
  | "channels"
  | "income"
  | "videos"
  | "snapshots"
  | "calculator"
  | "agents";

export type ProjectCategory =
  | "youtube"
  | "agency"
  | "course"
  | "ecommerce"
  | "media"
  | "other";

export type ProjectLevel = "start" | "growth" | "pro" | "scale";

export type ProjectStatus = "active" | "paused" | "planned";

export type IncomePeriod = "monthly" | "weekly" | "one_time";

export interface Channel {
  id: string;
  ownerId: string;
  name: string;
  handle: string;
  niche: string;
  currency: CurrencyCode;
  subscribers: number;
  totalViews: number;
  monthlyViews: number;
  watchHours: number;
  videoCount: number;
  rpm: number;
  cpm: number;
  ctr: number;
  avgRetentionSec: number;
  sponsorIncome: number;
  membershipIncome: number;
  isMonetized: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Snapshot {
  id: string;
  ownerId: string;
  channelId: string;
  date: string;
  subscribers: number;
  views: number;
  watchHours: number;
  adRevenue: number;
  sponsorRevenue: number;
  note: string;
  createdAt?: unknown;
}

export interface VideoEntry {
  id: string;
  ownerId: string;
  channelId: string;
  title: string;
  publishedAt: string;
  format: VideoFormat;
  views: number;
  likes: number;
  comments: number;
  ctr: number;
  estimatedRevenue: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Project {
  id: string;
  ownerId: string;
  name: string;
  folder: string;
  category: ProjectCategory;
  level: ProjectLevel;
  status: ProjectStatus;
  peopleCount: number;
  audienceCount: number;
  assignedAgents: number;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface IncomeStream {
  id: string;
  ownerId: string;
  name: string;
  category: string;
  projectName: string;
  amount: number;
  currency: CurrencyCode;
  period: IncomePeriod;
  date: string;
  note: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChannelInput {
  name: string;
  handle: string;
  niche: string;
  currency: CurrencyCode;
  subscribers: number;
  totalViews: number;
  monthlyViews: number;
  watchHours: number;
  videoCount: number;
  rpm: number;
  cpm: number;
  ctr: number;
  avgRetentionSec: number;
  sponsorIncome: number;
  membershipIncome: number;
  isMonetized: boolean;
}

export interface SnapshotInput {
  date: string;
  subscribers: number;
  views: number;
  watchHours: number;
  adRevenue: number;
  sponsorRevenue: number;
  note: string;
}

export interface VideoInput {
  title: string;
  publishedAt: string;
  format: VideoFormat;
  views: number;
  likes: number;
  comments: number;
  ctr: number;
  estimatedRevenue: number;
}

export interface ProjectInput {
  name: string;
  folder: string;
  category: ProjectCategory;
  level: ProjectLevel;
  status: ProjectStatus;
  peopleCount: number;
  audienceCount: number;
  assignedAgents: number;
  notes: string;
}

export interface IncomeStreamInput {
  name: string;
  category: string;
  projectName: string;
  amount: number;
  currency: CurrencyCode;
  period: IncomePeriod;
  date: string;
  note: string;
}

export type AgentSectorId =
  | "analytics"
  | "engineering"
  | "research"
  | "communications"
  | "security"
  | "operations";

export type AgentStatus =
  | "disconnected"
  | "connecting"
  | "connected"
  | "busy"
  | "error";

export interface AgentNode {
  id: string;
  index: number;
  name: string;
  sectorId: AgentSectorId;
  role: string;
  systemInstruction: string;
  status: AgentStatus;
  x: number;
  y: number;
}

export type AgentRunKind =
  | "gemini_mission"
  | "youtube_sync"
  | "audit_snapshot"
  | "rates_sync";

export interface AgentRun {
  id: string;
  ownerId: string;
  agentId: string;
  agentName: string;
  sector: string;
  kind: AgentRunKind;
  status: "completed" | "error";
  prompt: string;
  output: string;
  durationMs: number;
  createdAt?: { seconds?: number; nanoseconds?: number } | unknown;
}

export interface AgentRunInput {
  agentId: string;
  agentName: string;
  sector: string;
  kind: AgentRunKind;
  status: "completed" | "error";
  prompt: string;
  output: string;
  durationMs: number;
}

export interface LiveRatesInfo {
  uahPerUsd: number;
  uahPerEur: number;
  eurPerUsd: number;
  exchangeDate: string;
  source: string;
  fetchedAt: string;
}

export interface ServerHealthInfo {
  ok: boolean;
  hasApiKey: boolean;
  maxParallelAgents: number;
  serverTime: string;
  features: {
    geminiAi: boolean;
    youtubePublicSync: boolean;
    nbuRates: boolean;
    firestorePersistence: boolean;
  };
}

export interface YouTubeFetchResult {
  ok: true;
  source: "youtube_public";
  fetchedAt: string;
  channel: {
    channelId: string | null;
    name: string;
    handle: string;
    subscribers: number;
    subscribersRaw: string | null;
    videoCount: number;
    totalViews: number;
    recent30dViews: number;
  };
  videos: Array<{
    videoId: string;
    title: string;
    publishedAt: string;
    views: number;
    likes: number;
    url: string;
  }>;
  rssError: string | null;
}
