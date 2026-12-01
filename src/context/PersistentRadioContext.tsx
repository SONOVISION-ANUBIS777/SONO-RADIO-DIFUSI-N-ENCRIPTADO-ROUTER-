import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AnnouncerLogEntry,
  EncryptedIpWapPacket,
  HostApiKeyStatus,
  JevEvaluationResult,
  JevParameters,
  LiveHostToolCallItem,
  LiveHostTranscriptItem,
  RadioStudioMode,
  RealRadioStation,
  SimulatedStationPreset,
  SonovisionNetworkInfo,
  SonovisionProbeResult,
  YouTubeTrack,
} from '../types';
import {
  DEFAULT_JEV_PARAMETERS,
  SIMULATED_STATION_PRESETS,
  SONORADIO_OFFICIAL_PRESENTATION,
  SONOVISION_DEFAULT_TASK_BRIEF,
  SONOVISION_EXTERNAL_URL,
} from '../radioPresets';
import { YouTubeBackgroundPlayer } from '../components/YouTubeBackgroundPlayer';

function float32ToBase64Pcm16(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const view = new DataView(bytes.buffer, bytes.byteOffset, sampleCount * 2);
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }
  return float32;
}

interface PersistentRadioContextValue {
  mode: RadioStudioMode;
  setMode: React.Dispatch<React.SetStateAction<RadioStudioMode>>;
  switchMode: (nextMode: RadioStudioMode, options?: { keepYoutubePlaying?: boolean }) => void;

  // External App URL
  externalAppUrl: string;
  setExternalAppUrl: React.Dispatch<React.SetStateAction<string>>;
  externalAppInput: string;
  setExternalAppInput: React.Dispatch<React.SetStateAction<string>>;

  // Real Radio
  realStations: RealRadioStation[];
  stationsSource: string;
  stationsLoading: boolean;
  stationsError: string | null;
  stationSearch: string;
  setStationSearch: React.Dispatch<React.SetStateAction<string>>;
  genreFilter: string;
  setGenreFilter: React.Dispatch<React.SetStateAction<string>>;
  countryFilter: string;
  setCountryFilter: React.Dispatch<React.SetStateAction<string>>;
  customStreamUrl: string;
  setCustomStreamUrl: React.Dispatch<React.SetStateAction<string>>;
  activeRealStation: RealRadioStation | null;
  realStreamStatus: 'idle' | 'probing' | 'connecting' | 'playing' | 'buffering' | 'error';
  realStreamError: string | null;
  realStreamLatencyMs: number | null;
  streamErrorCount: number;
  fallbackNotice: string | null;
  setFallbackNotice: React.Dispatch<React.SetStateAction<string | null>>;
  loadRealStations: (overrides?: { query?: string; tag?: string; country?: string }) => Promise<void>;
  connectRealStation: (station: RealRadioStation) => Promise<void>;
  handleConnectCustomUrl: (e: React.FormEvent) => void;

  // YouTube Persistent Background + Simulated Presets
  activePreset: SimulatedStationPreset;
  queue: YouTubeTrack[];
  currentTrackIndex: number;
  setCurrentTrackIndex: React.Dispatch<React.SetStateAction<number>>;
  currentTrack: YouTubeTrack | null;
  nextTrack: YouTubeTrack | null;
  ytIsPlaying: boolean;
  setYtIsPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  ytPlayerState: string;
  ytProgress: { elapsedSec: number; durationSec: number };
  showYtMonitor: boolean;
  setShowYtMonitor: React.Dispatch<React.SetStateAction<boolean>>;
  ytSearchQuery: string;
  setYtSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  ytSearchResults: YouTubeTrack[];
  ytSearching: boolean;
  ytSearchError: string | null;
  selectSimulatedPreset: (
    preset: SimulatedStationPreset,
    autoplay?: boolean,
    targetMode?: 'sonovision' | 'youtube_sim',
  ) => void;
  handleYouTubeSearch: (e: React.FormEvent) => Promise<void>;
  addTrackToQueue: (track: YouTubeTrack, playNow?: boolean) => void;
  removeTrackFromQueue: (idx: number) => void;
  handleNextTrack: () => void;
  activateYouTubeSimulationFallback: (fromStation: RealRadioStation | null, reasonText?: string) => void;

  // AI Locutora & Audio Mixer
  hostName: 'Valeria' | 'Sofía' | 'Mateo' | 'Elena';
  setHostName: React.Dispatch<React.SetStateAction<'Valeria' | 'Sofía' | 'Mateo' | 'Elena'>>;
  broadcastLang: 'es' | 'en';
  setBroadcastLang: React.Dispatch<React.SetStateAction<'es' | 'en'>>;
  masterVolume: number;
  setMasterVolume: React.Dispatch<React.SetStateAction<number>>;
  isMuted: boolean;
  setIsMuted: React.Dispatch<React.SetStateAction<boolean>>;
  isHostSpeaking: boolean;
  isAnnouncingLoading: boolean;
  announcerError: string | null;
  neuralPlaybackNotice: string | null;
  setNeuralPlaybackNotice: React.Dispatch<React.SetStateAction<string | null>>;
  listenerInput: string;
  setListenerInput: React.Dispatch<React.SetStateAction<string>>;
  neuralSpeechInput: string;
  setNeuralSpeechInput: React.Dispatch<React.SetStateAction<string>>;
  neuralVoiceOverride: string;
  setNeuralVoiceOverride: React.Dispatch<React.SetStateAction<string>>;
  neuralStyleOverride: string;
  setNeuralStyleOverride: React.Dispatch<React.SetStateAction<string>>;
  neuralVoiceGain: number;
  setNeuralVoiceGain: React.Dispatch<React.SetStateAction<number>>;
  autoBroadcastNeuralOnTrackChange: boolean;
  setAutoBroadcastNeuralOnTrackChange: React.Dispatch<React.SetStateAction<boolean>>;
  audioOutputDevices: Array<{ deviceId: string; label: string }>;
  selectedAudioOutputId: string;
  audioSinkSupported: boolean;
  neuralAnalyserLevel: number;
  latestNeuralEntry: AnnouncerLogEntry | null;
  announcerLogs: AnnouncerLogEntry[];
  triggerAiAnnouncement: (opts: {
    intent: string;
    listenerMessage?: string;
    fallbackFromStation?: string;
    overridePreset?: SimulatedStationPreset;
    overrideTrack?: YouTubeTrack | null;
    taskBrief?: string;
    sourceLinkUrl?: string;
  }) => Promise<void>;
  speakDirectNeuralText: (
    text: string,
    opts?: { broadcastWap?: boolean },
  ) => Promise<void>;
  stopNeuralSpeech: () => void;
  refreshAudioOutputDevices: () => Promise<void>;
  setAudioOutputDevice: (deviceId: string) => Promise<void>;
  playAnnouncerSpeech: (entry: AnnouncerLogEntry) => void;
  handleSendListenerRequest: (e: React.FormEvent) => Promise<void>;

  // Secondary AI Locutora #2 (api_key_2) & Independent Real Audio Channel B
  hostKeyStatus: HostApiKeyStatus;
  refreshHostKeyStatus: () => Promise<void>;
  coHostName: 'Camila' | 'Sofía' | 'Elena' | 'Mateo' | 'Valeria';
  setCoHostName: React.Dispatch<
    React.SetStateAction<'Camila' | 'Sofía' | 'Elena' | 'Mateo' | 'Valeria'>
  >;
  coHostVoiceOverride: string;
  setCoHostVoiceOverride: React.Dispatch<React.SetStateAction<string>>;
  coHostStyleOverride: string;
  setCoHostStyleOverride: React.Dispatch<React.SetStateAction<string>>;
  coHostVoiceGain: number;
  setCoHostVoiceGain: React.Dispatch<React.SetStateAction<number>>;
  coHostAudioOutputId: string;
  setCoHostAudioDevice: (deviceId: string) => Promise<void>;
  isCoHostSpeaking: boolean;
  isCoHostLoading: boolean;
  coHostError: string | null;
  coHostPlaybackNotice: string | null;
  setCoHostPlaybackNotice: React.Dispatch<React.SetStateAction<string | null>>;
  coHostAnalyserLevel: number;
  coHostSpeechInput: string;
  setCoHostSpeechInput: React.Dispatch<React.SetStateAction<string>>;
  latestCoHostEntry: AnnouncerLogEntry | null;
  dualDialogueLoading: boolean;
  speakDirectCoHostNeuralText: (
    text: string,
    opts?: { broadcastWap?: boolean },
  ) => Promise<void>;
  triggerCoHostAnnouncement: (opts?: {
    intent?: string;
    listenerMessage?: string;
    replyToScript?: string;
  }) => Promise<AnnouncerLogEntry | null>;
  triggerDualHostsBroadcast: (topic?: string) => Promise<void>;
  playCoHostSpeech: (entry: AnnouncerLogEntry) => void;
  stopCoHostSpeech: () => void;
  liveHostSlot: 'primary' | 'secondary';
  setLiveHostSlot: React.Dispatch<React.SetStateAction<'primary' | 'secondary'>>;

  // JEV Decision Engine
  jevParams: JevParameters;
  setJevParams: React.Dispatch<React.SetStateAction<JevParameters>>;
  jevAutopilot: boolean;
  setJevAutopilot: React.Dispatch<React.SetStateAction<boolean>>;
  jevEvaluating: boolean;
  jevResult: JevEvaluationResult | null;
  jevError: string | null;
  runJevEvaluation: (opts: {
    triggerReason:
      | 'periodic_cadence'
      | 'track_transition'
      | 'stream_issue'
      | 'listener_request'
      | 'manual_check';
    listenerMessage?: string;
    executeAction?: boolean;
    overrideMode?: 'real_radio' | 'youtube_sim' | 'sonovision';
    overrideStreamHealth?: 'healthy' | 'buffering' | 'degraded' | 'offline' | 'simulated';
    overrideErrorCount?: number;
    overrideBufferingMs?: number;
  }) => Promise<JevEvaluationResult | null>;

  // Sonovision IP-WAP Relay & Architecture Node
  sonovisionTaskBrief: string;
  setSonovisionTaskBrief: React.Dispatch<React.SetStateAction<string>>;
  sonovisionNetwork: SonovisionNetworkInfo | null;
  sonovisionProbe: SonovisionProbeResult | null;
  sonovisionPackets: EncryptedIpWapPacket[];
  sonovisionSseConnected: boolean;
  packetVerificationStatus: { seq: number; verified: boolean; summary: string } | null;
  refreshSonovisionNetwork: () => Promise<void>;
  probeSonovisionNode: (url?: string) => Promise<void>;
  emitEncryptedWapPacket: (opts?: { eventType?: string; scriptExcerpt?: string }) => Promise<EncryptedIpWapPacket | null>;
  verifyWapPacket: (packet: EncryptedIpWapPacket) => Promise<void>;
  launchSonovisionMission: () => Promise<void>;
  playOfficialSonoradioPresentation: () => Promise<void>;

  // Gemini Live Native Audio + Function Calling (gemini-3.8-live)
  liveSessionStatus: 'disconnected' | 'connecting' | 'connected' | 'error';
  liveSessionError: string | null;
  liveMicEnabled: boolean;
  liveHostSpeaking: boolean;
  liveVoiceLevel: number;
  liveMicLevel: number;
  liveTranscripts: LiveHostTranscriptItem[];
  liveToolCalls: LiveHostToolCallItem[];
  livePromptInput: string;
  setLivePromptInput: React.Dispatch<React.SetStateAction<string>>;
  connectLiveHostSession: (opts?: { enableMic?: boolean }) => Promise<void>;
  disconnectLiveHostSession: () => void;
  toggleLiveMic: () => Promise<void>;
  sendLiveTextTurn: (text: string) => void;

  // Master Transport
  toggleMasterPlay: () => void;
  isCurrentlyPlaying: boolean;
  hasActiveBackgroundAudio: boolean;
}

const PersistentRadioContext = createContext<PersistentRadioContextValue | null>(null);

