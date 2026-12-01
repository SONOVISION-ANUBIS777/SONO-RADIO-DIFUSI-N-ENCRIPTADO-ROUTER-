import React, { useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRightLeft,
  Check,
  ChevronLeft,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Headphones,
  Loader2,
  Lock,
  Mic,
  MicOff,
  Pause,
  PhoneCall,
  PhoneOff,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Router,
  Search,
  Send,
  ShieldCheck,
  SkipForward,
  Sliders,
  Square,
  Terminal,
  Trash2,
  Volume2,
  VolumeX,
  WifiOff,
  Youtube,
} from 'lucide-react';
import {
  AI_HOST_PERSONAS,
  CO_HOST_PERSONAS,
  NEURAL_VOICE_OPTIONS,
  SIMULATED_STATION_PRESETS,
} from '../radioPresets';
import { usePersistentRadio } from '../context/PersistentRadioContext';

interface LiveRadioStudioProps {
  onBackToGenerator: () => void;
}

const GENRE_FILTERS = [
  { id: 'all', label: 'Todos' },
  { id: 'electronic', label: 'Electrónica' },
  { id: 'lofi', label: 'Lo-Fi' },
  { id: 'jazz', label: 'Jazz' },
  { id: 'rock', label: 'Rock / Indie' },
  { id: 'ambient', label: 'Ambient' },
  { id: 'news', label: 'Noticias' },
  { id: 'pop', label: 'Pop / Hits' },
];

const COUNTRY_FILTERS = [
  { id: 'all', label: 'Global' },
  { id: 'ES', label: 'España' },
  { id: 'MX', label: 'México' },
  { id: 'AR', label: 'Argentina' },
  { id: 'CO', label: 'Colombia' },
  { id: 'US', label: 'EE. UU.' },
  { id: 'FR', label: 'Francia' },
  { id: 'GB', label: 'Reino Unido' },
];

