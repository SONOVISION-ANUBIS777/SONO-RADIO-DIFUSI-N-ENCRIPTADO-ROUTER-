export interface RawTranscriptLine {
  timecode: string; // "MM:SS"
  speaker: string;
  text: string;
}

export interface RawRadioShow {
  show_title: string;
  show_duration: string; // "MM:SS"
  two_sentence_summary: string;
  date_of_generation: string;
  timecoded_transcript: RawTranscriptLine[];
  coverImage?: string; // Added for UI
  audioUrl?: string;   // Added for playback
  notesUrl?: string;   // Added for downloading show notes
}

export interface TranscriptLine {
  start: number;
  end: number;
  text: string;
  speaker: string;
}

export interface RadioShow {
  title: string;
  duration: number;
  summary: string;
  date: string;
  host: string;
  coverImage: string;
  audioUrl: string;
  notesUrl?: string;
  transcript: TranscriptLine[];
  shareId?: string;
  shareUrl?: string;
  isUserGenerated?: boolean;
}

export interface RealRadioStation {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  tags: string[];
  bitrate: number;
  codec: string;
  streamUrl: string;
  homepage?: string;
  favicon?: string;
  votes: number;
  language?: string;
  isCurated?: boolean;
}

export interface YouTubeTrack {
  videoId: string;
  title: string;
  channel: string;
  durationText?: string;
  thumbnail?: string;
}

export type RadioStudioMode = 'sonovision' | 'real_radio' | 'youtube_sim' | 'external_app' | 'podcast';

export interface SimulatedStationPreset {
  id: string;
  name: string;
  frequency: string;
  genre: string;
  mood: string;
  description: string;
  coverImage: string;
  defaultHost: 'Valeria' | 'Sofía' | 'Mateo' | 'Elena';
  defaultEnergy: number;
  sourceUrl?: string;
  defaultTaskBrief?: string;
  tracks: YouTubeTrack[];
}

export interface JevParameters {
  interjectionThreshold: number;
  confidenceGate: number;
  energyTarget: number;
  duckingLevel: number;
  evalCadenceSec: number;
  fallbackSensitivity: number;
}

export interface JevEvaluationResult {
  model: 'gemini-decision-1';
  latencyMs: number;
  totalOutputTokens: 0;
  evaluatedAt: string;
  answers: {
    should_interject: {
      noul: number;
      confidence: number;
      threshold: number;
      passed: boolean;
    };
    speech_intent: {
      choice: string;
      confidence: number;
      probabilities: Record<string, number>;
    };
    vibe_alignment: {
      score: number;
      normalized: number;
      confidence: number;
      topLevelLabel: string;
      probabilities: Record<string, number>;
      targetEnergy: number;
    };
    pacing_action: {
      choice: string;
      confidence: number;
      probabilities: Record<string, number>;
    };
    should_fallback_to_sim: {
      noul: number;
      confidence: number;
      threshold: number;
      passed: boolean;
    };
  };
  resolvedDirective: {
    action: 'keep_playing' | 'duck_and_speak' | 'skip_to_better_fit' | 'switch_to_youtube_sim';
    intent: string;
    reason: string;
  };
}

export interface AnnouncerLogEntry {
  id: string;
  timestamp: string;
  hostName: string;
  hostSlot?: 'primary' | 'secondary';
  apiKeySource?: string;
  usingFallbackPrimaryKey?: boolean;
  intent: string;
  scriptText: string;
  audioDataUrl?: string;
  ttsModel?: string;
  voiceName?: string;
  sampleRateHz?: number;
  usedBrowserTts?: boolean;
  playbackBlocked?: boolean;
}

export interface HostApiKeyStatus {
  primaryConfigured: boolean;
  secondaryConfigured: boolean;
  api3Configured: boolean;
  api4Configured: boolean;
  api5Configured: boolean;
  activeKeyCount: number;
  secondaryEnvVar: string;
}

export interface EncryptedIpWapPacket {
  seq: number;
  timestamp: string;
  stationId: string;
  stationName: string;
  sourceUrl: string;
  algorithm: 'AES-256-GCM';
  keyFingerprint: string;
  ivHex: string;
  authTagHex: string;
  ciphertextB64: string;
  verified?: boolean;
}

export interface NetworkWapEndpoint {
  interfaceName: string;
  family: 'IPv4' | 'IPv6';
  address: string;
  netmask: string;
  cidr: string | null;
  mac: string;
  internal: boolean;
  wapStreamUrl: string;
}

export interface SonovisionNetworkInfo {
  stationName: string;
  sourceLink: string;
  encryption: {
    algorithm: 'AES-256-GCM';
    keyBits: 256;
    keyFingerprint: string;
    transportMode: string;
  };
  interfaces: NetworkWapEndpoint[];
  connectedListeners: number;
  recentPackets: EncryptedIpWapPacket[];
}

export interface SonovisionProbeResult {
  url: string;
  reachable: boolean;
  statusCode: number;
  latencyMs: number;
  requiresBrowserSession: boolean;
  note: string;
}

export interface LiveHostTranscriptItem {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
}

export interface LiveHostToolCallItem {
  id: string;
  name: string;
  args: Record<string, unknown>;
  result: Record<string, unknown>;
  timestamp: string;
}
