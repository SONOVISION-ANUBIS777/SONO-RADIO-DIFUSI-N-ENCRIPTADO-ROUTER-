import React, { useEffect, useRef, useState } from 'react';

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YouTubeBackgroundPlayerProps {
  videoId: string | null;
  isPlaying: boolean;
  targetVolume: number; // 0 - 100
  showMonitor: boolean;
  onCloseMonitor?: () => void;
  onStateChange?: (state: 'playing' | 'paused' | 'buffering' | 'ended' | 'unstarted') => void;
  onProgress?: (elapsedSec: number, durationSec: number) => void;
  onError?: (errorCode: number, message: string) => void;
}

let ytApiPromise: Promise<void> | null = null;

function loadYouTubeIframeApi(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<void>((resolve) => {
    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevCallback === 'function') prevCallback();
      resolve();
    };
    if (!existing) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      document.head.appendChild(tag);
    } else if (window.YT && window.YT.Player) {
      resolve();
    }
  });

  return ytApiPromise;
}

export const YouTubeBackgroundPlayer: React.FC<YouTubeBackgroundPlayerProps> = ({
  videoId,
  isPlaying,
  targetVolume,
  showMonitor,
  onCloseMonitor,
  onStateChange,
  onProgress,
  onError,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<any>(null);
  const currentVideoIdRef = useRef<string | null>(null);
  const isReadyRef = useRef(false);
  const currentVolumeRef = useRef<number>(targetVolume);
  const targetVolumeRef = useRef<number>(targetVolume);
  const isPlayingRef = useRef<boolean>(isPlaying);

  const callbacksRef = useRef({ onStateChange, onProgress, onError });
  callbacksRef.current = { onStateChange, onProgress, onError };

  const [apiReady, setApiReady] = useState(false);

  targetVolumeRef.current = Math.max(0, Math.min(100, targetVolume));
  isPlayingRef.current = isPlaying;

  useEffect(() => {
    let mounted = true;
    loadYouTubeIframeApi().then(() => {
      if (mounted) setApiReady(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Initialize YT.Player once API and container are ready
  useEffect(() => {
    if (!apiReady || !containerRef.current || playerRef.current) return;
    if (!videoId) return;

    currentVideoIdRef.current = videoId;
    const hostEl = document.createElement('div');
    containerRef.current.innerHTML = '';
    containerRef.current.appendChild(hostEl);

    playerRef.current = new window.YT.Player(hostEl, {
      width: '100%',
      height: '100%',
      videoId,
      playerVars: {
        autoplay: isPlayingRef.current ? 1 : 0,
        controls: 1,
        disablekb: 1,
        enablejsapi: 1,
        fs: 0,
        modestbranding: 1,
        playsinline: 1,
        rel: 0,
        origin: typeof window !== 'undefined' ? window.location.origin : undefined,
      },
      events: {
        onReady: (e: any) => {
          isReadyRef.current = true;
          try {
            e.target.setVolume(Math.round(targetVolumeRef.current));
            currentVolumeRef.current = targetVolumeRef.current;
            if (isPlayingRef.current) {
              e.target.playVideo();
            }
          } catch {
            // ignore
          }
        },
        onStateChange: (e: any) => {
          const YT = window.YT;
          if (!YT) return;
          if (e.data === YT.PlayerState.PLAYING) {
            callbacksRef.current.onStateChange?.('playing');
          } else if (e.data === YT.PlayerState.PAUSED) {
            callbacksRef.current.onStateChange?.('paused');
          } else if (e.data === YT.PlayerState.BUFFERING) {
            callbacksRef.current.onStateChange?.('buffering');
          } else if (e.data === YT.PlayerState.ENDED) {
            callbacksRef.current.onStateChange?.('ended');
          } else {
            callbacksRef.current.onStateChange?.('unstarted');
          }
        },
        onError: (e: any) => {
          const code = Number(e?.data || 0);
          const msg =
            code === 101 || code === 150
              ? 'El propietario de este video de YouTube bloqueó la reproducción embebida.'
              : code === 100
                ? 'Video de YouTube no encontrado o privado.'
                : `Error del reproductor de YouTube (código ${code}).`;
          callbacksRef.current.onError?.(code, msg);
        },
      },
    });
  }, [apiReady, videoId]);

  // Cleanup player on unmount
  useEffect(() => {
    return () => {
      if (playerRef.current && typeof playerRef.current.destroy === 'function') {
        try {
          playerRef.current.destroy();
        } catch {
          // ignore
        }
      }
      playerRef.current = null;
      isReadyRef.current = false;
    };
  }, []);

  // Switch video when videoId changes
  useEffect(() => {
    if (!playerRef.current || !isReadyRef.current || !videoId) return;
    if (currentVideoIdRef.current === videoId) return;
    currentVideoIdRef.current = videoId;
    try {
      if (isPlayingRef.current) {
        playerRef.current.loadVideoById(videoId);
      } else {
        playerRef.current.cueVideoById(videoId);
      }
    } catch {
      // ignore
    }
  }, [videoId]);

  // Play / pause sync
  useEffect(() => {
    if (!playerRef.current || !isReadyRef.current) return;
    try {
      if (isPlaying) {
        playerRef.current.playVideo();
      } else {
        playerRef.current.pauseVideo();
      }
    } catch {
      // ignore
    }
  }, [isPlaying]);

  // Smooth volume ducking ramp (every 40ms)
  useEffect(() => {
    const timer = setInterval(() => {
      if (!playerRef.current || !isReadyRef.current) return;
      const target = targetVolumeRef.current;
      const curr = currentVolumeRef.current;
      if (Math.abs(target - curr) < 1) {
        if (curr !== target) {
          currentVolumeRef.current = target;
          try {
            playerRef.current.setVolume(Math.round(target));
          } catch {}
        }
        return;
      }
      const next = curr + (target - curr) * 0.25;
      currentVolumeRef.current = next;
      try {
        playerRef.current.setVolume(Math.round(next));
      } catch {}
    }, 40);
    return () => clearInterval(timer);
  }, []);

  // Poll playback progress
  useEffect(() => {
    const timer = setInterval(() => {
      if (!playerRef.current || !isReadyRef.current) return;
      try {
        const elapsed = Number(playerRef.current.getCurrentTime?.() || 0);
        const duration = Number(playerRef.current.getDuration?.() || 0);
        callbacksRef.current.onProgress?.(elapsed, duration);
      } catch {
        // ignore
      }
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div
      className={
        showMonitor
          ? 'fixed bottom-20 right-5 w-[310px] sm:w-[360px] aspect-video rounded-2xl overflow-hidden border border-white/20 bg-black shadow-2xl z-40'
          : 'fixed bottom-2 right-2 w-[220px] h-[124px] opacity-0 pointer-events-none overflow-hidden z-0'
      }
      aria-hidden={!showMonitor}
    >
      {showMonitor && onCloseMonitor && (
        <button
          type="button"
          onClick={onCloseMonitor}
          className="absolute top-2 right-2 z-50 px-2.5 py-1 rounded-lg bg-black/80 hover:bg-black text-white text-[11px] font-semibold border border-white/15 cursor-pointer"
        >
          Segundo plano
        </button>
      )}
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
};