function formatDurationSec(sec: number): string {
  const whole = Math.max(0, Math.floor(sec));
  const m = Math.floor(whole / 60);
  const s = whole % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const LiveRadioStudio: React.FC<LiveRadioStudioProps> = ({ onBackToGenerator }) => {
  const {
    mode,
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
  } = usePersistentRadio();

  const [showInlineExternalPreview, setShowInlineExternalPreview] = useState(false);
  const [copiedEndpoint, setCopiedEndpoint] = useState<string | null>(null);

  const sonovisionPreset = SIMULATED_STATION_PRESETS[0];

  const copyText = (value: string) => {
    navigator.clipboard
      ?.writeText(value)
      .then(() => {
        setCopiedEndpoint(value);
        setTimeout(() => setCopiedEndpoint(null), 1800);
      })
      .catch(() => {});
  };

  return (
    <div className="fixed inset-0 w-full h-full bg-[#090a0d] text-white overflow-hidden font-sans flex flex-col">
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_top_left,_rgba(66,133,244,0.12),_transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(52,168,83,0.08),_transparent_50%)]" />

      {/* 3-Zone Top Header */}
      <header className="relative z-20 flex items-center justify-between gap-6 px-6 py-4 border-b border-white/10 bg-black/65 backdrop-blur-xl shrink-0">
        <button
          type="button"
          onClick={onBackToGenerator}
          className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0 flex items-center gap-2 hover:text-white/80 transition-colors cursor-pointer"
        >
          <Radio className="w-4 h-4 text-[#4285f4]" />
          <span>Remix AI Talk Radio</span>
        </button>

        <nav className="flex items-center gap-6 text-sm font-medium overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => switchMode('sonovision', { keepYoutubePlaying: true })}
            className={`whitespace-nowrap shrink-0 pb-0.5 border-b-2 transition-colors cursor-pointer ${
              mode === 'sonovision'
                ? 'text-white border-[#34a853]'
                : 'text-white/55 border-transparent hover:text-white'
            }`}
          >
            Sonovisión IP-WAP
          </button>
          <button
            type="button"
            onClick={() => switchMode('real_radio')}
            className={`whitespace-nowrap shrink-0 pb-0.5 border-b-2 transition-colors cursor-pointer ${
              mode === 'real_radio'
                ? 'text-white border-[#4285f4]'
                : 'text-white/55 border-transparent hover:text-white'
            }`}
          >
            Estaciones Reales
          </button>
          <button
            type="button"
            onClick={() => switchMode('youtube_sim', { keepYoutubePlaying: true })}
            className={`whitespace-nowrap shrink-0 pb-0.5 border-b-2 transition-colors cursor-pointer ${
              mode === 'youtube_sim'
                ? 'text-white border-[#ea4335]'
                : 'text-white/55 border-transparent hover:text-white'
            }`}
          >
            Simulador YouTube + IA
          </button>
          <button
            type="button"
            onClick={() => switchMode('external_app', { keepYoutubePlaying: true })}
            className={`whitespace-nowrap shrink-0 pb-0.5 border-b-2 transition-colors cursor-pointer ${
              mode === 'external_app'
                ? 'text-white border-[#fbbc04]'
                : 'text-white/55 border-transparent hover:text-white'
            }`}
          >
            Radio Web Externa
          </button>
          <button
            type="button"
            onClick={() => switchMode('podcast', { keepYoutubePlaying: true })}
            className={`whitespace-nowrap shrink-0 pb-0.5 border-b-2 transition-colors cursor-pointer ${
              mode === 'podcast'
                ? 'text-white border-[#f43f5e]'
                : 'text-white/55 border-transparent hover:text-white'
            }`}
          >
            Podcast & Debate Tech
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              const appletId = '128de1d9-7d4f-4acb-b1fc-f7234c5cc5d8';
              const buildUrl = `https://ai.studio/build?clone=${appletId}`;
              window.open(buildUrl, '_blank');
            }}
            className="px-4 py-2 text-xs font-semibold text-black bg-white hover:bg-white/90 rounded-lg transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer shadow-lg"
            title="Exportar y clonar el proyecto completo a tu cuenta de Google AI Studio"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Exportar a mi AI Studio</span>
          </button>
          <button
            type="button"
            onClick={onBackToGenerator}
            className="px-4 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/15 border border-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Generador de Shows</span>
          </button>
        </div>
      </header>

      {/* Main Studio Scroll Area */}
      <main className="relative z-10 flex-1 overflow-y-auto px-6 py-6 pb-32">
        <div className="max-w-[1380px] mx-auto space-y-6">
          {fallbackNotice && (
            <div className="flex items-center justify-between gap-4 px-5 py-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-100 text-xs">
              <div className="flex items-center gap-3">
                <ArrowRightLeft className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{fallbackNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setFallbackNotice(null)}
                className="text-amber-300 hover:text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          )}

          {/* 2-Column Studio Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* LEFT COLUMN */}
            <div className="xl:col-span-7 space-y-6">
              {mode === 'podcast' ? (
                <section className="rounded-2xl bg-[#111318] border border-white/10 p-6 space-y-6">
                  {/* Podcast Header */}
                  <div className="flex flex-col sm:flex-row items-start gap-5 border-b border-white/10 pb-5">
                    <div className="w-24 h-24 rounded-xl overflow-hidden shrink-0 border border-white/10 bg-gradient-to-br from-[#f43f5e] to-[#4285f4] flex items-center justify-center">
                      <Mic className="w-10 h-10 text-white" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="text-xs font-mono text-[#f43f5e] tabular-nums">
                        SONORADIO PODCAST & TECH DEBATES · API Keys 1 a 5 (Rotación Neural)
                      </div>
                      <h1 className="text-xl font-bold tracking-tight text-white">
                        Estudio de Podcasting y Debate Tecnológico IA
                      </h1>
                      <div className="text-xs font-medium text-[#93c5fd]">
                        Creado en Aguascalientes por Efraín Flores Díaz · Debate en Tiempo Real
                      </div>
                      <p className="text-xs text-white/65 leading-relaxed">
                        Estudio autónomo de debate entre la Locutora Principal (Valeria / Host 1) y la Co-locutora Secundaria (Camila / Host 2) utilizando la piscina de rotación de API Keys (api_key_2..5) para debatir sobre la arquitectura IP-WAP, la consciencia de la IA y el futuro del audio neural.
                      </p>
                    </div>
                  </div>

                  {/* Debate Topic Selector */}
                  <div className="p-4 rounded-xl bg-black/40 border border-white/10 space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold text-white">Selecciona o Escribe un Tema de Debate</h2>
                      <span className="text-xs font-mono text-white/50">Host #1 & Host #2</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {[
                        'Arquitectura IP-WAP vs Antenas RF tradicionales en SonosRadio',
                        'La Consciencia de la IA y Agentes Autónomos en Streaming',
                        'Privacidad y Redes Locales enrutadas sin servidores centrales',
                        'El Futuro del Audio Neural con rotación de API Keys (2-5)',
                      ].map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setSonovisionTaskBrief(t)}
                          className={`p-3 rounded-xl text-left border text-xs transition-colors cursor-pointer ${
                            sonovisionTaskBrief === t
                              ? 'bg-[#f43f5e]/15 border-[#f43f5e]/40 text-white font-semibold'
                              : 'bg-black/40 border-white/10 text-white/70 hover:text-white hover:bg-white/5'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>

                    <textarea
                      rows={2}
                      value={sonovisionTaskBrief}
                      onChange={(e) => setSonovisionTaskBrief(e.target.value)}
                      placeholder="Escribe un tema o pregunta para el debate entre las dos IA..."
                      className="w-full bg-[#090a0d] border border-white/10 rounded-xl p-3 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-[#f43f5e]"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <div className="text-xs text-white/55 font-mono">
                        Estado Claves: {hostKeyStatus.activeKeyCount} API Keys activas en rotación ({hostKeyStatus.secondaryEnvVar})
                      </div>
                      <button
                        type="button"
                        onClick={() => triggerDualHostsBroadcast(sonovisionTaskBrief)}
                        disabled={dualDialogueLoading}
                        className="px-5 py-2.5 rounded-xl bg-[#f43f5e] hover:bg-[#e11d48] disabled:opacity-50 text-white text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer transition-colors shadow-lg"
                      >
                        {dualDialogueLoading ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Mic className="w-4 h-4" />
                        )}
                        <span>Iniciar Debate / Podcast Dual en Vivo</span>
                      </button>
                    </div>
                  </div>

                  {/* Dual Hosts Meter & Dialogue Live View */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Host #1 Valeria */}
                    <div className="p-4 rounded-xl bg-black/40 border border-white/10 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className={`w-3 h-3 rounded-full ${isHostSpeaking ? 'bg-[#34a853] animate-pulse' : 'bg-white/30'}`} />
                          <span className="text-xs font-bold text-white">Host #1: Valeria (Primary)</span>
                        </div>
                        <span className="text-[11px] font-mono text-[#34a853]">{neuralAnalyserLevel}% NIVEL</span>
                      </div>
                      <div className="text-xs text-white/60">
                        Voz neural Aoede · Guión y síntesis principal sobre SonoRadio y tecnología.
                      </div>
                      <button
                        type="button"
                        onClick={() => triggerAiAnnouncement({ intent: 'track_intro', taskBrief: sonovisionTaskBrief })}
                        disabled={isAnnouncingLoading}
                        className="w-full py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {isAnnouncingLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mic className="w-3.5 h-3.5" />}
                        <span>Hacer intervención (Valeria)</span>
                      </button>
                    </div>

                    {/* Host #2 Camila */}
                    <div className="p-4 rounded-xl bg-black/40 border border-white/10 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className={`w-3 h-3 rounded-full ${isCoHostSpeaking ? 'bg-[#f43f5e] animate-pulse' : 'bg-white/30'}`} />
                          <span className="text-xs font-bold text-white">Host #2: Camila (Rotación api_key_2)</span>
                        </div>
                        <span className="text-[11px] font-mono text-[#f43f5e]">{coHostAnalyserLevel}% NIVEL</span>
                      </div>
                      <div className="text-xs text-white/60">
                        Voz neural Leda · Contraargumento técnico y debate dinámico en cabina.
                      </div>
                      <button
                        type="button"
                        onClick={() => triggerCoHostAnnouncement({ intent: 'cohost_debate', listenerMessage: sonovisionTaskBrief })}
                        disabled={isCoHostLoading}
                        className="w-full py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {isCoHostLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mic className="w-3.5 h-3.5" />}
                        <span>Réplica y Debate (Camila)</span>
                      </button>
                    </div>
                  </div>
                </section>
              ) : mode === 'sonovision' ? (
                <section className="rounded-2xl bg-[#111318] border border-white/10 p-6 space-y-6">
                  {/* Station Header */}
                  <div className="flex flex-col sm:flex-row items-start gap-5 border-b border-white/10 pb-5">
                    <div className="w-24 h-24 rounded-xl overflow-hidden shrink-0 border border-white/10 bg-black">
                      <img
                        src={sonovisionPreset.coverImage}
                        alt={sonovisionPreset.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="text-xs font-mono text-[#34a853] tabular-nums">
                        {sonovisionPreset.frequency} · {sonovisionNetwork?.encryption.algorithm || 'AES-256-GCM'} ·{' '}
                        {sonovisionSseConnected ? 'Túnel SSE Activo' : 'Conectando túnel...'}
                      </div>
                      <h1 className="text-xl font-bold tracking-tight text-white">
                        {sonovisionPreset.name}
                      </h1>
                      <div className="text-xs font-medium text-[#93c5fd]">
                        Creada en Aguascalientes por Efraín Flores Díaz · Red de Transmisiones de Ondas de Radio
                      </div>
                      <p className="text-xs text-white/65 leading-relaxed">
                        Radiodifusora web por redes y encriptado IP-WAP de router Wi-Fi en lugar de costosas antenas RF, operada por locutora IA con voz neural real y reproducción persistente de YouTube en segundo plano.
                      </p>
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <button
                          type="button"
                          disabled={isAnnouncingLoading}
                          onClick={playOfficialSonoradioPresentation}
                          className="px-3.5 py-1.5 rounded-lg bg-[#34a853] hover:bg-[#2d9348] disabled:opacity-50 text-black text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          {isAnnouncingLoading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                          <span>Presentación Oficial SonoRadio Difusora (IA)</span>
                        </button>
                        <a
                          href={externalAppUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-semibold text-white whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Abrir App Sonovisión</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => setShowInlineExternalPreview((v) => !v)}
                          className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-white/85 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {showInlineExternalPreview ? 'Ocultar visor integrado' : 'Ver visor integrado'}
                        </button>
                        <button
                          type="button"
                          onClick={() => probeSonovisionNode(externalAppUrl)}
                          className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-white/80 whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Verificar Enlace</span>
                        </button>
                      </div>
                      {sonovisionProbe && (
                        <div className="text-[11px] font-mono tabular-nums text-white/50">
                          Nodo enlazado: HTTP {sonovisionProbe.statusCode} · {sonovisionProbe.latencyMs} ms ·{' '}
                          {sonovisionProbe.note}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Optional Inline Architecture Visor (keeps YouTube running in background) */}
                  {showInlineExternalPreview && (
                    <div className="rounded-xl overflow-hidden border border-white/10 bg-black h-[340px]">
                      <iframe
                        src={externalAppUrl}
                        title="Arquitectura Radio Web Sonovisión"
                        className="w-full h-full border-0"
                        allow="autoplay; microphone; encrypted-media"
                      />
                    </div>
                  )}

                  {/* Neural AI Locutora Mission Card */}
                  <div className="p-4 rounded-xl bg-black/40 border border-white/10 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-bold text-white">
                          Locutora IA con Voz Neural Real · Tarea Asignada
                        </h2>
                        <p className="text-xs text-white/55">
                          Sintetizador neural Gemini (`gemini-3.8-flash-tts`) + guionista (`gemini-4-hydrogen`)
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={launchSonovisionMission}
                        disabled={isAnnouncingLoading}
                        className="px-4 py-2.5 rounded-xl bg-[#34a853] hover:bg-[#2d9248] disabled:opacity-50 text-black text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        {isAnnouncingLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Mic className="w-3.5 h-3.5" />
                        )}
                        <span>Asignar Tarea y Lanzar Emisión Neural</span>
                      </button>
                    </div>

                    <textarea
                      rows={3}
                      value={sonovisionTaskBrief}
                      onChange={(e) => setSonovisionTaskBrief(e.target.value)}
                      placeholder="Describe la tarea de transmisión para la locutora IA..."
                      className="w-full bg-[#090a0d] border border-white/10 rounded-xl p-3 text-xs text-white/90 leading-relaxed focus:outline-none focus:border-[#34a853]"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="text-xs text-white/55 block">Locutora Neural</label>
                        <select
                          value={hostName}
                          onChange={(e) => setHostName(e.target.value as any)}
                          className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#4285f4]"
                        >
                          {AI_HOST_PERSONAS.map((h) => (
                            <option key={h.name} value={h.name} className="bg-neutral-900">
                              {h.name} — {h.role}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs text-white/55 block">Idioma de Emisión</label>
                        <div className="flex gap-1.5 p-1 bg-black/50 border border-white/10 rounded-lg">
                          <button
                            type="button"
                            onClick={() => setBroadcastLang('es')}
                            className={`flex-1 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                              broadcastLang === 'es' ? 'bg-white text-black' : 'text-white/60 hover:text-white'
                            }`}
                          >
                            Español
                          </button>
                          <button
                            type="button"
                            onClick={() => setBroadcastLang('en')}
                            className={`flex-1 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                              broadcastLang === 'en' ? 'bg-white text-black' : 'text-white/60 hover:text-white'
                            }`}
                          >
                            English
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Persistent Background YouTube Player Strip */}
                  <div className="p-4 rounded-xl bg-black/40 border border-white/10 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-mono text-white/50 tabular-nums">
                          YouTube Persistente 2° Plano ({ytPlayerState}) · {formatDurationSec(ytProgress.elapsedSec)}
                          {ytProgress.durationSec > 0 ? ` / ${formatDurationSec(ytProgress.durationSec)}` : ''}
                        </div>
                        <div className="text-sm font-bold text-white truncate mt-0.5">
                          {currentTrack?.title || 'Sin pista seleccionada'}
                        </div>
                        <div className="text-xs text-white/55 truncate">
                          {currentTrack?.channel} · Ducking automático al {jevParams.duckingLevel}% cuando habla {hostName}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowYtMonitor((v) => !v)}
                          className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {showYtMonitor ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          <span>{showYtMonitor ? 'Ocultar Video' : 'Ver Video'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setYtIsPlaying((v) => !v)}
                          className="px-3.5 py-2 rounded-lg bg-white text-black hover:bg-white/90 text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {ytIsPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                          <span>{ytIsPlaying ? 'Pausar' : 'Reproducir'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleNextTrack}
                          className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <SkipForward className="w-3.5 h-3.5" />
                          <span>Siguiente</span>
                        </button>
                      </div>
                    </div>

                    {/* Active Playlist Queue */}
                    <div className="border border-white/10 rounded-xl bg-black/30 divide-y divide-white/10 max-h-44 overflow-y-auto">
                      {queue.map((t, idx) => {
                        const active = idx === currentTrackIndex;
                        return (
                          <div
                            key={`${t.videoId}-${idx}`}
                            className={`flex items-center justify-between gap-3 px-3.5 py-2 ${
                              active ? 'bg-[#34a853]/10' : 'hover:bg-white/[0.03]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setCurrentTrackIndex(idx);
                                setYtIsPlaying(true);
                              }}
                              className="min-w-0 flex-1 text-left cursor-pointer"
                            >
                              <div className={`text-xs font-semibold truncate ${active ? 'text-[#6ee7b7]' : 'text-white/85'}`}>
                                {idx + 1}. {t.title}
                              </div>
                              <div className="text-[11px] text-white/45 truncate">
                                {t.channel} · ID {t.videoId}
                              </div>
                            </button>
                            {queue.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeTrackFromQueue(idx)}
                                className="p-1.5 text-white/40 hover:text-red-400 cursor-pointer"
                                title="Quitar de la cola"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Quick YouTube Search / Paste URL */}
                    <form onSubmit={handleYouTubeSearch} className="flex gap-2">
                      <input
                        type="text"
                        value={ytSearchQuery}
                        onChange={(e) => setYtSearchQuery(e.target.value)}
                        placeholder="Agregar enlace de YouTube o buscar música..."
                        className="flex-1 bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#4285f4]"
                      />
                      <button
                        type="submit"
                        disabled={ytSearching}
                        className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {ytSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                        <span>Agregar YouTube</span>
                      </button>
                    </form>

                    {ytSearchError && (
                      <div className="text-xs text-red-300 flex items-center gap-2">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{ytSearchError}</span>
                      </div>
                    )}

                    {ytSearchResults.length > 0 && (
                      <div className="border border-white/10 rounded-xl bg-black/30 divide-y divide-white/10 max-h-44 overflow-y-auto">
                        {ytSearchResults.map((res) => (
                          <div
                            key={res.videoId}
                            className="flex items-center justify-between gap-3 px-3.5 py-2 hover:bg-white/[0.03]"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-semibold text-white truncate">{res.title}</div>
                              <div className="text-[11px] text-white/50 truncate">{res.channel} · {res.durationText}</div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => addTrackToQueue(res, false)}
                                className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] font-medium cursor-pointer"
                              >
                                Cola
                              </button>
                              <button
                                type="button"
                                onClick={() => addTrackToQueue(res, true)}
                                className="px-2.5 py-1 rounded bg-[#4285f4] hover:bg-[#3b78e7] text-[11px] font-semibold text-white cursor-pointer"
                              >
                                Reproducir
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <form onSubmit={handleSendListenerRequest} className="flex gap-2">
                      <input
                        type="text"
                        value={listenerInput}
                        onChange={(e) => setListenerInput(e.target.value)}
                        placeholder="Envía un tema o saludo para la locutora neural al aire..."
                        className="flex-1 bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#4285f4]"
                      />
                      <button
                        type="submit"
                        disabled={isAnnouncingLoading || !listenerInput.trim()}
                        className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Enviar al Aire</span>
                      </button>
                    </form>
                  </div>

                  {/* Encrypted IP-WAP Router Distribution Mesh */}
                  <div className="p-4 rounded-xl bg-black/40 border border-white/10 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <Router className="w-4 h-4 text-[#4285f4]" />
                          <h2 className="text-sm font-bold text-white">
                            Red IP-WAP Encriptada (Router Wi-Fi sin Antenas RF)
                          </h2>
                        </div>
                        <p className="text-xs text-white/55 font-mono tabular-nums mt-0.5">
                          Cifrado {sonovisionNetwork?.encryption.algorithm || 'AES-256-GCM'} · Huella{' '}
                          {sonovisionNetwork?.encryption.keyFingerprint || '...'} · Receptores SSE{' '}
                          {sonovisionNetwork?.connectedListeners ?? 1}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={refreshSonovisionNetwork}
                          className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-white cursor-pointer"
                        >
                          Actualizar IP
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const pkt = await emitEncryptedWapPacket({
                              eventType: 'wap_router_broadcast',
                            });
                            if (pkt) await verifyWapPacket(pkt);
                          }}
                          className="px-3.5 py-1.5 rounded-lg bg-[#4285f4] hover:bg-[#3b78e7] text-white text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>Emitir y Verificar Paquete</span>
                        </button>
                      </div>
                    </div>

                    {packetVerificationStatus && (
                      <div
                        className={`p-3 rounded-lg border text-xs flex items-center gap-2 font-mono ${
                          packetVerificationStatus.verified
                            ? 'bg-[#34a853]/10 border-[#34a853]/30 text-[#6ee7b7]'
                            : 'bg-red-500/10 border-red-500/30 text-red-300'
                        }`}
                      >
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>{packetVerificationStatus.summary}</span>
                      </div>
                    )}

                    {/* Real Host Router Interfaces */}
                    {sonovisionNetwork && sonovisionNetwork.interfaces.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-xs font-semibold text-white/65">
                          Interfaces IPv4 Detectadas para Enlace Router / WAP
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {sonovisionNetwork.interfaces.slice(0, 4).map((iface) => (
                            <div
                              key={`${iface.interfaceName}-${iface.address}`}
                              className="p-2.5 rounded-lg bg-[#090a0d] border border-white/10 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-mono text-white truncate">
                                  {iface.interfaceName} · {iface.address}
                                </div>
                                <div className="text-[11px] font-mono text-white/45 truncate">
                                  {iface.wapStreamUrl}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => copyText(iface.wapStreamUrl)}
                                className="p-1.5 rounded bg-white/5 hover:bg-white/15 text-white/75 shrink-0 cursor-pointer"
                                title="Copiar túnel WAP"
                              >
                                {copiedEndpoint === iface.wapStreamUrl ? (
                                  <Check className="w-3.5 h-3.5 text-[#34a853]" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Recent Encrypted IP-WAP Frames */}
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-white/65">
                        Tramas Encriptadas Recientes (AES-256-GCM)
                      </div>
                      {sonovisionPackets.length === 0 ? (
                        <div className="text-xs text-white/45">
                          Esperando primera trama IP-WAP encriptada...
                        </div>
                      ) : (
                        <div className="border border-white/10 rounded-xl bg-[#090a0d] divide-y divide-white/10 max-h-40 overflow-y-auto">
                          {sonovisionPackets.slice(0, 6).map((pkt) => (
                            <div
                              key={`${pkt.seq}-${pkt.ivHex}`}
                              className="px-3 py-2 flex items-center justify-between gap-3 text-[11px] font-mono tabular-nums"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="text-white/85 truncate">
                                  #{pkt.seq} · IV {pkt.ivHex.slice(0, 12)}… · Tag {pkt.authTagHex.slice(0, 10)}…
                                </div>
                                <div className="text-white/40 truncate">
                                  {pkt.ciphertextB64.slice(0, 48)}…
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => verifyWapPacket(pkt)}
                                className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white font-sans font-semibold shrink-0 cursor-pointer"
                              >
                                Verificar
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </section>
              ) : mode === 'real_radio' ? (
                <section className="rounded-2xl bg-[#111318] border border-white/10 p-6 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
                    <div>
                      <h1 className="text-xl font-bold tracking-tight text-white">
                        Sintonizador de Estaciones Reales
                      </h1>
                      <p className="text-xs text-white/55 mt-1">
                        Conexión directa vía proxy seguro. Si una señal falla, JEV activa la simulación YouTube + Locutora IA.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        activateYouTubeSimulationFallback(
                          activeRealStation,
                          'Simulación YouTube + Locutora IA iniciada manualmente.',
                        )
                      }
                      className="px-4 py-2 rounded-lg bg-[#34a853]/15 hover:bg-[#34a853]/25 text-[#6ee7b7] border border-[#34a853]/30 text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Youtube className="w-3.5 h-3.5" />
                      <span>Simular con YouTube + IA</span>
                    </button>
                  </div>

                  {activeRealStation && (
                    <div className="p-4 rounded-xl bg-black/40 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-block w-2 h-2 rounded-full ${
                              realStreamStatus === 'playing'
                                ? 'bg-[#34a853]'
                                : realStreamStatus === 'error'
                                  ? 'bg-[#ea4335]'
                                  : realStreamStatus === 'probing' ||
                                      realStreamStatus === 'connecting' ||
                                      realStreamStatus === 'buffering'
                                    ? 'bg-[#fbbc04] animate-pulse'
                                    : 'bg-white/30'
                            }`}
                          />
                          <span className="text-sm font-bold text-white truncate">
                            {activeRealStation.name}
                          </span>
                        </div>
                        <div className="text-xs text-white/55 flex flex-wrap items-center gap-2 font-mono tabular-nums">
                          <span>{activeRealStation.country}</span>
                          <span aria-hidden="true">·</span>
                          <span>{activeRealStation.codec}</span>
                          <span aria-hidden="true">·</span>
                          <span>{activeRealStation.bitrate} kbps</span>
                          {realStreamLatencyMs !== null && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{realStreamLatencyMs} ms</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>
                            {realStreamStatus === 'playing'
                              ? 'En vivo'
                              : realStreamStatus === 'probing'
                                ? 'Verificando señal...'
                                : realStreamStatus === 'connecting'
                                  ? 'Conectando...'
                                  : realStreamStatus === 'buffering'
                                    ? 'Almacenando búfer...'
                                    : realStreamStatus === 'error'
                                      ? 'Sin señal'
                                      : 'Listo'}
                          </span>
                        </div>
                        {realStreamError && (
                          <div className="text-xs text-red-300 flex items-center gap-1.5 pt-1">
                            <WifiOff className="w-3.5 h-3.5 shrink-0" />
                            <span>{realStreamError}</span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => triggerAiAnnouncement({ intent: 'station_id' })}
                          disabled={isAnnouncingLoading}
                          className="px-3.5 py-2 rounded-lg bg-[#4285f4] hover:bg-[#3b78e7] disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {isAnnouncingLoading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Mic className="w-3.5 h-3.5" />
                          )}
                          <span>Locutora Neural</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => connectRealStation(activeRealStation)}
                          className="px-4 py-2 rounded-lg bg-white text-black hover:bg-white/90 text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {realStreamStatus === 'probing' || realStreamStatus === 'connecting' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Play className="w-3.5 h-3.5 fill-current" />
                          )}
                          <span>Conectar</span>
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="space-y-3">
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={stationSearch}
                          onChange={(e) => setStationSearch(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') loadRealStations();
                          }}
                          placeholder="Buscar estación real (ej. Radio 3, Jazz, BBC, Los 40...)"
                          className="w-full bg-black/50 border border-white/10 rounded-lg pl-10 pr-3 py-2 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#4285f4]"
                        />
                      </div>
                      <select
                        value={countryFilter}
                        onChange={(e) => {
                          setCountryFilter(e.target.value);
                          loadRealStations({ country: e.target.value });
                        }}
                        className="bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#4285f4]"
                      >
                        {COUNTRY_FILTERS.map((c) => (
                          <option key={c.id} value={c.id} className="bg-neutral-900">
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => loadRealStations()}
                        disabled={stationsLoading}
                        className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-semibold text-white whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {stationsLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="w-3.5 h-3.5" />
                        )}
                        <span>Buscar</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {GENRE_FILTERS.map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => {
                            setGenreFilter(g.id);
                            loadRealStations({ tag: g.id });
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            genreFilter === g.id
                              ? 'bg-[#4285f4] text-white'
                              : 'bg-white/5 text-white/65 hover:text-white hover:bg-white/10'
                          }`}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>

                    <form onSubmit={handleConnectCustomUrl} className="flex gap-2 pt-1">
                      <input
                        type="url"
                        value={customStreamUrl}
                        onChange={(e) => setCustomStreamUrl(e.target.value)}
                        placeholder="O pega una URL directa Icecast/Shoutcast (https://...)"
                        className="flex-1 bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#4285f4]"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Sintonizar URL
                      </button>
                    </form>
                  </div>

                  {stationsError && (
                    <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/25 text-xs text-red-200 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{stationsError}</span>
                    </div>
                  )}

                  <div className="divide-y divide-white/10 border border-white/10 rounded-xl overflow-hidden bg-black/30 max-h-[380px] overflow-y-auto">
                    {stationsLoading ? (
                      <div className="p-8 flex items-center justify-center gap-2 text-xs text-white/50">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Buscando emisoras reales...</span>
                      </div>
                    ) : realStations.length === 0 ? (
                      <div className="p-8 text-center space-y-3">
                        <p className="text-xs text-white/60">
                          No se encontraron emisoras con esos filtros.
                        </p>
                        <button
                          type="button"
                          onClick={() => activateYouTubeSimulationFallback(null)}
                          className="px-4 py-2 rounded-lg bg-white text-black text-xs font-semibold cursor-pointer"
                        >
                          Iniciar Simulación YouTube + IA
                        </button>
                      </div>
                    ) : (
                      realStations.map((st) => {
                        const isSelected = activeRealStation?.id === st.id;
                        return (
                          <div
                            key={st.id}
                            className={`flex items-center justify-between gap-4 px-4 py-3 transition-colors ${
                              isSelected ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-semibold text-white truncate">
                                {st.name}
                              </div>
                              <div className="text-xs text-white/50 truncate flex items-center gap-1.5 mt-0.5 font-mono tabular-nums">
                                <span>{st.countryCode || st.country}</span>
                                <span aria-hidden="true">·</span>
                                <span>{st.codec}</span>
                                <span aria-hidden="true">·</span>
                                <span>{st.bitrate} kbps</span>
                                {st.tags.length > 0 && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-sans truncate">{st.tags.slice(0, 2).join(', ')}</span>
                                  </>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => connectRealStation(st)}
                              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                                isSelected && realStreamStatus === 'playing'
                                  ? 'bg-[#34a853] text-black'
                                  : 'bg-white/10 hover:bg-white/20 text-white'
                              }`}
                            >
                              {isSelected && realStreamStatus === 'playing' ? 'Al Aire' : 'Sintonizar'}
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {stationsSource && (
                    <div className="text-[11px] text-white/40 flex items-center justify-between">
                      <span>Directorio: {stationsSource === 'radio-browser' ? 'Radio Browser Global' : 'Emisoras verificadas'}</span>
                      <span>Si una URL falla, se evaluará respaldo automático con JEV</span>
                    </div>
                  )}
                </section>
              ) : mode === 'external_app' ? (
                <section className="rounded-2xl bg-[#111318] border border-white/10 p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
                    <div>
                      <h1 className="text-xl font-bold tracking-tight text-white">
                        Arquitectura Radio Web Externa
                      </h1>
                      <p className="text-xs text-white/55 mt-1">
                        Tu audio de YouTube y Locutora Neural continúan sonando en segundo plano mientras exploras esta aplicación enlazada.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={externalAppUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Abrir en pestaña
                      </a>
                      <button
                        type="button"
                        onClick={() => switchMode('sonovision', { keepYoutubePlaying: true })}
                        className="px-3.5 py-2 rounded-lg bg-[#34a853]/15 hover:bg-[#34a853]/25 text-[#6ee7b7] border border-[#34a853]/30 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Ir a Sonovisión IP-WAP
                      </button>
                    </div>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const val = externalAppInput.trim();
                      if (/^https?:\/\//i.test(val)) {
                        setExternalAppUrl(val);
                      }
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="url"
                      value={externalAppInput}
                      onChange={(e) => setExternalAppInput(e.target.value)}
                      placeholder="URL de la app web de radio..."
                      className="flex-1 bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#fbbc04]"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-white text-black hover:bg-white/90 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Cargar Enlace
                    </button>
                  </form>

                  <div className="rounded-xl overflow-hidden border border-white/10 bg-black h-[520px]">
                    <iframe
                      src={externalAppUrl}
                      title="Arquitectura Radio Web Externa"
                      className="w-full h-full border-0"
                      allow="autoplay; microphone; encrypted-media; clipboard-read; clipboard-write"
                    />
                  </div>
                </section>
              ) : (
                /* SIMULATED RADIO MODE: YOUTUBE BACKGROUND + AI HOST */
                <section className="rounded-2xl bg-[#111318] border border-white/10 p-6 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
                    <div>
                      <h1 className="text-xl font-bold tracking-tight text-white">
                        Radio Simulada · YouTube en 2° Plano + Locutora IA
                      </h1>
                      <p className="text-xs text-white/55 mt-1">
                        Videos de YouTube reproduciendo audio continuo con atenuación automática (ducking) cuando habla la locutora neural Gemini.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowYtMonitor((v) => !v)}
                      className="px-3.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-white whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {showYtMonitor ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{showYtMonitor ? 'Ocultar Video' : 'Ver Monitor'}</span>
                    </button>
                  </div>

                  {/* Simulated Station Presets Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {SIMULATED_STATION_PRESETS.map((preset) => {
                      const selected = activePreset.id === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => selectSimulatedPreset(preset, true, 'youtube_sim')}
                          className={`text-left p-3 rounded-xl border transition-colors flex items-center gap-3.5 cursor-pointer ${
                            selected
                              ? 'bg-white/[0.08] border-[#34a853]/60'
                              : 'bg-black/30 border-white/10 hover:bg-white/[0.04]'
                          }`}
                        >
                          <div className="w-14 h-14 rounded-lg overflow-hidden shrink-0 bg-neutral-900 border border-white/10">
                            <img
                              src={preset.coverImage}
                              alt={preset.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-mono text-white/50 tabular-nums">
                              {preset.frequency} · {preset.defaultHost}
                            </div>
                            <div className="text-sm font-bold text-white truncate">
                              {preset.name}
                            </div>
                            <div className="text-xs text-white/55 truncate mt-0.5">
                              {preset.genre}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Current Track & Host Control Strip */}
                  <div className="p-4 rounded-xl bg-black/40 border border-white/10 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs text-white/50 font-mono tabular-nums">
                          {activePreset.frequency} · {activePreset.name} · YouTube ({ytPlayerState})
                        </div>
                        <div className="text-sm font-bold text-white truncate mt-0.5">
                          {currentTrack ? currentTrack.title : 'Sin pista en cola'}
                        </div>
                        <div className="text-xs text-white/55 truncate">
                          {currentTrack?.channel} · {formatDurationSec(ytProgress.elapsedSec)}
                          {ytProgress.durationSec > 0 ? ` / ${formatDurationSec(ytProgress.durationSec)}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={handleNextTrack}
                          className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <SkipForward className="w-3.5 h-3.5" />
                          <span>Siguiente</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            triggerAiAnnouncement({
                              intent: 'track_intro',
                            })
                          }
                          disabled={isAnnouncingLoading}
                          className="px-3.5 py-2 rounded-lg bg-[#4285f4] hover:bg-[#3b78e7] disabled:opacity-50 text-xs font-semibold text-white whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {isAnnouncingLoading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Mic className="w-3.5 h-3.5" />
                          )}
                          <span>Hablar Ahora</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-white/10">
                      <div className="space-y-1.5">
                        <label className="text-xs text-white/55 block">Locutora AI</label>
                        <select
                          value={hostName}
                          onChange={(e) => setHostName(e.target.value as any)}
                          className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#4285f4]"
                        >
                          {AI_HOST_PERSONAS.map((h) => (
                            <option key={h.name} value={h.name} className="bg-neutral-900">
                              {h.name} — {h.role}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs text-white/55 block">Idioma de Locución</label>
                        <div className="flex gap-1.5 p-1 bg-black/50 border border-white/10 rounded-lg">
                          <button
                            type="button"
                            onClick={() => setBroadcastLang('es')}
                            className={`flex-1 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                              broadcastLang === 'es' ? 'bg-white text-black' : 'text-white/60 hover:text-white'
                            }`}
                          >
                            Español
                          </button>
                          <button
                            type="button"
                            onClick={() => setBroadcastLang('en')}
                            className={`flex-1 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                              broadcastLang === 'en' ? 'bg-white text-black' : 'text-white/60 hover:text-white'
                            }`}
                          >
                            English
                          </button>
                        </div>
                      </div>
                    </div>

                    <form onSubmit={handleSendListenerRequest} className="flex gap-2">
                      <input
                        type="text"
                        value={listenerInput}
                        onChange={(e) => setListenerInput(e.target.value)}
                        placeholder="Pide un saludo, tema o comentario a la locutora en vivo..."
                        className="flex-1 bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#4285f4]"
                      />
                      <button
                        type="submit"
                        disabled={isAnnouncingLoading || !listenerInput.trim()}
                        className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Enviar al Aire</span>
                      </button>
                    </form>
                  </div>

                  {/* YouTube Search & Queue Management */}
                  <div className="space-y-3">
                    <form onSubmit={handleYouTubeSearch} className="flex gap-2">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={ytSearchQuery}
                          onChange={(e) => setYtSearchQuery(e.target.value)}
                          placeholder="Buscar música en YouTube o pegar enlace de video (https://youtube.com/...)"
                          className="w-full bg-black/50 border border-white/10 rounded-lg pl-10 pr-3 py-2 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#4285f4]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={ytSearching}
                        className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {ytSearching ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Search className="w-3.5 h-3.5" />
                        )}
                        <span>Buscar YouTube</span>
                      </button>
                    </form>

                    {ytSearchError && (
                      <div className="text-xs text-red-300 flex items-center gap-2">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{ytSearchError}</span>
                      </div>
                    )}

                    {ytSearchResults.length > 0 && (
                      <div className="border border-white/10 rounded-xl bg-black/30 divide-y divide-white/10 max-h-56 overflow-y-auto">
                        {ytSearchResults.map((res) => (
                          <div
                            key={res.videoId}
                            className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-white/[0.03]"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-semibold text-white truncate">
                                {res.title}
                              </div>
                              <div className="text-[11px] text-white/50 truncate">
                                {res.channel} · {res.durationText}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => addTrackToQueue(res, false)}
                                className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] font-medium whitespace-nowrap cursor-pointer inline-flex items-center gap-1"
                              >
                                <Plus className="w-3 h-3" />
                                <span>Cola</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => addTrackToQueue(res, true)}
                                className="px-2.5 py-1 rounded bg-[#4285f4] hover:bg-[#3b78e7] text-[11px] font-semibold text-white whitespace-nowrap cursor-pointer"
                              >
                                Reproducir
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-white/70">
                        Cola de Reproducción YouTube ({queue.length})
                      </div>
                      <div className="border border-white/10 rounded-xl bg-black/30 divide-y divide-white/10 max-h-48 overflow-y-auto">
                        {queue.map((t, idx) => {
                          const active = idx === currentTrackIndex;
                          return (
                            <div
                              key={`${t.videoId}-${idx}`}
                              className={`flex items-center justify-between gap-3 px-3.5 py-2 ${
                                active ? 'bg-[#34a853]/10' : 'hover:bg-white/[0.03]'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setCurrentTrackIndex(idx);
                                  setYtIsPlaying(true);
                                }}
                                className="min-w-0 flex-1 text-left cursor-pointer"
                              >
                                <div className={`text-xs font-semibold truncate ${active ? 'text-[#6ee7b7]' : 'text-white/85'}`}>
                                  {idx + 1}. {t.title}
                                </div>
                                <div className="text-[11px] text-white/45 truncate">
                                  {t.channel}
                                </div>
                              </button>
                              {queue.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => removeTrackFromQueue(idx)}
                                  className="p-1.5 text-white/40 hover:text-red-400 cursor-pointer"
                                  title="Quitar de la cola"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {/* Gemini Live Native Audio + Function Calling Studio Booth */}
              <section className="rounded-2xl bg-[#111318] border border-white/10 p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <PhoneCall className="w-4 h-4 text-[#4285f4]" />
                      <h2 className="text-sm font-bold text-white">
                        Cabina en Vivo · AI Locutor Real (Native Audio + Function Calling)
                      </h2>
                    </div>
                    <p className="text-xs text-white/55 font-mono tabular-nums mt-0.5">
                      Modelo gemini-3.8-live · PCM 16 kHz entrada / 24 kHz salida ·{' '}
                      {liveHostSlot === 'secondary' ? `${coHostName} (api_key_2)` : hostName} ·{' '}
                      {liveSessionStatus === 'connected'
                        ? liveHostSpeaking
                          ? 'Locutor hablando al aire'
                          : 'Sesión bidireccional conectada'
                        : liveSessionStatus === 'connecting'
                          ? 'Estableciendo túnel WebSocket...'
                          : liveSessionStatus === 'error'
                            ? 'Error de conexión'
                            : 'Desconectado'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <div className="flex items-center p-0.5 rounded-lg bg-black/50 border border-white/10 text-[11px]">
                      <button
                        type="button"
                        disabled={liveSessionStatus === 'connected' || liveSessionStatus === 'connecting'}
                        onClick={() => setLiveHostSlot('primary')}
                        className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer disabled:opacity-60 ${
                          liveHostSlot === 'primary'
                            ? 'bg-[#4285f4] text-white'
                            : 'text-white/60 hover:text-white'
                        }`}
                      >
                        Canal A ({hostName})
                      </button>
                      <button
                        type="button"
                        disabled={liveSessionStatus === 'connected' || liveSessionStatus === 'connecting'}
                        onClick={() => setLiveHostSlot('secondary')}
                        className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer disabled:opacity-60 ${
                          liveHostSlot === 'secondary'
                            ? 'bg-[#fbbc04] text-black'
                            : 'text-white/60 hover:text-white'
                        }`}
                      >
                        Canal B ({coHostName} · api_key_2)
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={toggleLiveMic}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        liveMicEnabled
                          ? 'bg-[#34a853]/20 border-[#34a853]/50 text-[#6ee7b7]'
                          : 'bg-white/5 hover:bg-white/10 border-white/10 text-white/80'
                      }`}
                    >
                      {liveMicEnabled ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                      <span>{liveMicEnabled ? 'Micrófono ON' : 'Activar Mic'}</span>
                    </button>

                    {liveSessionStatus === 'connected' || liveSessionStatus === 'connecting' ? (
                      <button
                        type="button"
                        onClick={disconnectLiveHostSession}
                        className="px-3.5 py-2 rounded-lg bg-[#ea4335]/20 hover:bg-[#ea4335]/30 border border-[#ea4335]/40 text-red-200 text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <PhoneOff className="w-3.5 h-3.5" />
                        <span>Desconectar</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => connectLiveHostSession({ enableMic: false })}
                        className="px-4 py-2 rounded-lg bg-[#4285f4] hover:bg-[#3b78e7] text-white text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <PhoneCall className="w-3.5 h-3.5" />
                        <span>Conectar Cabina en Vivo</span>
                      </button>
                    )}
                  </div>
                </div>

                {liveSessionError && (
                  <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/25 text-xs text-red-200 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{liveSessionError}</span>
                  </div>
                )}

                {/* Dual Real-Time Meters: 24kHz Native Audio Out & 16kHz Mic In */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-black/40 border border-white/10 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                      <span className="text-white/70">
                        Salida Nativa 24 kHz ({liveHostSlot === 'secondary' ? coHostName : hostName})
                      </span>
                      <span className={liveHostSpeaking ? 'text-[#4285f4]' : 'text-white/40'}>
                        {liveHostSpeaking ? `${liveVoiceLevel}%` : '0%'}
                      </span>
                    </div>
                    <div className="h-6 flex items-end gap-1">
                      {Array.from({ length: 20 }).map((_, idx) => {
                        const weight = 0.5 + 0.5 * Math.sin((idx / 19) * Math.PI);
                        const h = liveHostSpeaking
                          ? Math.max(14, Math.min(100, Math.round(liveVoiceLevel * weight)))
                          : 10;
                        return (
                          <div
                            key={idx}
                            className={`flex-1 rounded-sm transition-all duration-75 ${
                              liveHostSpeaking ? 'bg-[#4285f4]' : 'bg-white/15'
                            }`}
                            style={{ height: `${h}%` }}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-black/40 border border-white/10 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                      <span className="text-white/70">Entrada Micrófono 16 kHz</span>
                      <span className={liveMicEnabled ? 'text-[#34a853]' : 'text-white/40'}>
                        {liveMicEnabled ? `${liveMicLevel}%` : 'Silenciado'}
                      </span>
                    </div>
                    <div className="h-6 flex items-end gap-1">
                      {Array.from({ length: 20 }).map((_, idx) => {
                        const weight = 0.5 + 0.5 * Math.cos((idx / 19) * Math.PI * 0.6);
                        const h = liveMicEnabled
                          ? Math.max(12, Math.min(100, Math.round(liveMicLevel * weight)))
                          : 10;
                        return (
                          <div
                            key={idx}
                            className={`flex-1 rounded-sm transition-all duration-75 ${
                              liveMicEnabled ? 'bg-[#34a853]' : 'bg-white/15'
                            }`}
                            style={{ height: `${h}%` }}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Live Voice/Text Cue & Quick Function Call Triggers */}
                <div className="space-y-2.5">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!livePromptInput.trim()) return;
                      sendLiveTextTurn(livePromptInput);
                      setLivePromptInput('');
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={livePromptInput}
                      onChange={(e) => setLivePromptInput(e.target.value)}
                      placeholder="Habla por micrófono o escribe una orden en vivo al locutor (ej. 'Pon jazz real' o 'Emite trama IP-WAP')..."
                      className="flex-1 bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#4285f4]"
                    />
                    <button
                      type="submit"
                      disabled={liveSessionStatus !== 'connected' || !livePromptInput.trim()}
                      className="px-4 py-2 rounded-lg bg-[#4285f4] hover:bg-[#3b78e7] disabled:opacity-45 text-white text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Enviar en Vivo</span>
                    </button>
                  </form>

                  <div className="flex flex-wrap gap-2">
                    {[
                      {
                        label: 'Presentación SonoRadio Difusora (Aguascalientes)',
                        prompt:
                          'Di al aire la presentación oficial de SonoRadio Difusora, la nueva Red de Transmisiones de Ondas de Radio creada en Aguascalientes por Efraín Flores Díaz, y emite un paquete IP-WAP.',
                      },
                      {
                        label: 'Presenta Sonovisión IP-WAP',
                        prompt: 'Saluda al aire, presenta Radio Web Sonovisión y emite una trama IP-WAP encriptada.',
                      },
                      {
                        label: 'Cambia a Pulso Electrónico',
                        prompt: 'Cambia la estación a Pulso Electrónico FM y coméntalo al aire.',
                      },
                      {
                        label: 'Sintoniza Jazz Real',
                        prompt: 'Busca y sintoniza una estación de radio real de jazz en vivo.',
                      },
                      {
                        label: 'Pon Lo-Fi de YouTube',
                        prompt: 'Busca lofi beats en YouTube, ponlo a sonar ahora y ajusta el ducking al 15%.',
                      },
                    ].map((cue) => (
                      <button
                        key={cue.label}
                        type="button"
                        disabled={liveSessionStatus !== 'connected'}
                        onClick={() => sendLiveTextTurn(cue.prompt)}
                        className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-40 border border-white/10 text-[11px] font-medium text-white/80 whitespace-nowrap cursor-pointer"
                      >
                        {cue.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Split Live Transcripts + Function Calls Inspector */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-white/70">
                      Transcripción Bidireccional en Vivo
                    </div>
                    <div className="border border-white/10 rounded-xl bg-black/35 p-3 space-y-2.5 h-44 overflow-y-auto">
                      {liveTranscripts.length === 0 ? (
                        <p className="text-xs text-white/40">
                          Conecta la cabina para conversar en tiempo real con el locutor neural nativo.
                        </p>
                      ) : (
                        liveTranscripts.map((item) => (
                          <div key={item.id} className="space-y-0.5">
                            <div className="text-[10px] font-mono tabular-nums text-white/45">
                              {item.timestamp} · {item.role === 'user' ? 'Operador / Oyente' : hostName}
                            </div>
                            <p
                              className={`text-xs leading-relaxed ${
                                item.role === 'user' ? 'text-white/75' : 'text-[#93c5fd]'
                              }`}
                            >
                              {item.text}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-white/70">
                      <Terminal className="w-3.5 h-3.5 text-[#fbbc04]" />
                      <span>Function Calls Ejecutados en Vivo ({liveToolCalls.length})</span>
                    </div>
                    <div className="border border-white/10 rounded-xl bg-black/35 p-3 space-y-2.5 h-44 overflow-y-auto">
                      {liveToolCalls.length === 0 ? (
                        <p className="text-xs text-white/40">
                          Las acciones del locutor (cambiar emisora, YouTube, JEV, IP-WAP) aparecerán aquí al ejecutarse.
                        </p>
                      ) : (
                        liveToolCalls.map((call) => (
                          <div
                            key={call.id}
                            className="p-2.5 rounded-lg bg-[#090a0d] border border-white/10 space-y-1 font-mono text-[11px]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[#fbbc04] font-semibold truncate">{call.name}</span>
                              <span className="text-white/40 shrink-0">{call.timestamp}</span>
                            </div>
                            <div className="text-white/60 truncate">
                              args: {JSON.stringify(call.args)}
                            </div>
                            <div className="text-[#6ee7b7] truncate">
                              result: {JSON.stringify(call.result)}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </section>

              {/* Dedicated Real Neural Voice Output Console */}
              <section className="rounded-2xl bg-[#111318] border border-white/10 p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <Headphones className="w-4 h-4 text-[#34a853]" />
                      <h2 className="text-sm font-bold text-white">
                        Salida de Voz Real Neural
                      </h2>
                    </div>
                    <p className="text-xs text-white/55 font-mono tabular-nums mt-0.5">
                      {latestNeuralEntry?.ttsModel || 'gemini-3.8-flash-tts'} ·{' '}
                      {latestNeuralEntry?.sampleRateHz
                        ? `${(latestNeuralEntry.sampleRateHz / 1000).toFixed(0)} kHz WAV`
                        : '24 kHz WAV'}{' '}
                      · Voz {latestNeuralEntry?.voiceName || neuralVoiceOverride || hostName}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setAutoBroadcastNeuralOnTrackChange((v) => !v)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        autoBroadcastNeuralOnTrackChange
                          ? 'bg-[#34a853]/15 text-[#6ee7b7] border-[#34a853]/35'
                          : 'bg-white/5 text-white/55 border-white/10'
                      }`}
                    >
                      {autoBroadcastNeuralOnTrackChange
                        ? 'Auto-Locución: ON'
                        : 'Auto-Locución: OFF'}
                    </button>
                    {isHostSpeaking && (
                      <button
                        type="button"
                        onClick={stopNeuralSpeech}
                        className="px-3 py-1.5 rounded-lg bg-[#ea4335]/20 hover:bg-[#ea4335]/30 border border-[#ea4335]/40 text-red-200 text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Square className="w-3 h-3 fill-current" />
                        <span>Detener Voz</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Web Audio Output Meter */}
                <div className="p-3.5 rounded-xl bg-black/40 border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className="text-white/70">
                      {isHostSpeaking
                        ? `Transmitiendo salida neural (${hostName})`
                        : isAnnouncingLoading
                          ? 'Sintetizando audio neural WAV...'
                          : 'Canal neural listo para emitir'}
                    </span>
                    <span className={isHostSpeaking ? 'text-[#34a853]' : 'text-white/45'}>
                      {isHostSpeaking ? `Nivel RMS ${neuralAnalyserLevel}%` : '0%'}
                    </span>
                  </div>
                  <div className="h-8 flex items-end gap-1 px-1">
                    {Array.from({ length: 28 }).map((_, idx) => {
                      const shape = 0.55 + 0.45 * Math.sin((idx / 27) * Math.PI);
                      const pct = isHostSpeaking
                        ? Math.max(12, Math.min(100, Math.round(neuralAnalyserLevel * shape)))
                        : 10;
                      return (
                        <div
                          key={idx}
                          className={`flex-1 rounded-sm transition-all duration-75 ${
                            isHostSpeaking ? 'bg-[#34a853]' : 'bg-white/15'
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Voice, Style, Gain & System Audio Output Routing */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs text-white/55 block">Voz Neural (Gemini TTS)</label>
                    <select
                      value={neuralVoiceOverride}
                      onChange={(e) => setNeuralVoiceOverride(e.target.value)}
                      className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#34a853]"
                    >
                      {NEURAL_VOICE_OPTIONS.map((v) => (
                        <option key={v.id || 'auto'} value={v.id} className="bg-neutral-900">
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-white/55">Ganancia Salida Neural</span>
                      <span className="font-mono tabular-nums text-white">{neuralVoiceGain}%</span>
                    </div>
                    <input
                      type="range"
                      min={40}
                      max={100}
                      step={2}
                      value={neuralVoiceGain}
                      onChange={(e) => setNeuralVoiceGain(Number(e.target.value))}
                      className="w-full accent-[#34a853] mt-2"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs text-white/55 block">
                      Matiz / Estilo Vocal (Opcional)
                    </label>
                    <input
                      type="text"
                      value={neuralStyleOverride}
                      onChange={(e) => setNeuralStyleOverride(e.target.value)}
                      placeholder="Ej. Cálida locutora FM nocturna, dicción clara"
                      className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#34a853]"
                    />
                  </div>

                  {audioSinkSupported && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs text-white/55 block">
                          Dispositivo de Salida de Audio
                        </label>
                        <button
                          type="button"
                          onClick={refreshAudioOutputDevices}
                          className="text-[11px] text-[#4285f4] hover:text-white cursor-pointer"
                        >
                          Actualizar
                        </button>
                      </div>
                      <select
                        value={selectedAudioOutputId}
                        onChange={(e) => setAudioOutputDevice(e.target.value)}
                        className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#4285f4]"
                      >
                        {audioOutputDevices.length === 0 ? (
                          <option value="default" className="bg-neutral-900">
                            Salida predeterminada del navegador
                          </option>
                        ) : (
                          audioOutputDevices.map((dev) => (
                            <option key={dev.deviceId} value={dev.deviceId} className="bg-neutral-900">
                              {dev.label}
                            </option>
                          ))
                        )}
                      </select>
                    </div>
                  )}
                </div>

                {/* Direct Neural Voice Output Form */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!neuralSpeechInput.trim()) return;
                    speakDirectNeuralText(neuralSpeechInput);
                    setNeuralSpeechInput('');
                  }}
                  className="space-y-2.5 pt-2 border-t border-white/10"
                >
                  <label className="text-xs font-semibold text-white/80 block">
                    Lectura Neural Directa (habla el texto exacto al aire)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={neuralSpeechInput}
                      onChange={(e) => setNeuralSpeechInput(e.target.value)}
                      placeholder="Escribe el anuncio o frase exacta para emitir con voz neural real..."
                      className="flex-1 bg-black/50 border border-white/10 rounded-lg px-3 py-2.5 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#34a853]"
                    />
                    <button
                      type="submit"
                      disabled={isAnnouncingLoading || !neuralSpeechInput.trim()}
                      className="px-4 py-2.5 rounded-lg bg-[#34a853] hover:bg-[#2d9248] disabled:opacity-45 text-black text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {isAnnouncingLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                      <span>Emitir Voz Neural</span>
                    </button>
                  </div>
                </form>

                {neuralPlaybackNotice && (
                  <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 flex items-center justify-between gap-3">
                    <span>{neuralPlaybackNotice}</span>
                    <button
                      type="button"
                      onClick={() => setNeuralPlaybackNotice(null)}
                      className="text-amber-300 hover:text-white font-semibold shrink-0 cursor-pointer"
                    >
                      OK
                    </button>
                  </div>
                )}

                {latestNeuralEntry?.audioDataUrl && (
                  <div className="p-3.5 rounded-xl bg-black/50 border border-[#34a853]/30 space-y-2.5">
                    <div className="flex items-center justify-between gap-3 text-[11px] font-mono tabular-nums text-white/60">
                      <span className="truncate">
                        Última salida neural · {latestNeuralEntry.voiceName || hostName} ·{' '}
                        {latestNeuralEntry.ttsModel || 'gemini-3.8-flash-tts'}
                      </span>
                      <a
                        href={latestNeuralEntry.audioDataUrl}
                        download={`voz-neural-${latestNeuralEntry.voiceName || hostName}.wav`}
                        className="text-[#6ee7b7] hover:text-white font-sans font-semibold inline-flex items-center gap-1 shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Descargar WAV</span>
                      </a>
                    </div>
                    <audio
                      controls
                      src={latestNeuralEntry.audioDataUrl}
                      className="w-full h-9"
                    />
                  </div>
                )}
              </section>

              {/* Secondary AI Locutora #2 Console (api_key_2 + Independent Real Audio Output) */}
              <section className="rounded-2xl bg-[#111318] border border-[#fbbc04]/25 p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <Headphones className="w-4 h-4 text-[#fbbc04]" />
                      <h2 className="text-sm font-bold text-white">
                        Locutora AI #2 · Canal Neural B (api_key_2)
                      </h2>
                    </div>
                    <p className="text-xs text-white/55 font-mono tabular-nums mt-0.5">
                      {hostKeyStatus.secondaryConfigured
                        ? 'Variable servidor api_key_2 activa'
                        : 'Usando respaldo GEMINI_API_KEY (define api_key_2 en Secrets para clave independiente)'}{' '}
                      · Voz {latestCoHostEntry?.voiceName || coHostVoiceOverride || coHostName} · 24 kHz WAV
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={dualDialogueLoading || isAnnouncingLoading || isCoHostLoading}
                      onClick={() => triggerDualHostsBroadcast()}
                      className="px-3.5 py-2 rounded-lg bg-[#fbbc04] hover:bg-[#e5ab00] disabled:opacity-50 text-black text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      {dualDialogueLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Radio className="w-3.5 h-3.5" />
                      )}
                      <span>Dúo en Cabina (1 + 2)</span>
                    </button>

                    <button
                      type="button"
                      disabled={isCoHostLoading}
                      onClick={() => triggerCoHostAnnouncement({ intent: 'cultural_trivia' })}
                      className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-50 border border-white/10 text-xs font-semibold text-white whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {isCoHostLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Mic className="w-3.5 h-3.5" />
                      )}
                      <span>Hablar Locutora #2</span>
                    </button>

                    {isCoHostSpeaking && (
                      <button
                        type="button"
                        onClick={stopCoHostSpeech}
                        className="px-3 py-2 rounded-lg bg-[#ea4335]/20 hover:bg-[#ea4335]/30 border border-[#ea4335]/40 text-red-200 text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Square className="w-3 h-3 fill-current" />
                        <span>Detener</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Live RMS Meter for Locutora #2 */}
                <div className="p-3.5 rounded-xl bg-black/40 border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className="text-white/70">
                      {isCoHostSpeaking
                        ? `Transmitiendo Canal B (${coHostName} · api_key_2)`
                        : isCoHostLoading
                          ? 'Sintetizando audio neural WAV Canal B...'
                          : 'Canal Neural B listo para emitir'}
                    </span>
                    <span className={isCoHostSpeaking ? 'text-[#fbbc04]' : 'text-white/45'}>
                      {isCoHostSpeaking ? `Nivel RMS ${coHostAnalyserLevel}%` : '0%'}
                    </span>
                  </div>
                  <div className="h-7 flex items-end gap-1 px-1">
                    {Array.from({ length: 28 }).map((_, idx) => {
                      const shape = 0.5 + 0.5 * Math.cos((idx / 27) * Math.PI * 0.85);
                      const pct = isCoHostSpeaking
                        ? Math.max(12, Math.min(100, Math.round(coHostAnalyserLevel * shape)))
                        : 10;
                      return (
                        <div
                          key={idx}
                          className={`flex-1 rounded-sm transition-all duration-75 ${
                            isCoHostSpeaking ? 'bg-[#fbbc04]' : 'bg-white/15'
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Locutora #2 Independent Parameters */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs text-white/55 block">Co-Locutora #2</label>
                    <select
                      value={coHostName}
                      onChange={(e) => setCoHostName(e.target.value as any)}
                      className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#fbbc04]"
                    >
                      {CO_HOST_PERSONAS.map((h) => (
                        <option key={h.name} value={h.name} className="bg-neutral-900">
                          {h.name} — {h.voiceLabel}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs text-white/55 block">Voz Neural Canal B</label>
                    <select
                      value={coHostVoiceOverride}
                      onChange={(e) => setCoHostVoiceOverride(e.target.value)}
                      className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#fbbc04]"
                    >
                      {NEURAL_VOICE_OPTIONS.map((v) => (
                        <option key={v.id || 'auto-co'} value={v.id} className="bg-neutral-900">
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-white/55">Ganancia Canal B</span>
                      <span className="font-mono tabular-nums text-white">{coHostVoiceGain}%</span>
                    </div>
                    <input
                      type="range"
                      min={40}
                      max={100}
                      step={2}
                      value={coHostVoiceGain}
                      onChange={(e) => setCoHostVoiceGain(Number(e.target.value))}
                      className="w-full accent-[#fbbc04] mt-2"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs text-white/55 block">
                      Matiz / Estilo Vocal Canal B
                    </label>
                    <input
                      type="text"
                      value={coHostStyleOverride}
                      onChange={(e) => setCoHostStyleOverride(e.target.value)}
                      placeholder="Ej. Co-locutora analítica y cálida"
                      className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#fbbc04]"
                    />
                  </div>

                  {audioSinkSupported && (
                    <div className="space-y-1.5">
                      <label className="text-xs text-white/55 block">
                        Dispositivo de Salida Canal B
                      </label>
                      <select
                        value={coHostAudioOutputId}
                        onChange={(e) => setCoHostAudioDevice(e.target.value)}
                        className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#fbbc04]"
                      >
                        {audioOutputDevices.length === 0 ? (
                          <option value="default" className="bg-neutral-900">
                            Salida predeterminada del navegador
                          </option>
                        ) : (
                          audioOutputDevices.map((dev) => (
                            <option key={dev.deviceId} value={dev.deviceId} className="bg-neutral-900">
                              {dev.label}
                            </option>
                          ))
                        )}
                      </select>
                    </div>
                  )}
                </div>

                {/* Direct Speech Form for Locutora #2 */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!coHostSpeechInput.trim()) return;
                    speakDirectCoHostNeuralText(coHostSpeechInput);
                    setCoHostSpeechInput('');
                  }}
                  className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-white/10"
                >
                  <input
                    type="text"
                    value={coHostSpeechInput}
                    onChange={(e) => setCoHostSpeechInput(e.target.value)}
                    placeholder={`Escribe lo que hablará ${coHostName} usando parámetros de api_key_2...`}
                    className="flex-1 bg-black/50 border border-white/10 rounded-lg px-3 py-2.5 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#fbbc04]"
                  />
                  <button
                    type="submit"
                    disabled={isCoHostLoading || !coHostSpeechInput.trim()}
                    className="px-4 py-2.5 rounded-lg bg-[#fbbc04] hover:bg-[#e5ab00] disabled:opacity-45 text-black text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {isCoHostLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                    <span>Emitir Canal B</span>
                  </button>
                </form>

                {coHostError && (
                  <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/25 text-xs text-red-200 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{coHostError}</span>
                  </div>
                )}

                {coHostPlaybackNotice && (
                  <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 flex items-center justify-between gap-3">
                    <span>{coHostPlaybackNotice}</span>
                    <button
                      type="button"
                      onClick={() => setCoHostPlaybackNotice(null)}
                      className="text-amber-300 hover:text-white font-semibold shrink-0 cursor-pointer"
                    >
                      OK
                    </button>
                  </div>
                )}

                {latestCoHostEntry?.audioDataUrl && (
                  <div className="p-3.5 rounded-xl bg-black/50 border border-[#fbbc04]/30 space-y-2.5">
                    <div className="flex items-center justify-between gap-3 text-[11px] font-mono tabular-nums text-white/60">
                      <span className="truncate">
                        Última salida Canal B · {latestCoHostEntry.hostName} ({latestCoHostEntry.voiceName || coHostName}) ·{' '}
                        {latestCoHostEntry.apiKeySource || 'api_key_2'}
                      </span>
                      <a
                        href={latestCoHostEntry.audioDataUrl}
                        download={`canal-b-${latestCoHostEntry.voiceName || coHostName}.wav`}
                        className="text-[#fbbc04] hover:text-white font-sans font-semibold inline-flex items-center gap-1 shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Descargar WAV</span>
                      </a>
                    </div>
                    <audio
                      controls
                      src={latestCoHostEntry.audioDataUrl}
                      className="w-full h-9"
                    />
                  </div>
                )}
              </section>

              {/* Live AI Announcer Broadcast Feed */}
              <section className="rounded-2xl bg-[#111318] border border-white/10 p-6 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <Mic className="w-4 h-4 text-[#4285f4]" />
                    <h2 className="text-sm font-bold text-white">Bitácora de Locución Neural AI</h2>
                  </div>
                  {(isHostSpeaking || isCoHostSpeaking) && (
                    <span className="text-xs font-mono text-[#34a853] tabular-nums">
                      {isCoHostSpeaking ? `${coHostName} (Canal B)` : hostName} al aire · Ducking {jevParams.duckingLevel}%
                    </span>
                  )}
                </div>

                {announcerError && (
                  <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{announcerError}</span>
                  </div>
                )}

                {announcerLogs.length === 0 ? (
                  <p className="text-xs text-white/45 py-4">
                    Aún no hay intervenciones registradas. Lanza la misión de Sonovisión, escribe en Lectura Neural Directa o presiona "Hablar Ahora".
                  </p>
                ) : (
                  <div className="space-y-3 max-h-64 overflow-y-auto">
                    {announcerLogs.map((log) => (
                      <div
                        key={log.id}
                        className="p-3.5 rounded-xl bg-black/40 border border-white/10 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-white/50 font-mono tabular-nums">
                          <span className="truncate">
                            {log.timestamp} · {log.hostName}
                            {log.hostSlot === 'secondary' ? ' [Canal B]' : ''}
                            {log.voiceName ? ` (${log.voiceName})` : ''} · {log.intent}
                            {log.ttsModel ? ` · ${log.ttsModel}` : ''}
                          </span>
                          <div className="flex items-center gap-3 shrink-0">
                            {log.audioDataUrl && (
                              <a
                                href={log.audioDataUrl}
                                download={`locucion-${log.voiceName || log.hostName}-${log.id}.wav`}
                                className="text-[#6ee7b7] hover:text-white font-sans font-semibold inline-flex items-center gap-1"
                              >
                                <Download className="w-3 h-3" />
                                <span>WAV</span>
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => playAnnouncerSpeech(log)}
                              className="text-[#4285f4] hover:text-white font-sans font-semibold cursor-pointer"
                            >
                              Repetir audio
                            </button>
                          </div>
                        </div>
                        <p className="text-xs text-white/90 leading-relaxed">{log.scriptText}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* RIGHT COLUMN: Real JEV Algorithm & Parameters (gemini-decision-1) */}
            <aside className="xl:col-span-5 rounded-2xl bg-[#111318] border border-white/10 p-6 space-y-6">
              <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-[#fbbc04]" />
                    <h2 className="text-base font-bold text-white">
                      Motor de Decisión JEV Real
                    </h2>
                  </div>
                  <p className="text-xs text-white/55 mt-1 font-mono tabular-nums">
                    Modelo: gemini-decision-1 · v1beta · 0 tokens de salida
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setJevAutopilot((v) => !v)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                    jevAutopilot
                      ? 'bg-[#34a853]/15 text-[#6ee7b7] border-[#34a853]/40'
                      : 'bg-white/5 text-white/55 border-white/10'
                  }`}
                >
                  {jevAutopilot ? 'Autopiloto JEV: ON' : 'Autopiloto JEV: OFF'}
                </button>
              </div>

              {/* Real JEV Algorithm Parameter Sliders */}
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-white/80 font-medium">Umbral de Intervención (noul)</span>
                    <span className="font-mono tabular-nums text-white">
                      {(jevParams.interjectionThreshold * 100).toFixed(0)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.3}
                    max={0.9}
                    step={0.02}
                    value={jevParams.interjectionThreshold}
                    onChange={(e) =>
                      setJevParams((p) => ({
                        ...p,
                        interjectionThreshold: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[#4285f4]"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-white/80 font-medium">Puerta de Confianza JEV</span>
                    <span className="font-mono tabular-nums text-white">
                      {(jevParams.confidenceGate * 100).toFixed(0)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={0.95}
                    step={0.02}
                    value={jevParams.confidenceGate}
                    onChange={(e) =>
                      setJevParams((p) => ({
                        ...p,
                        confidenceGate: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[#4285f4]"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-white/80 font-medium">Energía Objetivo (Rúbrica 1–5)</span>
                    <span className="font-mono tabular-nums text-white">
                      {jevParams.energyTarget} / 5
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    step={1}
                    value={jevParams.energyTarget}
                    onChange={(e) =>
                      setJevParams((p) => ({
                        ...p,
                        energyTarget: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[#4285f4]"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-white/80 font-medium">Ducking YouTube al Hablar</span>
                    <span className="font-mono tabular-nums text-white">
                      {jevParams.duckingLevel}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={45}
                    step={1}
                    value={jevParams.duckingLevel}
                    onChange={(e) =>
                      setJevParams((p) => ({
                        ...p,
                        duckingLevel: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[#4285f4]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-white/80 font-medium">Cadencia JEV</span>
                      <span className="font-mono tabular-nums text-white">
                        {jevParams.evalCadenceSec}s
                      </span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={120}
                      step={5}
                      value={jevParams.evalCadenceSec}
                      onChange={(e) =>
                        setJevParams((p) => ({
                          ...p,
                          evalCadenceSec: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[#4285f4]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-white/80 font-medium">Sensibilidad Fallback</span>
                      <span className="font-mono tabular-nums text-white">
                        {(jevParams.fallbackSensitivity * 100).toFixed(0)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.35}
                      max={0.9}
                      step={0.05}
                      value={jevParams.fallbackSensitivity}
                      onChange={(e) =>
                        setJevParams((p) => ({
                          ...p,
                          fallbackSensitivity: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[#4285f4]"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => runJevEvaluation({ triggerReason: 'manual_check' })}
                  disabled={jevEvaluating}
                  className="w-full py-2.5 px-4 rounded-xl bg-white text-black hover:bg-white/90 disabled:opacity-50 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  {jevEvaluating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Activity className="w-4 h-4" />
                  )}
                  <span>Evaluar Algoritmo JEV Ahora</span>
                </button>
              </div>

              {jevError && (
                <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-200 space-y-1">
                  <div className="font-semibold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>Error en evaluación JEV</span>
                  </div>
                  <p className="text-red-200/80">{jevError}</p>
                </div>
              )}

              {jevResult ? (
                <div className="space-y-4 pt-4 border-t border-white/10">
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums text-white/55">
                    <span>Última inferencia: {new Date(jevResult.evaluatedAt).toLocaleTimeString()}</span>
                    <span>{jevResult.latencyMs} ms</span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-black/40 border border-white/10 space-y-1">
                    <div className="text-xs font-semibold text-[#4285f4] font-mono">
                      Acción: {jevResult.resolvedDirective.action} · Intent: {jevResult.resolvedDirective.intent}
                    </div>
                    <p className="text-xs text-white/80 leading-relaxed">
                      {jevResult.resolvedDirective.reason}
                    </p>
                  </div>

                  <div className="space-y-3 text-xs">
                    <div className="space-y-1">
                      <div className="flex justify-between font-mono tabular-nums">
                        <span className="text-white/75">should_interject (noul)</span>
                        <span className="text-white">
                          {(jevResult.answers.should_interject.noul * 100).toFixed(1)}% (conf{' '}
                          {(jevResult.answers.should_interject.confidence * 100).toFixed(0)}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#4285f4]"
                          style={{ width: `${jevResult.answers.should_interject.noul * 100}%` }}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between font-mono tabular-nums">
                        <span className="text-white/75">should_fallback_to_sim (noul)</span>
                        <span className="text-white">
                          {(jevResult.answers.should_fallback_to_sim.noul * 100).toFixed(1)}% (conf{' '}
                          {(jevResult.answers.should_fallback_to_sim.confidence * 100).toFixed(0)}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#fbbc04]"
                          style={{
                            width: `${jevResult.answers.should_fallback_to_sim.noul * 100}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between font-mono tabular-nums">
                        <span className="text-white/75">vibe_alignment (score)</span>
                        <span className="text-white">
                          {jevResult.answers.vibe_alignment.score.toFixed(2)} / 5.00
                        </span>
                      </div>
                      <div className="text-[11px] text-white/50">
                        {jevResult.answers.vibe_alignment.topLevelLabel}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-1 font-mono tabular-nums">
                      <div className="p-2.5 rounded-lg bg-black/40 border border-white/10">
                        <div className="text-[11px] text-white/45 font-sans">speech_intent</div>
                        <div className="text-xs text-white font-semibold mt-0.5 truncate">
                          {jevResult.answers.speech_intent.choice}
                        </div>
                        <div className="text-[11px] text-white/50">
                          conf {(jevResult.answers.speech_intent.confidence * 100).toFixed(0)}%
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-black/40 border border-white/10">
                        <div className="text-[11px] text-white/45 font-sans">pacing_action</div>
                        <div className="text-xs text-white font-semibold mt-0.5 truncate">
                          {jevResult.answers.pacing_action.choice}
                        </div>
                        <div className="text-[11px] text-white/50">
                          conf {(jevResult.answers.pacing_action.confidence * 100).toFixed(0)}%
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="pt-4 border-t border-white/10 text-xs text-white/45">
                  Ejecuta una evaluación o lanza una estación para ver en vivo las probabilidades calibradas (`noul`, `choice`, `score`) de `gemini-decision-1`.
                </div>
              )}
            </aside>
          </div>
        </div>
      </main>

      {/* Sticky Studio Transport Bar */}
      <footer className="relative z-30 border-t border-white/10 bg-black/85 backdrop-blur-xl px-6 py-3 shrink-0">
        <div className="max-w-[1380px] mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={toggleMasterPlay}
              className="w-10 h-10 rounded-full bg-white text-black hover:bg-white/90 flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-95"
              title={isCurrentlyPlaying ? 'Pausar' : 'Reproducir'}
            >
              {isCurrentlyPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current translate-x-0.5" />
              )}
            </button>

            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">
                {mode === 'real_radio'
                  ? activeRealStation?.name || 'Selecciona una estación real'
                  : `${activePreset.frequency} · ${currentTrack?.title || activePreset.name}`}
              </div>
              <div className="text-[11px] text-white/50 truncate flex items-center gap-1.5">
                {mode === 'real_radio' ? (
                  <>
                    <Globe className="w-3 h-3 shrink-0" />
                    <span>Radio Real ({realStreamStatus})</span>
                  </>
                ) : (
                  <>
                    <Youtube className="w-3 h-3 shrink-0" />
                    <span>
                      {mode === 'sonovision' ? 'Sonovisión IP-WAP + ' : 'YouTube 2° Plano + '}
                      {hostName}
                      {isHostSpeaking || liveHostSpeaking
                        ? ` · Locutor al aire (Ducking ${jevParams.duckingLevel}%)`
                        : liveSessionStatus === 'connected'
                          ? ' · Cabina en Vivo conectada'
                          : ''}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setIsMuted((m) => !m)}
              className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/80 cursor-pointer"
              title={isMuted ? 'Activar sonido' : 'Silenciar'}
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={isMuted ? 0 : masterVolume}
              onChange={(e) => {
                setIsMuted(false);
                setMasterVolume(Number(e.target.value));
              }}
              className="w-24 hidden sm:block accent-[#4285f4]"
            />
          </div>
        </div>
      </footer>
    </div>
  );
};