export const PersistentRadioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const sonovisionPreset = SIMULATED_STATION_PRESETS[0];

  const [mode, setMode] = useState<RadioStudioMode>('sonovision');
  const [externalAppUrl, setExternalAppUrl] = useState(SONOVISION_EXTERNAL_URL);
  const [externalAppInput, setExternalAppInput] = useState(SONOVISION_EXTERNAL_URL);

  // Real Radio
  const [realStations, setRealStations] = useState<RealRadioStation[]>([]);
  const [stationsSource, setStationsSource] = useState<string>('');
  const [stationsLoading, setStationsLoading] = useState(false);
  const [stationsError, setStationsError] = useState<string | null>(null);
  const [stationSearch, setStationSearch] = useState('');
  const [genreFilter, setGenreFilter] = useState('all');
  const [countryFilter, setCountryFilter] = useState('all');
  const [customStreamUrl, setCustomStreamUrl] = useState('');

  const [activeRealStation, setActiveRealStation] = useState<RealRadioStation | null>(null);
  const [realStreamStatus, setRealStreamStatus] = useState<
    'idle' | 'probing' | 'connecting' | 'playing' | 'buffering' | 'error'
  >('idle');
  const [realStreamError, setRealStreamError] = useState<string | null>(null);
  const [realStreamLatencyMs, setRealStreamLatencyMs] = useState<number | null>(null);
  const [streamErrorCount, setStreamErrorCount] = useState(0);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);

  // YouTube Persistent + Simulated Stations (initialized with Radio Web Sonovisión & BFmEpGYVudY)
  const [activePreset, setActivePreset] = useState<SimulatedStationPreset>(sonovisionPreset);
  const [queue, setQueue] = useState<YouTubeTrack[]>(sonovisionPreset.tracks);
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [ytIsPlaying, setYtIsPlaying] = useState(false);
  const [ytPlayerState, setYtPlayerState] = useState<string>('unstarted');
  const [ytProgress, setYtProgress] = useState({ elapsedSec: 0, durationSec: 0 });
  const [showYtMonitor, setShowYtMonitor] = useState(false);

  const [ytSearchQuery, setYtSearchQuery] = useState('');
  const [ytSearchResults, setYtSearchResults] = useState<YouTubeTrack[]>([]);
  const [ytSearching, setYtSearching] = useState(false);
  const [ytSearchError, setYtSearchError] = useState<string | null>(null);

  // AI Locutora & Audio Mixer
  const [hostName, setHostName] = useState<'Valeria' | 'Sofía' | 'Mateo' | 'Elena'>(
    sonovisionPreset.defaultHost,
  );
  const [broadcastLang, setBroadcastLang] = useState<'es' | 'en'>('es');
  const [masterVolume, setMasterVolume] = useState(84);
  const [isMuted, setIsMuted] = useState(false);
  const [isHostSpeaking, setIsHostSpeaking] = useState(false);
  const [isAnnouncingLoading, setIsAnnouncingLoading] = useState(false);
  const [announcerError, setAnnouncerError] = useState<string | null>(null);
  const [neuralPlaybackNotice, setNeuralPlaybackNotice] = useState<string | null>(null);
  const [listenerInput, setListenerInput] = useState('');
  const [neuralSpeechInput, setNeuralSpeechInput] = useState('');
  const [neuralVoiceOverride, setNeuralVoiceOverride] = useState('');
  const [neuralStyleOverride, setNeuralStyleOverride] = useState('');
  const [neuralVoiceGain, setNeuralVoiceGain] = useState(96);
  const [autoBroadcastNeuralOnTrackChange, setAutoBroadcastNeuralOnTrackChange] = useState(true);
  const [audioOutputDevices, setAudioOutputDevices] = useState<
    Array<{ deviceId: string; label: string }>
  >([]);
  const [selectedAudioOutputId, setSelectedAudioOutputId] = useState('default');
  const [neuralAnalyserLevel, setNeuralAnalyserLevel] = useState(0);
  const [latestNeuralEntry, setLatestNeuralEntry] = useState<AnnouncerLogEntry | null>(null);
  const [announcerLogs, setAnnouncerLogs] = useState<AnnouncerLogEntry[]>([]);
  const [lastAnnouncedAtMs, setLastAnnouncedAtMs] = useState<number>(0);

  // Secondary AI Locutora #2 (api_key_2) Independent State
  const [hostKeyStatus, setHostKeyStatus] = useState<HostApiKeyStatus>({
    primaryConfigured: true,
    secondaryConfigured: false,
    secondaryEnvVar: 'api_key_2',
  });
  const [coHostName, setCoHostName] = useState<
    'Camila' | 'Sofía' | 'Elena' | 'Mateo' | 'Valeria'
  >('Camila');
  const [coHostVoiceOverride, setCoHostVoiceOverride] = useState('Leda');
  const [coHostStyleOverride, setCoHostStyleOverride] = useState(
    'Co-locutora analítica y cercana de radio IP-WAP, ritmo ágil en cabina',
  );
  const [coHostVoiceGain, setCoHostVoiceGain] = useState(94);
  const [coHostAudioOutputId, setCoHostAudioOutputId] = useState('default');
  const [isCoHostSpeaking, setIsCoHostSpeaking] = useState(false);
  const [isCoHostLoading, setIsCoHostLoading] = useState(false);
  const [coHostError, setCoHostError] = useState<string | null>(null);
  const [coHostPlaybackNotice, setCoHostPlaybackNotice] = useState<string | null>(null);
  const [coHostAnalyserLevel, setCoHostAnalyserLevel] = useState(0);
  const [coHostSpeechInput, setCoHostSpeechInput] = useState('');
  const [latestCoHostEntry, setLatestCoHostEntry] = useState<AnnouncerLogEntry | null>(null);
  const [dualDialogueLoading, setDualDialogueLoading] = useState(false);
  const [liveHostSlot, setLiveHostSlot] = useState<'primary' | 'secondary'>('primary');

  // JEV Engine
  const [jevParams, setJevParams] = useState<JevParameters>(DEFAULT_JEV_PARAMETERS);
  const [jevAutopilot, setJevAutopilot] = useState(true);
  const [jevEvaluating, setJevEvaluating] = useState(false);
  const [jevResult, setJevResult] = useState<JevEvaluationResult | null>(null);
  const [jevError, setJevError] = useState<string | null>(null);

  // Sonovisión IP-WAP Relay
  const [sonovisionTaskBrief, setSonovisionTaskBrief] = useState(SONOVISION_DEFAULT_TASK_BRIEF);
  const [sonovisionNetwork, setSonovisionNetwork] = useState<SonovisionNetworkInfo | null>(null);
  const [sonovisionProbe, setSonovisionProbe] = useState<SonovisionProbeResult | null>(null);
  const [sonovisionPackets, setSonovisionPackets] = useState<EncryptedIpWapPacket[]>([]);
  const [sonovisionSseConnected, setSonovisionSseConnected] = useState(false);
  const [packetVerificationStatus, setPacketVerificationStatus] = useState<{
    seq: number;
    verified: boolean;
    summary: string;
  } | null>(null);

  // Gemini Live Native Audio + Function Calling State
  const [liveSessionStatus, setLiveSessionStatus] = useState<
    'disconnected' | 'connecting' | 'connected' | 'error'
  >('disconnected');
  const [liveSessionError, setLiveSessionError] = useState<string | null>(null);
  const [liveMicEnabled, setLiveMicEnabled] = useState(false);
  const [liveHostSpeaking, setLiveHostSpeaking] = useState(false);
  const [liveVoiceLevel, setLiveVoiceLevel] = useState(0);
  const [liveMicLevel, setLiveMicLevel] = useState(0);
  const [liveTranscripts, setLiveTranscripts] = useState<LiveHostTranscriptItem[]>([]);
  const [liveToolCalls, setLiveToolCalls] = useState<LiveHostToolCallItem[]>([]);
  const [livePromptInput, setLivePromptInput] = useState('');

  const realAudioRef = useRef<HTMLAudioElement>(null);
  const hostAudioRef = useRef<HTMLAudioElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const mediaSourceAttachedRef = useRef(false);
  const analyserRafRef = useRef<number | null>(null);

  // Secondary AI Locutora #2 Independent Web Audio Graph Refs
  const coHostAudioRef = useRef<HTMLAudioElement>(null);
  const coHostAudioCtxRef = useRef<AudioContext | null>(null);
  const coHostAnalyserRef = useRef<AnalyserNode | null>(null);
  const coHostMediaAttachedRef = useRef(false);
  const coHostAnalyserRafRef = useRef<number | null>(null);

  // Gemini Live Native Audio WebSocket & PCM AudioContext Refs
  const liveWsRef = useRef<WebSocket | null>(null);
  const liveMicEnabledRef = useRef(false);
  const liveInputAudioCtxRef = useRef<AudioContext | null>(null);
  const liveMicStreamRef = useRef<MediaStream | null>(null);
  const liveMicProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const liveOutputAudioCtxRef = useRef<AudioContext | null>(null);
  const liveOutputGainRef = useRef<GainNode | null>(null);
  const liveOutputAnalyserRef = useRef<AnalyserNode | null>(null);
  const liveNextStartTimeRef = useRef(0);
  const liveScheduledSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const liveVoiceRafRef = useRef<number | null>(null);
  const liveActionHandlerRef = useRef<(msg: any) => void>(() => {});

  const bufferingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bufferingStartRef = useRef<number | null>(null);
  const lastJevEvalRef = useRef<number>(0);

  const audioSinkSupported = useMemo(() => {
    if (typeof window === 'undefined' || typeof HTMLMediaElement === 'undefined') return false;
    return 'setSinkId' in HTMLMediaElement.prototype;
  }, []);

  const currentTrack = queue[currentTrackIndex] || null;
  const nextTrack = queue.length > 1 ? queue[(currentTrackIndex + 1) % queue.length] : null;
  const anyHostSpeaking = isHostSpeaking || isCoHostSpeaking || liveHostSpeaking;

  const effectiveYtVolume = useMemo(() => {
    if (isMuted) return 0;
    if (anyHostSpeaking) {
      return Math.min(masterVolume, jevParams.duckingLevel);
    }
    return masterVolume;
  }, [isMuted, anyHostSpeaking, masterVolume, jevParams.duckingLevel]);

  useEffect(() => {
    if (realAudioRef.current) {
      const target = isMuted ? 0 : (anyHostSpeaking ? jevParams.duckingLevel : masterVolume) / 100;
      realAudioRef.current.volume = Math.max(0, Math.min(1, target));
    }
  }, [isMuted, masterVolume, anyHostSpeaking, jevParams.duckingLevel]);

  useEffect(() => {
    if (hostAudioRef.current) {
      const scaled = (masterVolume / 100) * (neuralVoiceGain / 100);
      hostAudioRef.current.volume = isMuted ? 0 : Math.max(0, Math.min(1, scaled));
    }
    if (coHostAudioRef.current) {
      const scaledCo = (masterVolume / 100) * (coHostVoiceGain / 100);
      coHostAudioRef.current.volume = isMuted ? 0 : Math.max(0, Math.min(1, scaledCo));
    }
    if (liveOutputGainRef.current && liveOutputAudioCtxRef.current) {
      const scaled = isMuted ? 0 : Math.max(0, Math.min(1, (masterVolume / 100) * (neuralVoiceGain / 100)));
      liveOutputGainRef.current.gain.setTargetAtTime(
        scaled,
        liveOutputAudioCtxRef.current.currentTime,
        0.02,
      );
    }
  }, [isMuted, masterVolume, neuralVoiceGain, coHostVoiceGain]);

  const ensureNeuralAudioGraph = useCallback(() => {
    if (typeof window === 'undefined' || !hostAudioRef.current) return;
    try {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      if (!mediaSourceAttachedRef.current) {
        const source = audioCtxRef.current.createMediaElementSource(hostAudioRef.current);
        const analyser = audioCtxRef.current.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.72;
        source.connect(analyser);
        analyser.connect(audioCtxRef.current.destination);
        analyserRef.current = analyser;
        mediaSourceAttachedRef.current = true;
      }
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
    } catch {
      // Fall back to direct HTMLAudioElement output without Web Audio graph
    }
  }, []);

  useEffect(() => {
    if (!isHostSpeaking || !analyserRef.current) {
      if (analyserRafRef.current !== null) {
        cancelAnimationFrame(analyserRafRef.current);
        analyserRafRef.current = null;
      }
      setNeuralAnalyserLevel(0);
      return;
    }

    const analyser = analyserRef.current;
    const buffer = new Uint8Array(analyser.fftSize);
    let active = true;

    const tick = () => {
      if (!active) return;
      analyser.getByteTimeDomainData(buffer);
      let sumSq = 0;
      for (let i = 0; i < buffer.length; i++) {
        const norm = (buffer[i] - 128) / 128;
        sumSq += norm * norm;
      }
      const rms = Math.sqrt(sumSq / buffer.length);
      const level = Math.min(100, Math.round(rms * 280));
      setNeuralAnalyserLevel(level);
      analyserRafRef.current = requestAnimationFrame(tick);
    };

    analyserRafRef.current = requestAnimationFrame(tick);
    return () => {
      active = false;
      if (analyserRafRef.current !== null) {
        cancelAnimationFrame(analyserRafRef.current);
        analyserRafRef.current = null;
      }
    };
  }, [isHostSpeaking]);

  const refreshAudioOutputDevices = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const outputs = devices
        .filter((d) => d.kind === 'audiooutput')
        .map((d, idx) => ({
          deviceId: d.deviceId || `output-${idx}`,
          label: d.label || (d.deviceId === 'default' ? 'Salida predeterminada del sistema' : `Salida de audio ${idx + 1}`),
        }));
      setAudioOutputDevices(outputs);
    } catch {
      // Ignore permission/sandbox errors
    }
  }, []);

  useEffect(() => {
    refreshAudioOutputDevices();
  }, [refreshAudioOutputDevices]);

  const setAudioOutputDevice = useCallback(async (deviceId: string) => {
    setSelectedAudioOutputId(deviceId);
    const applySink = async (el: HTMLAudioElement | null) => {
      if (!el) return;
      const anyEl = el as HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> };
      if (typeof anyEl.setSinkId === 'function') {
        await anyEl.setSinkId(deviceId);
      }
    };
    try {
      await Promise.all([applySink(hostAudioRef.current), applySink(realAudioRef.current)]);
    } catch {
      // Ignore unsupported sink selection errors
    }
  }, []);

  const ensureCoHostAudioGraph = useCallback(() => {
    if (typeof window === 'undefined' || !coHostAudioRef.current) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!coHostAudioCtxRef.current) {
        coHostAudioCtxRef.current = new AudioCtx();
      }
      if (!coHostMediaAttachedRef.current) {
        const source = coHostAudioCtxRef.current.createMediaElementSource(coHostAudioRef.current);
        const analyser = coHostAudioCtxRef.current.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.72;
        source.connect(analyser);
        analyser.connect(coHostAudioCtxRef.current.destination);
        coHostAnalyserRef.current = analyser;
        coHostMediaAttachedRef.current = true;
      }
      if (coHostAudioCtxRef.current.state === 'suspended') {
        coHostAudioCtxRef.current.resume().catch(() => {});
      }
    } catch {
      // Fall back to direct HTMLAudioElement output
    }
  }, []);

  useEffect(() => {
    if (!isCoHostSpeaking || !coHostAnalyserRef.current) {
      if (coHostAnalyserRafRef.current !== null) {
        cancelAnimationFrame(coHostAnalyserRafRef.current);
        coHostAnalyserRafRef.current = null;
      }
      setCoHostAnalyserLevel(0);
      return;
    }

    const analyser = coHostAnalyserRef.current;
    const buffer = new Uint8Array(analyser.fftSize);
    let active = true;

    const tick = () => {
      if (!active) return;
      analyser.getByteTimeDomainData(buffer);
      let sumSq = 0;
      for (let i = 0; i < buffer.length; i++) {
        const norm = (buffer[i] - 128) / 128;
        sumSq += norm * norm;
      }
      const rms = Math.sqrt(sumSq / buffer.length);
      setCoHostAnalyserLevel(Math.min(100, Math.round(rms * 280)));
      coHostAnalyserRafRef.current = requestAnimationFrame(tick);
    };

    coHostAnalyserRafRef.current = requestAnimationFrame(tick);
    return () => {
      active = false;
      if (coHostAnalyserRafRef.current !== null) {
        cancelAnimationFrame(coHostAnalyserRafRef.current);
        coHostAnalyserRafRef.current = null;
      }
    };
  }, [isCoHostSpeaking]);

  const setCoHostAudioDevice = useCallback(async (deviceId: string) => {
    setCoHostAudioOutputId(deviceId);
    const el = coHostAudioRef.current as
      | (HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> })
      | null;
    if (el && typeof el.setSinkId === 'function') {
      try {
        await el.setSinkId(deviceId);
      } catch {
        // Ignore unsupported sink selection errors
      }
    }
  }, []);

  const refreshHostKeyStatus = useCallback(async () => {
    try {
      const resp = await fetch('/api/radio/host-config');
      if (!resp.ok) return;
      const data = (await resp.json()) as HostApiKeyStatus;
      setHostKeyStatus(data);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    refreshHostKeyStatus();
  }, [refreshHostKeyStatus]);

  useEffect(() => {
    return () => {
      if (bufferingTimerRef.current) clearTimeout(bufferingTimerRef.current);
      if (analyserRafRef.current !== null) cancelAnimationFrame(analyserRafRef.current);
      if (coHostAnalyserRafRef.current !== null) cancelAnimationFrame(coHostAnalyserRafRef.current);
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
      if (coHostAudioCtxRef.current && coHostAudioCtxRef.current.state !== 'closed') {
        coHostAudioCtxRef.current.close().catch(() => {});
      }
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Load Sonovision network + probe external architecture node + open SSE relay feed
  const refreshSonovisionNetwork = useCallback(async () => {
    try {
      const resp = await fetch('/api/sonovision/network');
      if (!resp.ok) return;
      const data = (await resp.json()) as SonovisionNetworkInfo;
      setSonovisionNetwork(data);
      if (Array.isArray(data.recentPackets) && data.recentPackets.length > 0) {
        setSonovisionPackets((prev) => {
          const merged = [...data.recentPackets, ...prev];
          const seen = new Set<number>();
          return merged.filter((p) => {
            if (seen.has(p.seq)) return false;
            seen.add(p.seq);
            return true;
          }).slice(0, 15);
        });
      }
    } catch {
      // ignore
    }
  }, []);

  const probeSonovisionNode = useCallback(async (url?: string) => {
    try {
      const target = url || externalAppUrl || SONOVISION_EXTERNAL_URL;
      const resp = await fetch(`/api/sonovision/probe-node?url=${encodeURIComponent(target)}`);
      if (!resp.ok) return;
      const data = (await resp.json()) as SonovisionProbeResult;
      setSonovisionProbe(data);
    } catch {
      // ignore
    }
  }, [externalAppUrl]);

  useEffect(() => {
    refreshSonovisionNetwork();
    probeSonovisionNode(SONOVISION_EXTERNAL_URL);
  }, [refreshSonovisionNetwork, probeSonovisionNode]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') return;
    const es = new EventSource('/api/sonovision/live-feed');
    es.onopen = () => setSonovisionSseConnected(true);
    es.onerror = () => setSonovisionSseConnected(false);
    es.onmessage = (evt) => {
      try {
        const packet = JSON.parse(evt.data) as EncryptedIpWapPacket;
        setSonovisionPackets((prev) => {
          if (prev.some((p) => p.seq === packet.seq)) return prev;
          return [packet, ...prev].slice(0, 15);
        });
      } catch {
        // ignore heartbeat/invalid frame
      }
    };
    return () => {
      es.close();
      setSonovisionSseConnected(false);
    };
  }, []);

  const emitEncryptedWapPacket = useCallback(
    async (opts?: { eventType?: string; scriptExcerpt?: string }) => {
      try {
        const resp = await fetch('/api/sonovision/encrypt-frame', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            stationName: activePreset.name,
            sourceUrl: externalAppUrl,
            eventType: opts?.eventType || 'wap_audio_frame',
            hostName,
            trackTitle: currentTrack?.title || activePreset.name,
            scriptExcerpt:
              opts?.scriptExcerpt ||
              `Señal persistente YouTube (${currentTrack?.videoId || 'BFmEpGYVudY'}) + Locutora ${hostName}`,
          }),
        });
        if (!resp.ok) return null;
        const data = await resp.json();
        const packet = data.packet as EncryptedIpWapPacket;
        if (packet) {
          setSonovisionPackets((prev) => {
            if (prev.some((p) => p.seq === packet.seq)) return prev;
            return [packet, ...prev].slice(0, 15);
          });
          await refreshSonovisionNetwork();
        }
        return packet || null;
      } catch {
        return null;
      }
    },
    [activePreset.name, externalAppUrl, hostName, currentTrack, refreshSonovisionNetwork],
  );

  const verifyWapPacket = useCallback(async (packet: EncryptedIpWapPacket) => {
    try {
      const resp = await fetch('/api/sonovision/verify-packet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(packet),
      });
      const data = await resp.json();
      if (resp.ok && data.verified) {
        const payload = data.decryptedPayload || {};
        setPacketVerificationStatus({
          seq: packet.seq,
          verified: true,
          summary: `Paquete #${packet.seq} verificado AES-256-GCM · ${String(payload.eventType || 'frame')} · ${String(payload.trackTitle || '')}`,
        });
      } else {
        setPacketVerificationStatus({
          seq: packet.seq,
          verified: false,
          summary: data.error || `Error verificando paquete #${packet.seq}`,
        });
      }
    } catch (err: any) {
      setPacketVerificationStatus({
        seq: packet.seq,
        verified: false,
        summary: err?.message || 'Error de verificación criptográfica',
      });
    }
  }, []);

  // Load real radio stations
  const loadRealStations = useCallback(
    async (overrides?: { query?: string; tag?: string; country?: string }) => {
      setStationsLoading(true);
      setStationsError(null);
      try {
        const q = overrides?.query ?? stationSearch;
        const t = overrides?.tag ?? genreFilter;
        const c = overrides?.country ?? countryFilter;
        const params = new URLSearchParams({ q, tag: t, country: c, limit: '20' });
        const resp = await fetch(`/api/radio/stations?${params.toString()}`);
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
        setRealStations(Array.isArray(data.stations) ? data.stations : []);
        setStationsSource(data.source || 'radio-browser');
        if (!activeRealStation && Array.isArray(data.stations) && data.stations.length > 0) {
          setActiveRealStation(data.stations[0]);
        }
      } catch (err: any) {
        setStationsError(err?.message || 'Error cargando emisoras reales');
      } finally {
        setStationsLoading(false);
      }
    },
    [stationSearch, genreFilter, countryFilter, activeRealStation],
  );

  useEffect(() => {
    loadRealStations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopNeuralSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    if (hostAudioRef.current) {
      hostAudioRef.current.pause();
      hostAudioRef.current.currentTime = 0;
    }
    setIsHostSpeaking(false);
    setNeuralAnalyserLevel(0);
  }, []);

  // Play AI host speech (WAV from Gemini Neural TTS)
  const playAnnouncerSpeech = useCallback(
    (entry: AnnouncerLogEntry) => {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      if (hostAudioRef.current) {
        hostAudioRef.current.pause();
      }
      setNeuralPlaybackNotice(null);
      setLatestNeuralEntry(entry);

      if (entry.audioDataUrl && hostAudioRef.current) {
        ensureNeuralAudioGraph();
        setIsHostSpeaking(true);
        hostAudioRef.current.src = entry.audioDataUrl;
        const scaled = (masterVolume / 100) * (neuralVoiceGain / 100);
        hostAudioRef.current.volume = isMuted ? 0 : Math.max(0, Math.min(1, scaled));
        hostAudioRef.current.play().catch(() => {
          setIsHostSpeaking(false);
          setNeuralPlaybackNotice(
            'El navegador bloqueó la reproducción automática de la voz neural. Pulsa Play en el reproductor de Salida de Voz Real Neural.',
          );
          setLatestNeuralEntry({ ...entry, playbackBlocked: true });
        });
      } else if (entry.usedBrowserTts && typeof window !== 'undefined' && window.speechSynthesis) {
        setIsHostSpeaking(true);
        const utter = new SpeechSynthesisUtterance(entry.scriptText);
        utter.lang = broadcastLang === 'en' ? 'en-US' : 'es-ES';
        utter.rate = 1.02;
        utter.volume = isMuted ? 0 : Math.min(1, masterVolume / 100);
        utter.onend = () => setIsHostSpeaking(false);
        utter.onerror = () => setIsHostSpeaking(false);
        window.speechSynthesis.speak(utter);
      }
    },
    [broadcastLang, ensureNeuralAudioGraph, isMuted, masterVolume, neuralVoiceGain],
  );

  const speakDirectNeuralText = useCallback(
    async (text: string, opts?: { broadcastWap?: boolean }) => {
      const clean = text.trim();
      if (!clean || isAnnouncingLoading) return;
      setIsAnnouncingLoading(true);
      setAnnouncerError(null);
      setNeuralPlaybackNotice(null);

      try {
        const shouldBroadcastWap = opts?.broadcastWap ?? mode === 'sonovision';
        const resp = await fetch('/api/tts/neural', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: clean,
            hostName,
            voiceName: neuralVoiceOverride || undefined,
            style: neuralStyleOverride.trim() || undefined,
            language: broadcastLang,
            broadcastWap: shouldBroadcastWap,
            stationName:
              mode === 'real_radio'
                ? activeRealStation?.name || 'Estación Real'
                : activePreset.name,
            sourceLinkUrl: externalAppUrl,
            trackTitle:
              mode === 'real_radio'
                ? activeRealStation?.name || 'Stream en vivo'
                : currentTrack?.title || activePreset.name,
          }),
        });
        const data = await resp.json();
        if (!resp.ok || !data.audioBase64) {
          throw new Error(data.error || `HTTP ${resp.status}`);
        }

        const audioDataUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
        const entry: AnnouncerLogEntry = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
          hostName,
          intent: 'direct_neural_voice',
          scriptText: data.text || clean,
          audioDataUrl,
          ttsModel: data.ttsModel,
          voiceName: data.voiceName,
          sampleRateHz: data.sampleRateHz || 24000,
          usedBrowserTts: false,
        };

        if (data.wapPacket) {
          setSonovisionPackets((prev) => {
            if (prev.some((p) => p.seq === data.wapPacket.seq)) return prev;
            return [data.wapPacket as EncryptedIpWapPacket, ...prev].slice(0, 15);
          });
        }

        setAnnouncerLogs((prev) => [entry, ...prev].slice(0, 20));
        setLastAnnouncedAtMs(Date.now());
        playAnnouncerSpeech(entry);
      } catch (err: any) {
        setAnnouncerError(err?.message || 'No se pudo generar la salida de voz real neural.');
      } finally {
        setIsAnnouncingLoading(false);
      }
    },
    [
      isAnnouncingLoading,
      mode,
      hostName,
      neuralVoiceOverride,
      neuralStyleOverride,
      broadcastLang,
      activeRealStation,
      activePreset.name,
      externalAppUrl,
      currentTrack?.title,
      playAnnouncerSpeech,
    ],
  );

  const triggerAiAnnouncement = useCallback(
    async (opts: {
      intent: string;
      listenerMessage?: string;
      fallbackFromStation?: string;
      overridePreset?: SimulatedStationPreset;
      overrideTrack?: YouTubeTrack | null;
      taskBrief?: string;
      sourceLinkUrl?: string;
    }) => {
      if (isAnnouncingLoading) return;
      setIsAnnouncingLoading(true);
      setAnnouncerError(null);
      setNeuralPlaybackNotice(null);

      const useRealStationCtx =
        mode === 'real_radio' && !opts.overridePreset && Boolean(activeRealStation);
      const preset = opts.overridePreset || activePreset;
      const track = opts.overrideTrack ?? currentTrack;

      const effectiveStationName = useRealStationCtx
        ? activeRealStation!.name
        : preset.name;
      const effectiveGenre = useRealStationCtx
        ? activeRealStation!.tags.join(', ') || 'Radio en vivo'
        : preset.genre;
      const effectiveMood = useRealStationCtx ? 'Transmisión en vivo' : preset.mood;
      const effectiveTrackTitle = useRealStationCtx
        ? activeRealStation!.name
        : track?.title || preset.name;
      const effectiveTrackChannel = useRealStationCtx
        ? activeRealStation!.country || 'Radio Real'
        : track?.channel || 'YouTube Radio';

      try {
        const resp = await fetch('/api/radio/announce', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            stationName: effectiveStationName,
            genre: effectiveGenre,
            mood: effectiveMood,
            hostName,
            language: broadcastLang,
            intent: opts.intent,
            currentTrackTitle: effectiveTrackTitle,
            currentTrackChannel: effectiveTrackChannel,
            nextTrackTitle: nextTrack?.title,
            listenerMessage: opts.listenerMessage,
            fallbackFromStation: opts.fallbackFromStation,
            taskBrief:
              opts.taskBrief ??
              (opts.intent === 'sonovision_ip_wap' ? sonovisionTaskBrief : undefined),
            sourceLinkUrl:
              opts.sourceLinkUrl ??
              (opts.intent === 'sonovision_ip_wap' || preset.id === 'sim-sonovision-wap'
                ? externalAppUrl
                : preset.sourceUrl),
            voiceName: neuralVoiceOverride || undefined,
            style: neuralStyleOverride.trim() || undefined,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || `HTTP ${resp.status}`);
        }

        const audioDataUrl = data.audioBase64
          ? `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`
          : undefined;

        const entry: AnnouncerLogEntry = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
          hostName,
          intent: opts.intent,
          scriptText: data.scriptText,
          audioDataUrl,
          ttsModel: data.ttsModel,
          voiceName: data.voiceName,
          sampleRateHz: data.sampleRateHz || 24000,
          usedBrowserTts: !audioDataUrl,
        };

        if (data.wapPacket) {
          setSonovisionPackets((prev) => {
            if (prev.some((p) => p.seq === data.wapPacket.seq)) return prev;
            return [data.wapPacket as EncryptedIpWapPacket, ...prev].slice(0, 15);
          });
        }

        if (data.ttsError && !audioDataUrl) {
          setAnnouncerError(`Síntesis neural con respaldo local: ${data.ttsError}`);
        }

        setAnnouncerLogs((prev) => [entry, ...prev].slice(0, 20));
        setLastAnnouncedAtMs(Date.now());
        playAnnouncerSpeech(entry);
      } catch (err: any) {
        setAnnouncerError(err?.message || 'Error al generar intervención de la locutora AI.');
      } finally {
        setIsAnnouncingLoading(false);
      }
    },
    [
      isAnnouncingLoading,
      mode,
      activeRealStation,
      activePreset,
      currentTrack,
      hostName,
      broadcastLang,
      nextTrack,
      sonovisionTaskBrief,
      externalAppUrl,
      neuralVoiceOverride,
      neuralStyleOverride,
      playAnnouncerSpeech,
    ],
  );

  const stopCoHostSpeech = useCallback(() => {
    if (coHostAudioRef.current) {
      coHostAudioRef.current.pause();
      coHostAudioRef.current.currentTime = 0;
    }
    setIsCoHostSpeaking(false);
    setCoHostAnalyserLevel(0);
  }, []);

  const playCoHostSpeech = useCallback(
    (entry: AnnouncerLogEntry) => {
      if (coHostAudioRef.current) {
        coHostAudioRef.current.pause();
      }
      setCoHostPlaybackNotice(null);
      setLatestCoHostEntry(entry);

      if (entry.audioDataUrl && coHostAudioRef.current) {
        ensureCoHostAudioGraph();
        setIsCoHostSpeaking(true);
        coHostAudioRef.current.src = entry.audioDataUrl;
        const scaled = (masterVolume / 100) * (coHostVoiceGain / 100);
        coHostAudioRef.current.volume = isMuted ? 0 : Math.max(0, Math.min(1, scaled));
        coHostAudioRef.current.play().catch(() => {
          setIsCoHostSpeaking(false);
          setCoHostPlaybackNotice(
            'El navegador bloqueó el autoplay de Locutora #2. Pulsa Play en su reproductor de audio.',
          );
          setLatestCoHostEntry({ ...entry, playbackBlocked: true });
        });
      }
    },
    [ensureCoHostAudioGraph, isMuted, masterVolume, coHostVoiceGain],
  );

  const speakDirectCoHostNeuralText = useCallback(
    async (text: string, opts?: { broadcastWap?: boolean }) => {
      const clean = text.trim();
      if (!clean || isCoHostLoading) return;
      setIsCoHostLoading(true);
      setCoHostError(null);
      setCoHostPlaybackNotice(null);

      try {
        const shouldBroadcastWap = opts?.broadcastWap ?? mode === 'sonovision';
        const resp = await fetch('/api/tts/neural', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            hostSlot: 'secondary',
            text: clean,
            hostName: coHostName,
            voiceName: coHostVoiceOverride || undefined,
            style: coHostStyleOverride.trim() || undefined,
            language: broadcastLang,
            broadcastWap: shouldBroadcastWap,
            stationName:
              mode === 'real_radio'
                ? activeRealStation?.name || 'Estación Real'
                : activePreset.name,
            sourceLinkUrl: externalAppUrl,
            trackTitle:
              mode === 'real_radio'
                ? activeRealStation?.name || 'Stream en vivo'
                : currentTrack?.title || activePreset.name,
          }),
        });
        const data = await resp.json();
        if (!resp.ok || !data.audioBase64) {
          throw new Error(data.error || `HTTP ${resp.status}`);
        }

        const audioDataUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
        const entry: AnnouncerLogEntry = {
          id: `${Date.now()}-co-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
          hostName: coHostName,
          hostSlot: 'secondary',
          apiKeySource: data.apiKeySource,
          usingFallbackPrimaryKey: Boolean(data.usingFallbackPrimaryKey),
          intent: 'cohost_direct_neural_voice',
          scriptText: data.text || clean,
          audioDataUrl,
          ttsModel: data.ttsModel,
          voiceName: data.voiceName,
          sampleRateHz: data.sampleRateHz || 24000,
          usedBrowserTts: false,
        };

        if (data.wapPacket) {
          setSonovisionPackets((prev) => {
            if (prev.some((p) => p.seq === data.wapPacket.seq)) return prev;
            return [data.wapPacket as EncryptedIpWapPacket, ...prev].slice(0, 15);
          });
        }

        setAnnouncerLogs((prev) => [entry, ...prev].slice(0, 20));
        setLastAnnouncedAtMs(Date.now());
        playCoHostSpeech(entry);
      } catch (err: any) {
        setCoHostError(err?.message || 'Error en la salida neural de Locutora #2.');
      } finally {
        setIsCoHostLoading(false);
      }
    },
    [
      isCoHostLoading,
      mode,
      coHostName,
      coHostVoiceOverride,
      coHostStyleOverride,
      broadcastLang,
      activeRealStation,
      activePreset.name,
      externalAppUrl,
      currentTrack?.title,
      playCoHostSpeech,
    ],
  );

  const triggerCoHostAnnouncement = useCallback(
    async (opts?: {
      intent?: string;
      listenerMessage?: string;
      replyToScript?: string;
    }): Promise<AnnouncerLogEntry | null> => {
      if (isCoHostLoading) return null;
      setIsCoHostLoading(true);
      setCoHostError(null);
      setCoHostPlaybackNotice(null);

      const useRealStationCtx = mode === 'real_radio' && Boolean(activeRealStation);
      const effectiveStationName = useRealStationCtx
        ? activeRealStation!.name
        : activePreset.name;
      const effectiveGenre = useRealStationCtx
        ? activeRealStation!.tags.join(', ') || 'Radio en vivo'
        : activePreset.genre;
      const effectiveMood = useRealStationCtx ? 'Transmisión en vivo' : activePreset.mood;
      const effectiveTrackTitle = useRealStationCtx
        ? activeRealStation!.name
        : currentTrack?.title || activePreset.name;
      const effectiveTrackChannel = useRealStationCtx
        ? activeRealStation!.country || 'Radio Real'
        : currentTrack?.channel || 'YouTube Radio';

      try {
        const resp = await fetch('/api/radio/announce', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            hostSlot: 'secondary',
            stationName: effectiveStationName,
            genre: effectiveGenre,
            mood: effectiveMood,
            hostName: coHostName,
            language: broadcastLang,
            intent: opts?.intent || 'cultural_trivia',
            currentTrackTitle: effectiveTrackTitle,
            currentTrackChannel: effectiveTrackChannel,
            nextTrackTitle: nextTrack?.title,
            listenerMessage: opts?.listenerMessage,
            replyToScript: opts?.replyToScript,
            sourceLinkUrl:
              activePreset.id === 'sim-sonovision-wap' ? externalAppUrl : activePreset.sourceUrl,
            voiceName: coHostVoiceOverride || undefined,
            style: coHostStyleOverride.trim() || undefined,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || `HTTP ${resp.status}`);
        }

        const audioDataUrl = data.audioBase64
          ? `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`
          : undefined;

        const entry: AnnouncerLogEntry = {
          id: `${Date.now()}-co-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
          hostName: coHostName,
          hostSlot: 'secondary',
          apiKeySource: data.apiKeySource,
          usingFallbackPrimaryKey: Boolean(data.usingFallbackPrimaryKey),
          intent: opts?.intent || 'cohost_broadcast',
          scriptText: data.scriptText,
          audioDataUrl,
          ttsModel: data.ttsModel,
          voiceName: data.voiceName,
          sampleRateHz: data.sampleRateHz || 24000,
          usedBrowserTts: !audioDataUrl,
        };

        if (data.wapPacket) {
          setSonovisionPackets((prev) => {
            if (prev.some((p) => p.seq === data.wapPacket.seq)) return prev;
            return [data.wapPacket as EncryptedIpWapPacket, ...prev].slice(0, 15);
          });
        }

        setAnnouncerLogs((prev) => [entry, ...prev].slice(0, 20));
        setLastAnnouncedAtMs(Date.now());
        playCoHostSpeech(entry);
        return entry;
      } catch (err: any) {
        setCoHostError(err?.message || 'Error en Locutora #2 (api_key_2).');
        return null;
      } finally {
        setIsCoHostLoading(false);
      }
    },
    [
      isCoHostLoading,
      mode,
      activeRealStation,
      activePreset,
      currentTrack,
      coHostName,
      broadcastLang,
      nextTrack?.title,
      externalAppUrl,
      coHostVoiceOverride,
      coHostStyleOverride,
      playCoHostSpeech,
    ],
  );

  const triggerDualHostsBroadcast = useCallback(
    async (topic?: string) => {
      if (dualDialogueLoading || isAnnouncingLoading || isCoHostLoading) return;
      setDualDialogueLoading(true);
      setAnnouncerError(null);
      setCoHostError(null);

      try {
        const useRealStationCtx = mode === 'real_radio' && Boolean(activeRealStation);
        const effectiveStationName = useRealStationCtx
          ? activeRealStation!.name
          : activePreset.name;
        const effectiveGenre = useRealStationCtx
          ? activeRealStation!.tags.join(', ') || 'Radio en vivo'
          : activePreset.genre;
        const effectiveMood = useRealStationCtx ? 'Transmisión en vivo' : activePreset.mood;
        const effectiveTrackTitle = useRealStationCtx
          ? activeRealStation!.name
          : currentTrack?.title || activePreset.name;
        const effectiveTrackChannel = useRealStationCtx
          ? activeRealStation!.country || 'Radio Real'
          : currentTrack?.channel || 'YouTube Radio';

        const p1Resp = await fetch('/api/radio/announce', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            hostSlot: 'primary',
            stationName: effectiveStationName,
            genre: effectiveGenre,
            mood: effectiveMood,
            hostName,
            language: broadcastLang,
            intent: topic ? 'listener_callout' : 'track_intro',
            listenerMessage: topic || undefined,
            currentTrackTitle: effectiveTrackTitle,
            currentTrackChannel: effectiveTrackChannel,
            voiceName: neuralVoiceOverride || undefined,
            style: neuralStyleOverride.trim() || undefined,
            sourceLinkUrl: externalAppUrl,
          }),
        });
        const p1Data = await p1Resp.json();
        if (!p1Resp.ok) throw new Error(p1Data.error || 'Fallo Locutora #1 en dúo.');

        const p1AudioUrl = p1Data.audioBase64
          ? `data:${p1Data.mimeType || 'audio/wav'};base64,${p1Data.audioBase64}`
          : undefined;
        const p1Entry: AnnouncerLogEntry = {
          id: `${Date.now()}-p1-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
          hostName,
          hostSlot: 'primary',
          apiKeySource: p1Data.apiKeySource,
          intent: 'dual_host_lead',
          scriptText: p1Data.scriptText,
          audioDataUrl: p1AudioUrl,
          ttsModel: p1Data.ttsModel,
          voiceName: p1Data.voiceName,
          sampleRateHz: p1Data.sampleRateHz || 24000,
        };
        setAnnouncerLogs((prev) => [p1Entry, ...prev].slice(0, 20));
        playAnnouncerSpeech(p1Entry);

        // Request Co-Host #2 response (using api_key_2) in parallel while Host #1 speaks
        const p2Resp = await fetch('/api/radio/announce', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            hostSlot: 'secondary',
            stationName: effectiveStationName,
            genre: effectiveGenre,
            mood: effectiveMood,
            hostName: coHostName,
            language: broadcastLang,
            intent: 'cohost_reply',
            replyToScript: p1Data.scriptText,
            currentTrackTitle: effectiveTrackTitle,
            currentTrackChannel: effectiveTrackChannel,
            voiceName: coHostVoiceOverride || undefined,
            style: coHostStyleOverride.trim() || undefined,
            sourceLinkUrl: externalAppUrl,
          }),
        });
        const p2Data = await p2Resp.json();
        if (!p2Resp.ok) throw new Error(p2Data.error || 'Fallo Locutora #2 en dúo.');

        const p2AudioUrl = p2Data.audioBase64
          ? `data:${p2Data.mimeType || 'audio/wav'};base64,${p2Data.audioBase64}`
          : undefined;
        const p2Entry: AnnouncerLogEntry = {
          id: `${Date.now()}-p2-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
          hostName: coHostName,
          hostSlot: 'secondary',
          apiKeySource: p2Data.apiKeySource,
          usingFallbackPrimaryKey: Boolean(p2Data.usingFallbackPrimaryKey),
          intent: 'cohost_reply',
          scriptText: p2Data.scriptText,
          audioDataUrl: p2AudioUrl,
          ttsModel: p2Data.ttsModel,
          voiceName: p2Data.voiceName,
          sampleRateHz: p2Data.sampleRateHz || 24000,
        };
        setAnnouncerLogs((prev) => [p2Entry, ...prev].slice(0, 20));

        // Wait until Host #1 finishes speaking (or up to 14s) before playing Co-Host #2 on her own output channel
        await new Promise<void>((resolve) => {
          const el = hostAudioRef.current;
          if (!el || el.paused || el.ended) {
            resolve();
            return;
          }
          const done = () => {
            el.removeEventListener('ended', done);
            el.removeEventListener('pause', done);
            clearTimeout(safety);
            resolve();
          };
          const safety = setTimeout(done, 14000);
          el.addEventListener('ended', done);
          el.addEventListener('pause', done);
        });

        playCoHostSpeech(p2Entry);
      } catch (err: any) {
        setCoHostError(err?.message || 'Error ejecutando el dúo de locutoras AI.');
      } finally {
        setDualDialogueLoading(false);
      }
    },
    [
      dualDialogueLoading,
      isAnnouncingLoading,
      isCoHostLoading,
      mode,
      activeRealStation,
      activePreset,
      currentTrack,
      hostName,
      broadcastLang,
      neuralVoiceOverride,
      neuralStyleOverride,
      externalAppUrl,
      playAnnouncerSpeech,
      coHostName,
      coHostVoiceOverride,
      coHostStyleOverride,
      playCoHostSpeech,
    ],
  );

  const pickMatchingPresetForStation = useCallback(
    (station: RealRadioStation | null): SimulatedStationPreset => {
      if (!station) return SIMULATED_STATION_PRESETS[0];
      const tagStr = `${station.name} ${station.tags.join(' ')}`.toLowerCase();
      if (/(synth|techno|electro|cyber|house|edm|dance)/.test(tagStr)) {
        return SIMULATED_STATION_PRESETS[2] || SIMULATED_STATION_PRESETS[0];
      }
      if (/(jazz|bossa|soul|blues|classical|cafe)/.test(tagStr)) {
        return SIMULATED_STATION_PRESETS[3] || SIMULATED_STATION_PRESETS[0];
      }
      if (/(rock|indie|alt|pop|punk|live|spanish)/.test(tagStr)) {
        return SIMULATED_STATION_PRESETS[4] || SIMULATED_STATION_PRESETS[0];
      }
      if (/(lofi|ambient|chill|study|sleep)/.test(tagStr)) {
        return SIMULATED_STATION_PRESETS[1] || SIMULATED_STATION_PRESETS[0];
      }
      return SIMULATED_STATION_PRESETS[0];
    },
    [],
  );

  const activateYouTubeSimulationFallback = useCallback(
    (fromStation: RealRadioStation | null, reasonText?: string) => {
      const matched = pickMatchingPresetForStation(fromStation);
      if (realAudioRef.current) {
        realAudioRef.current.pause();
        realAudioRef.current.removeAttribute('src');
        realAudioRef.current.load();
      }
      setMode(matched.id === 'sim-sonovision-wap' ? 'sonovision' : 'youtube_sim');
      setActivePreset(matched);
      setQueue(matched.tracks);
      setCurrentTrackIndex(0);
      setHostName(matched.defaultHost);
      setYtIsPlaying(true);
      setFallbackNotice(
        reasonText ||
          (fromStation
            ? `No se pudo mantener conexión estable con "${fromStation.name}". Simulación YouTube + Locutora IA activada.`
            : 'Modo Simulación YouTube + Locutora IA activado.'),
      );

      triggerAiAnnouncement({
        intent: 'fallback_announcement',
        fallbackFromStation: fromStation?.name,
        overridePreset: matched,
        overrideTrack: matched.tracks[0],
      });
    },
    [pickMatchingPresetForStation, triggerAiAnnouncement],
  );

  const runJevEvaluation = useCallback(
    async (opts: {
      triggerReason:
        | 'periodic_cadence'
        | 'track_transition'
        | 'stream_issue'
        | 'listener_request'
        | 'manual_check';
      listenerMessage?: string;
      executeAction?: boolean;
      overrideMode?: 'real_radio' | 'youtube_sim' | 'sonovision';
      overrideStreamHealth?: 'healthy' | 'buffering' | 'degraded' | 'offline' | 'simulated';
      overrideErrorCount?: number;
      overrideBufferingMs?: number;
    }) => {
      if (jevEvaluating) return null;
      setJevEvaluating(true);
      setJevError(null);
      lastJevEvalRef.current = Date.now();

      const activeMode: 'real_radio' | 'youtube_sim' | 'sonovision' =
        opts.overrideMode ||
        (mode === 'real_radio'
          ? 'real_radio'
          : mode === 'sonovision'
            ? 'sonovision'
            : 'youtube_sim');

      const secsSinceAnnounce =
        lastAnnouncedAtMs > 0 ? Math.round((Date.now() - lastAnnouncedAtMs) / 1000) : 999;

      const streamHealth =
        opts.overrideStreamHealth ||
        (activeMode === 'youtube_sim' || activeMode === 'sonovision'
          ? 'simulated'
          : realStreamStatus === 'playing'
            ? 'healthy'
            : realStreamStatus === 'buffering'
              ? 'buffering'
              : realStreamStatus === 'error'
                ? 'offline'
                : 'degraded');

      try {
        const resp = await fetch('/api/jev/evaluate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            stationContext: {
              mode: activeMode,
              stationName:
                activeMode === 'real_radio'
                  ? activeRealStation?.name || 'Estación Real'
                  : activePreset.name,
              genre:
                activeMode === 'real_radio'
                  ? activeRealStation?.tags.join(', ') || 'radio'
                  : activePreset.genre,
              mood: activeMode === 'real_radio' ? 'Live Broadcast' : activePreset.mood,
              hostName,
              language: broadcastLang,
            },
            playbackState: {
              currentTrackTitle:
                activeMode === 'real_radio'
                  ? activeRealStation?.name || 'Stream en vivo'
                  : currentTrack?.title || activePreset.name,
              currentTrackChannel:
                activeMode === 'real_radio'
                  ? activeRealStation?.country || 'FM/Web'
                  : currentTrack?.channel || 'YouTube',
              nextTrackTitle: nextTrack?.title,
              elapsedSec: ytProgress.elapsedSec,
              trackDurationSec: ytProgress.durationSec,
              queueLength: queue.length,
              secondsSinceLastAnnouncement: secsSinceAnnounce,
              streamHealthStatus: streamHealth,
              streamErrorCount: opts.overrideErrorCount ?? streamErrorCount,
              bufferingMs: opts.overrideBufferingMs ?? 0,
              listenerMessage: opts.listenerMessage,
              triggerReason: opts.triggerReason,
            },
            jevParams,
          }),
        });

        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || `Error JEV HTTP ${resp.status}`);
        }

        const evalRes = data as JevEvaluationResult;
        setJevResult(evalRes);

        if (opts.executeAction !== false) {
          const directive = evalRes.resolvedDirective;
          if (directive.action === 'switch_to_youtube_sim' && activeMode === 'real_radio') {
            activateYouTubeSimulationFallback(activeRealStation, directive.reason);
          } else if (
            directive.action === 'skip_to_better_fit' &&
            (activeMode === 'youtube_sim' || activeMode === 'sonovision') &&
            queue.length > 1
          ) {
            const nextIdx = (currentTrackIndex + 1) % queue.length;
            setCurrentTrackIndex(nextIdx);
            triggerAiAnnouncement({
              intent: 'transition_bridge',
              overrideTrack: queue[nextIdx],
            });
          } else if (directive.action === 'duck_and_speak') {
            triggerAiAnnouncement({
              intent: directive.intent || 'track_intro',
              listenerMessage: opts.listenerMessage,
            });
          }
        }

        return evalRes;
      } catch (err: any) {
        setJevError(err?.message || 'Error consultando modelo JEV gemini-decision-1');
        return null;
      } finally {
        setJevEvaluating(false);
      }
    },
    [
      jevEvaluating,
      mode,
      lastAnnouncedAtMs,
      realStreamStatus,
      activeRealStation,
      activePreset,
      hostName,
      broadcastLang,
      currentTrack,
      nextTrack,
      ytProgress,
      queue,
      currentTrackIndex,
      streamErrorCount,
      jevParams,
      activateYouTubeSimulationFallback,
      triggerAiAnnouncement,
    ],
  );

  const connectRealStation = useCallback(
    async (station: RealRadioStation) => {
      setMode('real_radio');
      setActiveRealStation(station);
      setFallbackNotice(null);
      setRealStreamError(null);
      setRealStreamLatencyMs(null);
      setRealStreamStatus('probing');
      setYtIsPlaying(false);

      try {
        const probeRes = await fetch(
          `/api/radio/probe?url=${encodeURIComponent(station.streamUrl)}`,
        );
        const probeData = await probeRes.json();
        setRealStreamLatencyMs(typeof probeData.latencyMs === 'number' ? probeData.latencyMs : null);

        if (!probeData.reachable) {
          const nextErrCount = streamErrorCount + 1;
          setStreamErrorCount(nextErrCount);
          setRealStreamStatus('error');
          setRealStreamError(
            probeData.error || 'La emisora real no responde o bloqueó la conexión.',
          );
          await runJevEvaluation({
            triggerReason: 'stream_issue',
            overrideMode: 'real_radio',
            overrideStreamHealth: 'offline',
            overrideErrorCount: nextErrCount,
            overrideBufferingMs: probeData.latencyMs || 4500,
          });
          return;
        }

        setRealStreamStatus('connecting');
        if (realAudioRef.current) {
          const proxiedUrl = `/api/radio/stream?url=${encodeURIComponent(station.streamUrl)}`;
          realAudioRef.current.src = proxiedUrl;
          realAudioRef.current.volume = isMuted ? 0 : masterVolume / 100;
          await realAudioRef.current.play();
          setRealStreamStatus('playing');
          setStreamErrorCount(0);
        }
      } catch (err: any) {
        const nextErrCount = streamErrorCount + 1;
        setStreamErrorCount(nextErrCount);
        setRealStreamStatus('error');
        setRealStreamError(err?.message || 'Error iniciando stream de radio real.');
        await runJevEvaluation({
          triggerReason: 'stream_issue',
          overrideMode: 'real_radio',
          overrideStreamHealth: 'offline',
          overrideErrorCount: nextErrCount,
          overrideBufferingMs: 5000,
        });
      }
    },
    [isMuted, masterVolume, streamErrorCount, runJevEvaluation],
  );

  const handleConnectCustomUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customStreamUrl.trim();
    if (!trimmed) return;
    const customStation: RealRadioStation = {
      id: `custom-${Date.now()}`,
      name: trimmed.replace(/^https?:\/\//, '').slice(0, 40),
      country: 'Stream Directo',
      countryCode: 'WEB',
      tags: ['custom', 'live'],
      bitrate: 128,
      codec: 'STREAM',
      streamUrl: trimmed,
      votes: 0,
    };
    connectRealStation(customStation);
  };

  const selectSimulatedPreset = useCallback(
    (
      preset: SimulatedStationPreset,
      autoplay = true,
      targetMode?: 'sonovision' | 'youtube_sim',
    ) => {
      if (realAudioRef.current) {
        realAudioRef.current.pause();
      }
      const nextMode =
        targetMode || (preset.id === 'sim-sonovision-wap' ? 'sonovision' : 'youtube_sim');
      setMode(nextMode);
      setFallbackNotice(null);
      setActivePreset(preset);
      setQueue(preset.tracks);
      setCurrentTrackIndex(0);
      setHostName(preset.defaultHost);
      setJevParams((prev) => ({ ...prev, energyTarget: preset.defaultEnergy }));
      setYtIsPlaying(autoplay);
      if (autoplay) {
        triggerAiAnnouncement({
          intent: nextMode === 'sonovision' ? 'sonovision_ip_wap' : 'station_id',
          overridePreset: preset,
          overrideTrack: preset.tracks[0],
          taskBrief: preset.defaultTaskBrief,
          sourceLinkUrl: preset.sourceUrl,
        });
      }
    },
    [triggerAiAnnouncement],
  );

  const launchSonovisionMission = useCallback(async () => {
    if (realAudioRef.current) {
      realAudioRef.current.pause();
    }
    const preset = SIMULATED_STATION_PRESETS[0];
    setMode('sonovision');
    setActivePreset(preset);
    if (!queue.some((t) => t.videoId === 'BFmEpGYVudY')) {
      setQueue(preset.tracks);
      setCurrentTrackIndex(0);
    }
    setYtIsPlaying(true);

    const activeTrack =
      queue.some((t) => t.videoId === 'BFmEpGYVudY') && currentTrack
        ? currentTrack
        : preset.tracks[0];

    await emitEncryptedWapPacket({
      eventType: 'sonovision_mission_start',
      scriptExcerpt: sonovisionTaskBrief.slice(0, 140),
    });

    runJevEvaluation({
      triggerReason: 'manual_check',
      overrideMode: 'sonovision',
      overrideStreamHealth: 'simulated',
      executeAction: false,
    });

    await triggerAiAnnouncement({
      intent: 'sonovision_ip_wap',
      overridePreset: preset,
      overrideTrack: activeTrack,
      taskBrief: sonovisionTaskBrief,
      sourceLinkUrl: externalAppUrl,
    });
  }, [
    queue,
    currentTrack,
    emitEncryptedWapPacket,
    sonovisionTaskBrief,
    runJevEvaluation,
    triggerAiAnnouncement,
    externalAppUrl,
  ]);

  const handleYouTubeSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = ytSearchQuery.trim();
    if (!q) return;
    setYtSearching(true);
    setYtSearchError(null);
    try {
      const resp = await fetch(`/api/youtube/search?q=${encodeURIComponent(q)}`);
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
      setYtSearchResults(Array.isArray(data.tracks) ? data.tracks : []);
    } catch (err: any) {
      setYtSearchError(err?.message || 'Error buscando videos de YouTube');
    } finally {
      setYtSearching(false);
    }
  };

  const addTrackToQueue = (track: YouTubeTrack, playNow = false) => {
    setQueue((prev) => {
      const existsIdx = prev.findIndex((t) => t.videoId === track.videoId);
      if (existsIdx !== -1) {
        if (playNow) setCurrentTrackIndex(existsIdx);
        return prev;
      }
      const next = [...prev, track];
      if (playNow) {
        setCurrentTrackIndex(next.length - 1);
      }
      return next;
    });
    if (playNow) {
      if (realAudioRef.current) realAudioRef.current.pause();
      if (mode === 'real_radio') setMode('youtube_sim');
      setYtIsPlaying(true);
    }
  };

  const removeTrackFromQueue = (idx: number) => {
    if (queue.length <= 1) return;
    setQueue((prev) => prev.filter((_, i) => i !== idx));
    if (idx < currentTrackIndex) {
      setCurrentTrackIndex((c) => Math.max(0, c - 1));
    } else if (idx === currentTrackIndex) {
      setCurrentTrackIndex(0);
    }
  };

  const handleNextTrack = useCallback(() => {
    if (queue.length === 0) return;
    const nextIdx = (currentTrackIndex + 1) % queue.length;
    setCurrentTrackIndex(nextIdx);
    setYtIsPlaying(true);
    if (jevAutopilot) {
      runJevEvaluation({
        triggerReason: 'track_transition',
        overrideMode: mode === 'sonovision' ? 'sonovision' : 'youtube_sim',
      });
    } else if (autoBroadcastNeuralOnTrackChange) {
      triggerAiAnnouncement({
        intent: 'track_intro',
        overrideTrack: queue[nextIdx],
      });
    }
  }, [
    queue,
    currentTrackIndex,
    jevAutopilot,
    runJevEvaluation,
    mode,
    autoBroadcastNeuralOnTrackChange,
    triggerAiAnnouncement,
  ]);

  // Autonomous JEV periodic cadence loop
  useEffect(() => {
    if (!jevAutopilot) return;
    const isActiveAudio =
      ((mode === 'youtube_sim' || mode === 'sonovision') && ytIsPlaying) ||
      (mode === 'real_radio' && realStreamStatus === 'playing');
    if (!isActiveAudio) return;

    const timer = setInterval(() => {
      const elapsedSinceEval = (Date.now() - lastJevEvalRef.current) / 1000;
      if (elapsedSinceEval >= jevParams.evalCadenceSec && !jevEvaluating && !isHostSpeaking) {
        runJevEvaluation({ triggerReason: 'periodic_cadence' });
      }
    }, 5000);

    return () => clearInterval(timer);
  }, [
    jevAutopilot,
    mode,
    ytIsPlaying,
    realStreamStatus,
    jevParams.evalCadenceSec,
    jevEvaluating,
    isHostSpeaking,
    runJevEvaluation,
  ]);

  const handleSendListenerRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const msg = listenerInput.trim();
    if (!msg) return;
    setListenerInput('');
    const evalMode: 'youtube_sim' | 'sonovision' =
      mode === 'sonovision' ? 'sonovision' : 'youtube_sim';
    if (mode !== 'youtube_sim' && mode !== 'sonovision') {
      setMode('youtube_sim');
      setYtIsPlaying(true);
    }
    const evalResult = await runJevEvaluation({
      triggerReason: 'listener_request',
      listenerMessage: msg,
      overrideMode: evalMode,
      executeAction: false,
    });
    const intent = evalResult?.answers.speech_intent.choice || 'listener_callout';
    await triggerAiAnnouncement({
      intent: intent === 'station_id' ? 'listener_callout' : intent,
      listenerMessage: msg,
    });
  };

  // Stop all scheduled Gemini Live 24kHz PCM audio chunks cleanly
  const clearLiveScheduledAudio = useCallback(() => {
    for (const src of liveScheduledSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    }
    liveScheduledSourcesRef.current.clear();
    liveNextStartTimeRef.current = 0;
    setLiveHostSpeaking(false);
    setLiveVoiceLevel(0);
  }, []);

  const ensureLiveOutputAudioGraph = useCallback(() => {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!liveOutputAudioCtxRef.current || liveOutputAudioCtxRef.current.state === 'closed') {
      const ctx = new AudioCtx({ sampleRate: 24000 });
      const gain = ctx.createGain();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.72;
      const scaled = isMuted ? 0 : Math.max(0, Math.min(1, (masterVolume / 100) * (neuralVoiceGain / 100)));
      gain.gain.value = scaled;
      gain.connect(analyser);
      analyser.connect(ctx.destination);
      liveOutputAudioCtxRef.current = ctx;
      liveOutputGainRef.current = gain;
      liveOutputAnalyserRef.current = analyser;
    }

    if (liveOutputAudioCtxRef.current.state === 'suspended') {
      liveOutputAudioCtxRef.current.resume().catch(() => {});
    }
    return liveOutputAudioCtxRef.current;
  }, [isMuted, masterVolume, neuralVoiceGain]);

  const scheduleLivePcmChunk = useCallback(
    (base64Pcm: string) => {
      const ctx = ensureLiveOutputAudioGraph();
      const gain = liveOutputGainRef.current;
      if (!ctx || !gain) return;

      const float32 = base64Pcm16ToFloat32(base64Pcm);
      if (float32.length === 0) return;

      const buffer = ctx.createBuffer(1, float32.length, 24000);
      buffer.copyToChannel(float32, 0);

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(gain);

      const now = ctx.currentTime;
      const startAt = Math.max(now + 0.015, liveNextStartTimeRef.current);
      liveNextStartTimeRef.current = startAt + buffer.duration;

      liveScheduledSourcesRef.current.add(source);
      setLiveHostSpeaking(true);

      source.onended = () => {
        liveScheduledSourcesRef.current.delete(source);
        if (liveScheduledSourcesRef.current.size === 0) {
          setLiveHostSpeaking(false);
          setLiveVoiceLevel(0);
        }
      };

      source.start(startAt);
    },
    [ensureLiveOutputAudioGraph],
  );

  // Live 24kHz PCM Analyser meter loop
  useEffect(() => {
    if (!liveHostSpeaking || !liveOutputAnalyserRef.current) {
      if (liveVoiceRafRef.current !== null) {
        cancelAnimationFrame(liveVoiceRafRef.current);
        liveVoiceRafRef.current = null;
      }
      setLiveVoiceLevel(0);
      return;
    }

    const analyser = liveOutputAnalyserRef.current;
    const buffer = new Uint8Array(analyser.fftSize);
    let active = true;
    const tick = () => {
      if (!active) return;
      analyser.getByteTimeDomainData(buffer);
      let sumSq = 0;
      for (let i = 0; i < buffer.length; i++) {
        const norm = (buffer[i] - 128) / 128;
        sumSq += norm * norm;
      }
      const rms = Math.sqrt(sumSq / buffer.length);
      setLiveVoiceLevel(Math.min(100, Math.round(rms * 280)));
      liveVoiceRafRef.current = requestAnimationFrame(tick);
    };
    liveVoiceRafRef.current = requestAnimationFrame(tick);
    return () => {
      active = false;
      if (liveVoiceRafRef.current !== null) {
        cancelAnimationFrame(liveVoiceRafRef.current);
        liveVoiceRafRef.current = null;
      }
    };
  }, [liveHostSpeaking]);

  // Keep latest studio action dispatcher in a ref so WebSocket callbacks never capture stale closures
  liveActionHandlerRef.current = (msg: any) => {
    const action = msg.action;
    const args = (msg.args || {}) as Record<string, any>;

    if (action === 'switch_radio_mode' && typeof args.mode === 'string') {
      const target = args.mode as RadioStudioMode;
      if (['sonovision', 'real_radio', 'youtube_sim', 'external_app'].includes(target)) {
        switchMode(target, { keepYoutubePlaying: true });
      }
    } else if (action === 'select_simulated_station' && typeof args.stationId === 'string') {
      const preset = SIMULATED_STATION_PRESETS.find((p) => p.id === args.stationId);
      if (preset) {
        if (realAudioRef.current) realAudioRef.current.pause();
        setMode(preset.id === 'sim-sonovision-wap' ? 'sonovision' : 'youtube_sim');
        setActivePreset(preset);
        setQueue(preset.tracks);
        setCurrentTrackIndex(0);
        setHostName(preset.defaultHost);
        setYtIsPlaying(true);
      }
    } else if (action === 'control_playback') {
      const act = String(args.action || '');
      if (act === 'play') {
        if (mode === 'real_radio' && activeRealStation) connectRealStation(activeRealStation);
        else setYtIsPlaying(true);
      } else if (act === 'pause') {
        if (mode === 'real_radio') {
          realAudioRef.current?.pause();
          setRealStreamStatus('idle');
        } else {
          setYtIsPlaying(false);
        }
      } else if (act === 'next_track') {
        if (queue.length > 0) {
          setCurrentTrackIndex((prev) => (prev + 1) % queue.length);
          setYtIsPlaying(true);
        }
      } else if (act === 'mute') {
        setIsMuted(true);
      } else if (act === 'unmute') {
        setIsMuted(false);
      } else if (act === 'set_volume' && typeof args.volume === 'number') {
        setIsMuted(false);
        setMasterVolume(Math.max(0, Math.min(100, Math.round(args.volume))));
      }
    } else if (action === 'queue_youtube' && msg.track) {
      addTrackToQueue(msg.track as YouTubeTrack, msg.playNow !== false);
    } else if (action === 'connect_real_station' && msg.station) {
      connectRealStation(msg.station as RealRadioStation);
    } else if (action === 'adjust_jev_parameters') {
      setJevParams((prev) => ({
        ...prev,
        ...(typeof args.duckingLevel === 'number'
          ? { duckingLevel: Math.max(5, Math.min(45, Math.round(args.duckingLevel))) }
          : {}),
        ...(typeof args.energyTarget === 'number'
          ? { energyTarget: Math.max(1, Math.min(5, Math.round(args.energyTarget))) }
          : {}),
        ...(typeof args.interjectionThreshold === 'number'
          ? {
              interjectionThreshold: Math.max(
                0.3,
                Math.min(0.9, Number(args.interjectionThreshold)),
              ),
            }
          : {}),
      }));
      if (typeof args.jevAutopilot === 'boolean') {
        setJevAutopilot(args.jevAutopilot);
      }
    } else if (action === 'wap_packet_emitted' && msg.packet) {
      const pkt = msg.packet as EncryptedIpWapPacket;
      setSonovisionPackets((prev) => {
        if (prev.some((p) => p.seq === pkt.seq)) return prev;
        return [pkt, ...prev].slice(0, 15);
      });
    }
  };

  const stopLiveMicrophone = useCallback(() => {
    liveMicEnabledRef.current = false;
    setLiveMicEnabled(false);
    setLiveMicLevel(0);
    if (liveMicProcessorRef.current) {
      try {
        liveMicProcessorRef.current.disconnect();
      } catch {
        // ignore
      }
      liveMicProcessorRef.current.onaudioprocess = null;
      liveMicProcessorRef.current = null;
    }
    if (liveMicStreamRef.current) {
      for (const track of liveMicStreamRef.current.getTracks()) {
        track.stop();
      }
      liveMicStreamRef.current = null;
    }
    if (liveInputAudioCtxRef.current && liveInputAudioCtxRef.current.state !== 'closed') {
      liveInputAudioCtxRef.current.close().catch(() => {});
      liveInputAudioCtxRef.current = null;
    }
  }, []);

  const startLiveMicrophone = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setLiveSessionError('El navegador no soporta captura de micrófono.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        throw new Error('AudioContext no disponible en este navegador.');
      }
      const inputCtx = new AudioCtx({ sampleRate: 16000 });
      if (inputCtx.state === 'suspended') {
        await inputCtx.resume();
      }
      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);

      processor.onaudioprocess = (e) => {
        if (!liveMicEnabledRef.current) return;
        const input = e.inputBuffer.getChannelData(0);
        let sumSq = 0;
        for (let i = 0; i < input.length; i++) {
          sumSq += input[i] * input[i];
        }
        const rms = Math.sqrt(sumSq / input.length);
        setLiveMicLevel(Math.min(100, Math.round(rms * 320)));

        const ws = liveWsRef.current;
        if (ws && ws.readyState === WebSocket.OPEN) {
          const base64 = float32ToBase64Pcm16(input);
          ws.send(JSON.stringify({ type: 'audio', data: base64 }));
        }
      };

      source.connect(processor);
      processor.connect(inputCtx.destination);

      liveMicStreamRef.current = stream;
      liveInputAudioCtxRef.current = inputCtx;
      liveMicProcessorRef.current = processor;
      liveMicEnabledRef.current = true;
      setLiveMicEnabled(true);
    } catch (err: any) {
      liveMicEnabledRef.current = false;
      setLiveMicEnabled(false);
      setLiveSessionError(
        err?.message ||
          'No se pudo acceder al micrófono (puedes seguir comunicándote por texto en vivo).',
      );
    }
  }, []);

  const disconnectLiveHostSession = useCallback(() => {
    stopLiveMicrophone();
    clearLiveScheduledAudio();
    const ws = liveWsRef.current;
    liveWsRef.current = null;
    if (ws) {
      try {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'stop' }));
        }
        ws.close();
      } catch {
        // ignore
      }
    }
    setLiveSessionStatus('disconnected');
  }, [stopLiveMicrophone, clearLiveScheduledAudio]);

  const connectLiveHostSession = useCallback(
    async (opts?: { enableMic?: boolean }) => {
      if (liveSessionStatus === 'connecting' || liveSessionStatus === 'connected') {
        if (opts?.enableMic && !liveMicEnabledRef.current) {
          await startLiveMicrophone();
        }
        return;
      }

      setLiveSessionError(null);
      setLiveSessionStatus('connecting');
      ensureLiveOutputAudioGraph();

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/live-host`;
      const ws = new WebSocket(wsUrl);
      liveWsRef.current = ws;

      ws.onopen = () => {
        const activeLiveHostName = liveHostSlot === 'secondary' ? coHostName : hostName;
        const activeLiveVoice =
          liveHostSlot === 'secondary'
            ? coHostVoiceOverride || undefined
            : neuralVoiceOverride || undefined;
        ws.send(
          JSON.stringify({
            type: 'start',
            hostSlot: liveHostSlot,
            hostName: activeLiveHostName,
            voiceName: activeLiveVoice,
            language: broadcastLang,
            stationName:
              mode === 'real_radio'
                ? activeRealStation?.name || 'Estación Real'
                : activePreset.name,
            trackTitle:
              mode === 'real_radio'
                ? activeRealStation?.name || 'Stream en vivo'
                : currentTrack?.title || activePreset.name,
            mode,
          }),
        );
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'status') {
            if (msg.status === 'connected') {
              setLiveSessionStatus('connected');
              if (opts?.enableMic) {
                void startLiveMicrophone();
              }
            } else if (msg.status === 'connecting') {
              setLiveSessionStatus('connecting');
            } else if (msg.status === 'disconnected') {
              setLiveSessionStatus('disconnected');
              stopLiveMicrophone();
              clearLiveScheduledAudio();
            }
          } else if (msg.type === 'audio' && typeof msg.data === 'string') {
            scheduleLivePcmChunk(msg.data);
          } else if (msg.type === 'interrupted') {
            clearLiveScheduledAudio();
          } else if (msg.type === 'input_transcript' && typeof msg.text === 'string') {
            const text = msg.text.trim();
            if (text) {
              setLiveTranscripts((prev) => {
                const last = prev[0];
                if (last && last.role === 'user') {
                  return [
                    { ...last, text: `${last.text} ${text}`.trim() },
                    ...prev.slice(1),
                  ];
                }
                return [
                  {
                    id: `${Date.now()}-u-${Math.random().toString(36).slice(2, 6)}`,
                    role: 'user',
                    text,
                    timestamp: new Date().toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    }),
                  },
                  ...prev,
                ].slice(0, 30);
              });
            }
          } else if (msg.type === 'output_transcript' && typeof msg.text === 'string') {
            const text = msg.text.trim();
            if (text) {
              setLiveTranscripts((prev) => {
                const last = prev[0];
                if (last && last.role === 'model') {
                  return [
                    { ...last, text: `${last.text} ${text}`.trim() },
                    ...prev.slice(1),
                  ];
                }
                return [
                  {
                    id: `${Date.now()}-m-${Math.random().toString(36).slice(2, 6)}`,
                    role: 'model',
                    text,
                    timestamp: new Date().toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    }),
                  },
                  ...prev,
                ].slice(0, 30);
              });
            }
          } else if (msg.type === 'tool_log') {
            setLiveToolCalls((prev) =>
              [
                {
                  id: String(msg.id || Date.now()),
                  name: String(msg.name || 'tool'),
                  args: (msg.args || {}) as Record<string, unknown>,
                  result: (msg.result || {}) as Record<string, unknown>,
                  timestamp: String(msg.timestamp || ''),
                },
                ...prev,
              ].slice(0, 20),
            );
          } else if (msg.type === 'studio_action') {
            liveActionHandlerRef.current(msg);
          } else if (msg.type === 'error') {
            setLiveSessionError(msg.message || 'Error en cabina Gemini Live.');
            setLiveSessionStatus('error');
          }
        } catch {
          // ignore malformed WS frames
        }
      };

      ws.onerror = () => {
        setLiveSessionError('Error de conexión WebSocket con la cabina en vivo.');
        setLiveSessionStatus('error');
      };

      ws.onclose = () => {
        liveWsRef.current = null;
        stopLiveMicrophone();
        clearLiveScheduledAudio();
        setLiveSessionStatus((prev) => (prev === 'error' ? 'error' : 'disconnected'));
      };
    },
    [
      liveSessionStatus,
      ensureLiveOutputAudioGraph,
      liveHostSlot,
      hostName,
      coHostName,
      neuralVoiceOverride,
      coHostVoiceOverride,
      broadcastLang,
      mode,
      activeRealStation,
      activePreset.name,
      currentTrack?.title,
      startLiveMicrophone,
      stopLiveMicrophone,
      clearLiveScheduledAudio,
      scheduleLivePcmChunk,
    ],
  );

  const toggleLiveMic = useCallback(async () => {
    if (liveMicEnabledRef.current) {
      stopLiveMicrophone();
      return;
    }
    if (liveSessionStatus !== 'connected') {
      await connectLiveHostSession({ enableMic: true });
    } else {
      await startLiveMicrophone();
    }
  }, [liveSessionStatus, connectLiveHostSession, startLiveMicrophone, stopLiveMicrophone]);

  const sendLiveTextTurn = useCallback(
    (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      ensureLiveOutputAudioGraph();
      const ws = liveWsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN || liveSessionStatus !== 'connected') {
        setLiveSessionError('Conecta primero la Cabina en Vivo (gemini-3.8-live).');
        return;
      }
      ws.send(JSON.stringify({ type: 'text', text: clean }));
      setLiveTranscripts((prev) =>
        [
          {
            id: `${Date.now()}-u-${Math.random().toString(36).slice(2, 6)}`,
            role: 'user',
            text: clean,
            timestamp: new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            }),
          },
          ...prev,
        ].slice(0, 30),
      );
    },
    [ensureLiveOutputAudioGraph, liveSessionStatus],
  );

  const playOfficialSonoradioPresentation = useCallback(async () => {
    const preset = SIMULATED_STATION_PRESETS[0];
    const activeTrack =
      queue.some((t) => t.videoId === 'BFmEpGYVudY') && currentTrack
        ? currentTrack
        : preset.tracks[0];

    await emitEncryptedWapPacket({
      eventType: 'sonoradio_official_presentation',
      scriptExcerpt:
        'Presentación oficial: SonoRadio Difusora, la nueva Red de Transmisiones de Ondas de Radio creada en Aguascalientes por Efraín Flores Díaz.',
    });

    if (liveSessionStatus === 'connected' && liveWsRef.current?.readyState === WebSocket.OPEN) {
      sendLiveTextTurn(
        'Di al aire de inmediato la presentación oficial completa: "Bienvenidos a SonoRadio Difusora, la nueva Red de Transmisiones de Ondas de Radio creada en Aguascalientes por Efraín Flores Díaz."',
      );
      return;
    }

    await triggerAiAnnouncement({
      intent: 'official_presentation',
      overridePreset: preset,
      overrideTrack: activeTrack,
      taskBrief: SONORADIO_OFFICIAL_PRESENTATION,
      sourceLinkUrl: externalAppUrl,
    });
  }, [
    queue,
    currentTrack,
    emitEncryptedWapPacket,
    liveSessionStatus,
    sendLiveTextTurn,
    triggerAiAnnouncement,
    externalAppUrl,
  ]);

  // Sync active station / track context to Live Host WebSocket if connected
  useEffect(() => {
    const ws = liveWsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN && liveSessionStatus === 'connected') {
      ws.send(
        JSON.stringify({
          type: 'context_update',
          hostName,
          stationName:
            mode === 'real_radio'
              ? activeRealStation?.name || 'Estación Real'
              : activePreset.name,
          trackTitle:
            mode === 'real_radio'
              ? activeRealStation?.name || 'Stream en vivo'
              : currentTrack?.title || activePreset.name,
        }),
      );
    }
  }, [liveSessionStatus, hostName, mode, activeRealStation, activePreset.name, currentTrack?.title]);

  useEffect(() => {
    return () => {
      disconnectLiveHostSession();
      if (liveOutputAudioCtxRef.current && liveOutputAudioCtxRef.current.state !== 'closed') {
        liveOutputAudioCtxRef.current.close().catch(() => {});
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchMode = useCallback(
    (nextMode: RadioStudioMode, options?: { keepYoutubePlaying?: boolean }) => {
      if (nextMode === 'real_radio') {
        if (!options?.keepYoutubePlaying) setYtIsPlaying(false);
      } else {
        if (realAudioRef.current) realAudioRef.current.pause();
        if (nextMode === 'external_app' && !options?.keepYoutubePlaying) {
          // Keep background YouTube running if already playing so radio persistence holds!
        }
      }
      setMode(nextMode);
    },
    [],
  );

  const toggleMasterPlay = useCallback(() => {
    if (mode === 'real_radio') {
      if (!activeRealStation) return;
      if (realStreamStatus === 'playing') {
        realAudioRef.current?.pause();
        setRealStreamStatus('idle');
      } else {
        connectRealStation(activeRealStation);
      }
    } else {
      setYtIsPlaying((prev) => !prev);
    }
  }, [mode, activeRealStation, realStreamStatus, connectRealStation]);

  const isCurrentlyPlaying =
    mode === 'real_radio' ? realStreamStatus === 'playing' : ytIsPlaying;

  const hasActiveBackgroundAudio =
    ytIsPlaying ||
    realStreamStatus === 'playing' ||
    isHostSpeaking ||
    isCoHostSpeaking ||
    liveHostSpeaking ||
    liveSessionStatus === 'connected';

  // Browser MediaSession API integration for persistent background audio controls
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    try {
      ms.metadata = new MediaMetadata({
        title:
          mode === 'real_radio'
            ? activeRealStation?.name || 'Estación en Vivo'
            : currentTrack?.title || activePreset.name,
        artist:
          mode === 'real_radio'
            ? activeRealStation?.country || 'Radio Real'
            : `${hostName} & ${coHostName} · ${activePreset.name}`,
        album: activePreset.frequency,
        artwork: currentTrack?.thumbnail
          ? [{ src: currentTrack.thumbnail, sizes: '480x360', type: 'image/jpeg' }]
          : undefined,
      });
      ms.playbackState =
        isCurrentlyPlaying || isHostSpeaking || isCoHostSpeaking || liveHostSpeaking
          ? 'playing'
          : 'paused';
      ms.setActionHandler('play', () => {
        if (mode === 'real_radio') {
          if (activeRealStation) connectRealStation(activeRealStation);
        } else {
          setYtIsPlaying(true);
        }
      });
      ms.setActionHandler('pause', () => {
        if (mode === 'real_radio') {
          realAudioRef.current?.pause();
          setRealStreamStatus('idle');
        } else {
          setYtIsPlaying(false);
        }
      });
      ms.setActionHandler('nexttrack', () => {
        handleNextTrack();
      });
    } catch {
      // ignore unsupported MediaSession environments
    }
  }, [
    mode,
    activeRealStation,
    currentTrack,
    activePreset,
    hostName,
    isCurrentlyPlaying,
    isHostSpeaking,
    liveHostSpeaking,
    connectRealStation,
    handleNextTrack,
  ]);

  const value: PersistentRadioContextValue = {
    mode,
    setMode,
    switchMode,
    externalAppUrl,
    setExternalAppUrl,
    externalAppInput,
    setExternalAppInput,
    realStations,
    stationsSource,
    stationsLoading,
    stationsError,
    stationSearch,
    setStationSearch,
    genreFilter,
    setGenreFilter,
    countryFilter,
    setCountryFilter,
    customStreamUrl,
    setCustomStreamUrl,
    activeRealStation,
    realStreamStatus,
    realStreamError,
    realStreamLatencyMs,
    streamErrorCount,
    fallbackNotice,
    setFallbackNotice,
    loadRealStations,
    connectRealStation,
    handleConnectCustomUrl,
    activePreset,
    queue,
    currentTrackIndex,
    setCurrentTrackIndex,
    currentTrack,
    nextTrack,
    ytIsPlaying,
    setYtIsPlaying,
    ytPlayerState,
    ytProgress,
    showYtMonitor,
    setShowYtMonitor,
    ytSearchQuery,
    setYtSearchQuery,
    ytSearchResults,
    ytSearching,
    ytSearchError,
    selectSimulatedPreset,
    handleYouTubeSearch,
    addTrackToQueue,
    removeTrackFromQueue,
    handleNextTrack,
    activateYouTubeSimulationFallback,
    hostName,
    setHostName,
    broadcastLang,
    setBroadcastLang,
    masterVolume,
    setMasterVolume,
    isMuted,
    setIsMuted,
    isHostSpeaking,
    isAnnouncingLoading,
    announcerError,
    neuralPlaybackNotice,
    setNeuralPlaybackNotice,
    listenerInput,
    setListenerInput,
    neuralSpeechInput,
    setNeuralSpeechInput,
    neuralVoiceOverride,
    setNeuralVoiceOverride,
    neuralStyleOverride,
    setNeuralStyleOverride,
    neuralVoiceGain,
    setNeuralVoiceGain,
    autoBroadcastNeuralOnTrackChange,
    setAutoBroadcastNeuralOnTrackChange,
    audioOutputDevices,
    selectedAudioOutputId,
    audioSinkSupported,
    neuralAnalyserLevel,
    latestNeuralEntry,
    announcerLogs,
    triggerAiAnnouncement,
    speakDirectNeuralText,
    stopNeuralSpeech,
    refreshAudioOutputDevices,
    setAudioOutputDevice,
    playAnnouncerSpeech,
    handleSendListenerRequest,
    hostKeyStatus,
    refreshHostKeyStatus,
    coHostName,
    setCoHostName,
    coHostVoiceOverride,
    setCoHostVoiceOverride,
    coHostStyleOverride,
    setCoHostStyleOverride,
    coHostVoiceGain,
    setCoHostVoiceGain,
    coHostAudioOutputId,
    setCoHostAudioDevice,
    isCoHostSpeaking,
    isCoHostLoading,
    coHostError,
    coHostPlaybackNotice,
    setCoHostPlaybackNotice,
    coHostAnalyserLevel,
    coHostSpeechInput,
    setCoHostSpeechInput,
    latestCoHostEntry,
    dualDialogueLoading,
    speakDirectCoHostNeuralText,
    triggerCoHostAnnouncement,
    triggerDualHostsBroadcast,
    playCoHostSpeech,
    stopCoHostSpeech,
    liveHostSlot,
    setLiveHostSlot,
    jevParams,
    setJevParams,
    jevAutopilot,
    setJevAutopilot,
    jevEvaluating,
    jevResult,
    jevError,
    runJevEvaluation,
    sonovisionTaskBrief,
    setSonovisionTaskBrief,
    sonovisionNetwork,
    sonovisionProbe,
    sonovisionPackets,
    sonovisionSseConnected,
    packetVerificationStatus,
    refreshSonovisionNetwork,
    probeSonovisionNode,
    emitEncryptedWapPacket,
    verifyWapPacket,
    launchSonovisionMission,
    playOfficialSonoradioPresentation,
    liveSessionStatus,
    liveSessionError,
    liveMicEnabled,
    liveHostSpeaking,
    liveVoiceLevel,
    liveMicLevel,
    liveTranscripts,
    liveToolCalls,
    livePromptInput,
    setLivePromptInput,
    connectLiveHostSession,
    disconnectLiveHostSession,
    toggleLiveMic,
    sendLiveTextTurn,
    toggleMasterPlay,
    isCurrentlyPlaying,
    hasActiveBackgroundAudio,
  };

  return (
    <PersistentRadioContext.Provider value={value}>
      {children}

      {/* Root-mounted YouTube Background Player: NEVER unmounts across view or tab switches */}
      <YouTubeBackgroundPlayer
        videoId={currentTrack?.videoId || null}
        isPlaying={ytIsPlaying}
        targetVolume={effectiveYtVolume}
        showMonitor={showYtMonitor}
        onCloseMonitor={() => setShowYtMonitor(false)}
        onStateChange={(st) => {
          setYtPlayerState(st);
          if (st === 'ended') {
            handleNextTrack();
          }
        }}
        onProgress={(elapsedSec, durationSec) => {
          setYtProgress({ elapsedSec, durationSec });
        }}
        onError={(_code, msg) => {
          setAnnouncerError(`${msg} Saltando a siguiente pista...`);
          if (queue.length > 1) {
            handleNextTrack();
          }
        }}
      />

      {/* Root-mounted Audio Elements for Real Radio Stream & Gemini Neural TTS Announcer */}
      <audio
        ref={realAudioRef}
        onPlaying={() => {
          setRealStreamStatus('playing');
          if (bufferingTimerRef.current) {
            clearTimeout(bufferingTimerRef.current);
            bufferingTimerRef.current = null;
          }
          bufferingStartRef.current = null;
        }}
        onWaiting={() => {
          if (mode !== 'real_radio') return;
          setRealStreamStatus('buffering');
          if (!bufferingStartRef.current) bufferingStartRef.current = Date.now();
          if (!bufferingTimerRef.current) {
            bufferingTimerRef.current = setTimeout(() => {
              const bufferedFor = bufferingStartRef.current
                ? Date.now() - bufferingStartRef.current
                : 5000;
              runJevEvaluation({
                triggerReason: 'stream_issue',
                overrideMode: 'real_radio',
                overrideStreamHealth: 'degraded',
                overrideBufferingMs: bufferedFor,
              });
            }, 5000);
          }
        }}
        onError={() => {
          if (mode !== 'real_radio') return;
          const nextErr = streamErrorCount + 1;
          setStreamErrorCount(nextErr);
          setRealStreamStatus('error');
          setRealStreamError('El stream de radio real se desconectó.');
          runJevEvaluation({
            triggerReason: 'stream_issue',
            overrideMode: 'real_radio',
            overrideStreamHealth: 'offline',
            overrideErrorCount: nextErr,
            overrideBufferingMs: 5000,
          });
        }}
        className="hidden"
      />
      <audio
        ref={hostAudioRef}
        onEnded={() => setIsHostSpeaking(false)}
        onError={() => setIsHostSpeaking(false)}
        className="hidden"
      />
      <audio
        ref={coHostAudioRef}
        onEnded={() => setIsCoHostSpeaking(false)}
        onError={() => setIsCoHostSpeaking(false)}
        className="hidden"
      />
    </PersistentRadioContext.Provider>
  );
};

export function usePersistentRadio(): PersistentRadioContextValue {
  const ctx = useContext(PersistentRadioContext);
  if (!ctx) {
    throw new Error('usePersistentRadio must be used inside PersistentRadioProvider');
  }
  return ctx;
}
