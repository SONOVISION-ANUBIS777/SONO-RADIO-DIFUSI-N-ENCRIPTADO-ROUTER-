import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import { isSafePublicIp } from "./urlPrefetch.ts";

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

export interface JevParameters {
  interjectionThreshold: number; // 0.30 - 0.90 (noul P(should_interject) gate)
  confidenceGate: number; // 0.50 - 0.95 (minimum confidence to act)
  energyTarget: number; // 1 - 5 rubric alignment target
  duckingLevel: number; // 5 - 45 (% volume for YouTube background during AI speech)
  evalCadenceSec: number; // 20 - 120 (seconds between autonomous JEV cycles)
  fallbackSensitivity: number; // 0.35 - 0.90 (noul P(should_fallback_to_sim) gate)
}

export interface JevEvaluatePayload {
  stationContext: {
    mode: "real_radio" | "youtube_sim" | "sonovision";
    stationName: string;
    genre: string;
    mood: string;
    hostName: string;
    language: string;
  };
  playbackState: {
    currentTrackTitle: string;
    currentTrackChannel: string;
    nextTrackTitle?: string;
    elapsedSec: number;
    trackDurationSec: number;
    queueLength: number;
    secondsSinceLastAnnouncement: number;
    streamHealthStatus: "healthy" | "buffering" | "degraded" | "offline" | "simulated";
    streamErrorCount: number;
    bufferingMs: number;
    listenerMessage?: string;
    triggerReason: "periodic_cadence" | "track_transition" | "stream_issue" | "listener_request" | "manual_check";
  };
  jevParams: JevParameters;
}

export interface JevEvaluateResponse {
  model: "gemini-decision-1";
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
    action: "keep_playing" | "duck_and_speak" | "skip_to_better_fit" | "switch_to_youtube_sim";
    intent: string;
    reason: string;
  };
}

const RADIO_BROWSER_MIRRORS = [
  "https://de1.api.radio-browser.info",
  "https://nl1.api.radio-browser.info",
  "https://fr1.api.radio-browser.info",
];

const CURATED_REAL_STATIONS: RealRadioStation[] = [
  {
    id: "curated-somafm-groovesalad",
    name: "SomaFM: Groove Salad",
    country: "United States",
    countryCode: "US",
    tags: ["ambient", "downtempo", "chillout", "electronic"],
    bitrate: 128,
    codec: "MP3",
    streamUrl: "https://ice1.somafm.com/groovesalad-128-mp3",
    homepage: "https://somafm.com/groovesalad/",
    votes: 9800,
    language: "english",
    isCurated: true,
  },
  {
    id: "curated-somafm-lush",
    name: "SomaFM: Lush",
    country: "United States",
    countryCode: "US",
    tags: ["electronic", "chillout", "vocals", "indie"],
    bitrate: 128,
    codec: "MP3",
    streamUrl: "https://ice1.somafm.com/lush-128-mp3",
    homepage: "https://somafm.com/lush/",
    votes: 7400,
    language: "english",
    isCurated: true,
  },
  {
    id: "curated-somafm-defcon",
    name: "SomaFM: DEF CON Radio",
    country: "United States",
    countryCode: "US",
    tags: ["electronic", "techno", "cyberpunk", "synthwave"],
    bitrate: 128,
    codec: "MP3",
    streamUrl: "https://ice1.somafm.com/defcon-128-mp3",
    homepage: "https://somafm.com/defcon/",
    votes: 6900,
    language: "english",
    isCurated: true,
  },
  {
    id: "curated-radioparadise-main",
    name: "Radio Paradise (Main Mix)",
    country: "United States",
    countryCode: "US",
    tags: ["eclectic", "rock", "indie", "world"],
    bitrate: 192,
    codec: "MP3",
    streamUrl: "https://stream.radioparadise.com/mp3-192",
    homepage: "https://radioparadise.com/",
    votes: 9400,
    language: "english",
    isCurated: true,
  },
  {
    id: "curated-fip-france",
    name: "FIP Radio France",
    country: "France",
    countryCode: "FR",
    tags: ["jazz", "eclectic", "soul", "world"],
    bitrate: 128,
    codec: "MP3",
    streamUrl: "https://icecast.radiofrance.fr/fip-midfi.mp3",
    homepage: "https://www.radiofrance.fr/fip",
    votes: 8800,
    language: "french",
    isCurated: true,
  },
  {
    id: "curated-kexp",
    name: "KEXP 90.3 FM Seattle",
    country: "United States",
    countryCode: "US",
    tags: ["indie", "alternative", "rock", "live"],
    bitrate: 128,
    codec: "MP3",
    streamUrl: "https://kexp-mp3-128.streamguys1.com/kexp128.mp3",
    homepage: "https://www.kexp.org/",
    votes: 9100,
    language: "english",
    isCurated: true,
  },
  {
    id: "curated-rne-radio3",
    name: "RNE Radio 3 (España)",
    country: "Spain",
    countryCode: "ES",
    tags: ["indie", "spanish", "culture", "electronic"],
    bitrate: 128,
    codec: "MP3",
    streamUrl: "https://dispatcher.rndfnk.com/rtve/rne3/main/mp3/128/stream.mp3",
    homepage: "https://www.rtve.es/radio/radio3/",
    votes: 6200,
    language: "spanish",
    isCurated: true,
  },
  {
    id: "curated-somafm-dronezone",
    name: "SomaFM: Drone Zone",
    country: "United States",
    countryCode: "US",
    tags: ["ambient", "space", "atmospheric", "focus"],
    bitrate: 128,
    codec: "MP3",
    streamUrl: "https://ice1.somafm.com/dronezone-128-mp3",
    homepage: "https://somafm.com/dronezone/",
    votes: 8100,
    language: "english",
    isCurated: true,
  },
];

const BLOCKED_STREAM_HOSTS = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata",
  "metadata.google.internal",
  "instance-data",
  "broadcasthost",
]);

function createStudioAi(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { "User-Agent": "aistudio-build" },
    },
  });
}

let keyRotationCounter = 0;

export function getHostApiKeysStatus(): {
  primaryConfigured: boolean;
  secondaryConfigured: boolean;
  api3Configured: boolean;
  api4Configured: boolean;
  api5Configured: boolean;
  activeKeyCount: number;
  secondaryEnvVar: string;
} {
  const primary = (process.env.GEMINI_API_KEY || process.env.API_KEY || "").trim();
  const k2 = (process.env.api_key_2 || process.env.API_KEY_2 || process.env.GEMINI_API_KEY_2 || "").trim();
  const k3 = (process.env.api_key_3 || process.env.API_KEY_3 || process.env.GEMINI_API_KEY_3 || "").trim();
  const k4 = (process.env.api_key_4 || process.env.API_KEY_4 || process.env.GEMINI_API_KEY_4 || "").trim();
  const k5 = (process.env.api_key_5 || process.env.API_KEY_5 || process.env.GEMINI_API_KEY_5 || "").trim();

  const pool = [primary, k2, k3, k4, k5].filter(Boolean);
  return {
    primaryConfigured: Boolean(primary),
    secondaryConfigured: Boolean(k2),
    api3Configured: Boolean(k3),
    api4Configured: Boolean(k4),
    api5Configured: Boolean(k5),
    activeKeyCount: pool.length,
    secondaryEnvVar: "api_key_2..5",
  };
}

export function resolveHostApiKey(slot: "primary" | "secondary" = "primary"): {
  apiKey: string;
  apiKeySource: string;
  usingFallbackPrimaryKey: boolean;
} {
  const primary = (process.env.GEMINI_API_KEY || process.env.API_KEY || "").trim();
  const k2 = (process.env.api_key_2 || process.env.API_KEY_2 || process.env.GEMINI_API_KEY_2 || "").trim();
  const k3 = (process.env.api_key_3 || process.env.API_KEY_3 || process.env.GEMINI_API_KEY_3 || "").trim();
  const k4 = (process.env.api_key_4 || process.env.API_KEY_4 || process.env.GEMINI_API_KEY_4 || "").trim();
  const k5 = (process.env.api_key_5 || process.env.API_KEY_5 || process.env.GEMINI_API_KEY_5 || "").trim();

  const secondaryPool = [k2, k3, k4, k5].filter(Boolean);
  const primaryPool = [primary, k2, k3, k4, k5].filter(Boolean);

  if (slot === "secondary") {
    if (secondaryPool.length > 0) {
      const idx = keyRotationCounter % secondaryPool.length;
      keyRotationCounter++;
      const sourceName =
        idx === 0 && k2 ? "api_key_2" :
        idx === 1 && k3 ? "api_key_3" :
        idx === 2 && k4 ? "api_key_4" :
        idx === 3 && k5 ? "api_key_5" : `api_key_${idx + 2}`;
      return {
        apiKey: secondaryPool[idx],
        apiKeySource: sourceName,
        usingFallbackPrimaryKey: false,
      };
    }
    if (primaryPool.length > 0) {
      return {
        apiKey: primaryPool[0],
        apiKeySource: "GEMINI_API_KEY (respaldo rotativo)",
        usingFallbackPrimaryKey: true,
      };
    }
  }

  // Primary pool rotation across all configured keys
  if (primaryPool.length > 0) {
    const idx = keyRotationCounter % primaryPool.length;
    keyRotationCounter++;
    const sourceName =
      idx === 0 && primary ? "GEMINI_API_KEY" :
      idx === 1 && k2 ? "api_key_2" :
      idx === 2 && k3 ? "api_key_3" :
      idx === 3 && k4 ? "api_key_4" :
      idx === 4 && k5 ? "api_key_5" : `pool_key_${idx}`;
    return {
      apiKey: primaryPool[idx],
      apiKeySource: sourceName,
      usingFallbackPrimaryKey: false,
    };
  }

  return {
    apiKey: primary,
    apiKeySource: "GEMINI_API_KEY",
    usingFallbackPrimaryKey: false,
  };
}

function createDecisionsAi(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: {
      headers: { "User-Agent": "aistudio-build" },
    },
  });
}

export async function resolveSafeRadioStreamHost(urlStr: string): Promise<{
  parsed: URL;
  address: string;
  family: 4 | 6;
}> {
  const parsed = new URL(urlStr);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`Protocolo no soportado para radio: ${parsed.protocol}`);
  }
  if (parsed.username || parsed.password) {
    throw new Error("Credenciales en URL no permitidas");
  }
  if (parsed.port) {
    const portNum = Number(parsed.port);
    const allowedPort =
      portNum === 80 ||
      portNum === 443 ||
      (Number.isInteger(portNum) && portNum >= 1024 && portNum <= 65535);
    if (!allowedPort) {
      throw new Error(`Puerto bloqueado para stream: ${parsed.port}`);
    }
  }

  const hostLower = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (
    !hostLower ||
    BLOCKED_STREAM_HOSTS.has(hostLower) ||
    hostLower.endsWith(".localhost") ||
    hostLower.endsWith(".local") ||
    hostLower.endsWith(".internal") ||
    hostLower.endsWith(".home.arpa")
  ) {
    throw new Error(`Host bloqueado: ${hostLower}`);
  }

  const literalFamily = net.isIP(hostLower);
  if (literalFamily === 4 || literalFamily === 6) {
    if (!isSafePublicIp(hostLower)) {
      throw new Error(`IP privada o reservada bloqueada: ${hostLower}`);
    }
    return { parsed, address: hostLower, family: literalFamily };
  }

  const records = await dns.promises.lookup(hostLower, { all: true, verbatim: true });
  if (!records || records.length === 0) {
    throw new Error(`No se encontró registro DNS para ${hostLower}`);
  }
  for (const rec of records) {
    if (!isSafePublicIp(rec.address)) {
      throw new Error(`Resolución DNS privada bloqueada para ${hostLower}`);
    }
  }
  const chosen = records.find((r) => r.family === 4) || records[0];
  return {
    parsed,
    address: chosen.address,
    family: chosen.family === 6 ? 6 : 4,
  };
}

export async function fetchRealRadioStations(opts: {
  query?: string;
  tag?: string;
  country?: string;
  limit?: number;
}): Promise<{ stations: RealRadioStation[]; source: "radio-browser" | "curated-fallback"; warning?: string }> {
  const query = (opts.query || "").trim();
  const tag = (opts.tag || "").trim();
  const country = (opts.country || "").trim();
  const limit = Math.max(4, Math.min(30, Number(opts.limit) || 18));

  const params = new URLSearchParams({
    hidebroken: "true",
    order: "votes",
    reverse: "true",
    limit: String(limit),
  });
  if (query) params.set("name", query);
  if (tag && tag !== "all") params.set("tag", tag);
  if (country && country !== "all") params.set("countrycode", country.toUpperCase());

  let lastError: string | undefined;

  for (const mirror of RADIO_BROWSER_MIRRORS) {
    try {
      const endpoint = `${mirror}/json/stations/search?${params.toString()}`;
      const resp = await fetch(endpoint, {
        headers: {
          "User-Agent": "AI-Talk-Radio/1.0",
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(5500),
      });
      if (!resp.ok) {
        lastError = `Radio Browser HTTP ${resp.status}`;
        continue;
      }
      const raw = (await resp.json()) as any[];
      if (!Array.isArray(raw)) continue;

      const mapped: RealRadioStation[] = [];
      const seenUrls = new Set<string>();

      for (const item of raw) {
        const url = String(item?.url_resolved || item?.url || "").trim();
        if (!url || (!url.startsWith("http://") && !url.startsWith("https://"))) continue;
        if (url.endsWith(".m3u8") || url.endsWith(".pls")) continue;
        if (seenUrls.has(url)) continue;
        seenUrls.add(url);

        const codec = String(item?.codec || "MP3").toUpperCase();
        if (codec && !["MP3", "AAC", "AAC+", "OGG", "OPUS", "FLAC", ""].includes(codec)) {
          continue;
        }

        mapped.push({
          id: String(item?.stationuuid || `rb-${mapped.length}`),
          name: String(item?.name || "Estación sin nombre").trim().slice(0, 80),
          country: String(item?.country || "Internacional").trim(),
          countryCode: String(item?.countrycode || "INT").toUpperCase(),
          tags: String(item?.tags || "")
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean)
            .slice(0, 4),
          bitrate: Number(item?.bitrate) || 128,
          codec: codec || "MP3",
          streamUrl: url,
          homepage: typeof item?.homepage === "string" ? item.homepage : undefined,
          favicon: typeof item?.favicon === "string" && item.favicon.startsWith("https://") ? item.favicon : undefined,
          votes: Number(item?.votes) || 0,
          language: typeof item?.language === "string" ? item.language : undefined,
        });
      }

      if (mapped.length > 0) {
        // Prepend curated matches if user didn't filter away from them
        const filteredCurated = CURATED_REAL_STATIONS.filter((st) => {
          const matchesQuery =
            !query ||
            st.name.toLowerCase().includes(query.toLowerCase()) ||
            st.tags.some((t) => t.toLowerCase().includes(query.toLowerCase()));
          const matchesTag =
            !tag || tag === "all" || st.tags.some((t) => t.toLowerCase().includes(tag.toLowerCase()));
          const matchesCountry =
            !country || country === "all" || st.countryCode.toLowerCase() === country.toLowerCase();
          return matchesQuery && matchesTag && matchesCountry;
        });

        const merged = [...filteredCurated];
        for (const st of mapped) {
          if (!merged.some((m) => m.streamUrl === st.streamUrl)) {
            merged.push(st);
          }
        }
        return { stations: merged.slice(0, limit + 4), source: "radio-browser" };
      }
    } catch (err: any) {
      lastError = err?.message || "Error consultando Radio Browser";
    }
  }

  const fallbackMatches = CURATED_REAL_STATIONS.filter((st) => {
    const matchesQuery =
      !query ||
      st.name.toLowerCase().includes(query.toLowerCase()) ||
      st.tags.some((t) => t.toLowerCase().includes(query.toLowerCase()));
    const matchesTag =
      !tag || tag === "all" || st.tags.some((t) => t.toLowerCase().includes(tag.toLowerCase()));
    const matchesCountry =
      !country || country === "all" || st.countryCode.toLowerCase() === country.toLowerCase();
    return matchesQuery && matchesTag && matchesCountry;
  });

  return {
    stations: fallbackMatches.length > 0 ? fallbackMatches : CURATED_REAL_STATIONS,
    source: "curated-fallback",
    warning: lastError,
  };
}

export async function probeRadioStream(streamUrl: string): Promise<{
  reachable: boolean;
  statusCode?: number;
  contentType?: string;
  icyName?: string;
  latencyMs: number;
  error?: string;
}> {
  const started = Date.now();
  let currentUrl = streamUrl;

  try {
    for (let hop = 0; hop <= 3; hop++) {
      const { parsed, address, family } = await resolveSafeRadioStreamHost(currentUrl);
      const mod = parsed.protocol === "https:" ? https : http;

      const res = await new Promise<{
        statusCode: number;
        location?: string;
        contentType: string;
        icyName?: string;
      }>((resolve, reject) => {
        const req = mod.request(
          {
            protocol: parsed.protocol,
            hostname: parsed.hostname,
            port: parsed.port || (parsed.protocol === "https:" ? 443 : 80),
            path: `${parsed.pathname}${parsed.search}`,
            method: "GET",
            servername: parsed.hostname,
            headers: {
              "User-Agent": "AI-Talk-Radio/1.0",
              "Icy-MetaData": "0",
              Accept: "audio/*,*/*;q=0.5",
              Connection: "close",
            },
            lookup: (_host, _opts, cb) => cb(null, address, family),
            timeout: 4500,
          },
          (upstream) => {
            const status = upstream.statusCode ?? 0;
            const loc = Array.isArray(upstream.headers.location)
              ? upstream.headers.location[0]
              : upstream.headers.location;
            const ct = String(upstream.headers["content-type"] || "").toLowerCase();
            const icyNameHeader = upstream.headers["icy-name"];
            const icyName = Array.isArray(icyNameHeader) ? icyNameHeader[0] : icyNameHeader;
            upstream.destroy();
            resolve({ statusCode: status, location: loc, contentType: ct, icyName });
          },
        );
        req.on("timeout", () => req.destroy(new Error("Stream connection timeout")));
        req.on("error", reject);
        req.end();
      });

      if (res.statusCode >= 300 && res.statusCode < 400 && res.location) {
        currentUrl = new URL(res.location, parsed).toString();
        continue;
      }

      const isAudio =
        res.statusCode >= 200 &&
        res.statusCode < 300 &&
        (!res.contentType ||
          res.contentType.includes("audio/") ||
          res.contentType.includes("ogg") ||
          res.contentType.includes("octet-stream"));

      return {
        reachable: isAudio,
        statusCode: res.statusCode,
        contentType: res.contentType,
        icyName: res.icyName,
        latencyMs: Date.now() - started,
        error: isAudio ? undefined : `Respuesta inesperada (${res.statusCode} ${res.contentType})`,
      };
    }

    return {
      reachable: false,
      latencyMs: Date.now() - started,
      error: "Demasiadas redirecciones",
    };
  } catch (err: any) {
    return {
      reachable: false,
      latencyMs: Date.now() - started,
      error: err?.message || "No se pudo conectar al stream",
    };
  }
}

export async function openSafeRadioStreamRequest(
  initialUrl: string,
  onUpstream: (upstream: http.IncomingMessage) => void,
  onError: (err: Error) => void,
): Promise<() => void> {
  let currentUrl = initialUrl;
  let activeReq: http.ClientRequest | null = null;
  let activeUpstream: http.IncomingMessage | null = null;
  let closed = false;

  const cleanup = () => {
    closed = true;
    try {
      activeReq?.destroy();
    } catch {}
    try {
      activeUpstream?.destroy();
    } catch {}
  };

  (async () => {
    try {
      for (let hop = 0; hop <= 4; hop++) {
        if (closed) return;
        const { parsed, address, family } = await resolveSafeRadioStreamHost(currentUrl);
        const mod = parsed.protocol === "https:" ? https : http;

        const nextHop = await new Promise<string | null>((resolve, reject) => {
          const req = mod.request(
            {
              protocol: parsed.protocol,
              hostname: parsed.hostname,
              port: parsed.port || (parsed.protocol === "https:" ? 443 : 80),
              path: `${parsed.pathname}${parsed.search}`,
              method: "GET",
              servername: parsed.hostname,
              headers: {
                "User-Agent": "AI-Talk-Radio/1.0",
                "Icy-MetaData": "0",
                Accept: "audio/*,*/*;q=0.5",
              },
              lookup: (_host, _opts, cb) => cb(null, address, family),
              timeout: 10000,
            },
            (upstream) => {
              const status = upstream.statusCode ?? 0;
              const loc = Array.isArray(upstream.headers.location)
                ? upstream.headers.location[0]
                : upstream.headers.location;
              if (status >= 300 && status < 400 && loc) {
                upstream.destroy();
                resolve(new URL(loc, parsed).toString());
                return;
              }
              if (status < 200 || status >= 300) {
                upstream.destroy();
                reject(new Error(`Upstream radio HTTP ${status}`));
                return;
              }
              activeUpstream = upstream;
              onUpstream(upstream);
              resolve(null);
            },
          );
          activeReq = req;
          req.on("timeout", () => req.destroy(new Error("Radio stream connection timeout")));
          req.on("error", reject);
          req.end();
        });

        if (nextHop) {
          currentUrl = nextHop;
          continue;
        }
        return;
      }
      onError(new Error("Too many redirects on radio stream"));
    } catch (err: any) {
      if (!closed) {
        onError(err instanceof Error ? err : new Error(String(err)));
      }
    }
  })();

  return cleanup;
}

export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    const host = url.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") {
      const seg = url.pathname.split("/").filter(Boolean)[0];
      return seg && /^[a-zA-Z0-9_-]{11}$/.test(seg) ? seg : null;
    }
    if (host.endsWith("youtube.com") || host.endsWith("youtube-nocookie.com")) {
      const v = url.searchParams.get("v");
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const segs = url.pathname.split("/").filter(Boolean);
      for (const prefix of ["embed", "live", "shorts", "v"]) {
        const idx = segs.indexOf(prefix);
        if (idx !== -1 && segs[idx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(segs[idx + 1])) {
          return segs[idx + 1];
        }
      }
    }
  } catch {
    // not a valid URL
  }
  return null;
}

export async function resolveYouTubeTrack(input: string): Promise<{
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
}> {
  const videoId = extractYouTubeVideoId(input);
  if (!videoId) {
    throw new Error("URL o ID de video de YouTube inválido.");
  }

  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
    `https://www.youtube.com/watch?v=${videoId}`,
  )}&format=json`;
  const resp = await fetch(oembedUrl, {
    headers: { "User-Agent": "AI-Talk-Radio/1.0" },
    signal: AbortSignal.timeout(5000),
  });
  if (!resp.ok) {
    throw new Error(`No se pudo obtener metadata de YouTube (HTTP ${resp.status}). Verifica que el video permita inserción.`);
  }
  const data: any = await resp.json();
  return {
    videoId,
    title: String(data?.title || `YouTube Video (${videoId})`),
    channel: String(data?.author_name || "YouTube"),
    thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  };
}

export async function searchYouTubeTracks(query: string, limit = 8): Promise<Array<{
  videoId: string;
  title: string;
  channel: string;
  durationText: string;
  thumbnail: string;
}>> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return [];

  // If user pasted a direct YouTube link or ID, resolve it directly
  const directId = extractYouTubeVideoId(cleanQuery);
  if (directId) {
    const resolved = await resolveYouTubeTrack(directId);
    return [{ ...resolved, durationText: "YouTube" }];
  }

  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(cleanQuery)}&sp=EgIQAQ%253D%253D`;
  const resp = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      "Accept-Language": "es-ES,es;q=0.9,en;q=0.8",
    },
    signal: AbortSignal.timeout(7000),
  });
  if (!resp.ok) {
    throw new Error(`Error al buscar en YouTube (HTTP ${resp.status})`);
  }

  const html = await resp.text();
  const marker = "var ytInitialData = ";
  const startIdx = html.indexOf(marker);
  if (startIdx === -1) {
    throw new Error("No se pudieron extraer resultados de búsqueda de YouTube.");
  }
  const jsonStart = startIdx + marker.length;
  const endIdx = html.indexOf(";</script>", jsonStart);
  if (endIdx === -1) {
    throw new Error("Formato inesperado en respuesta de YouTube.");
  }

  const initialData = JSON.parse(html.slice(jsonStart, endIdx));
  const results: Array<{
    videoId: string;
    title: string;
    channel: string;
    durationText: string;
    thumbnail: string;
  }> = [];

  const seen = new Set<string>();
  const walk = (node: any) => {
    if (!node || typeof node !== "object" || results.length >= limit) return;
    if (node.videoRenderer && typeof node.videoRenderer === "object") {
      const vr = node.videoRenderer;
      const vid = vr.videoId;
      const title = vr.title?.runs?.map((r: any) => r.text).join("") || vr.title?.simpleText;
      const channel =
        vr.ownerText?.runs?.map((r: any) => r.text).join("") ||
        vr.longBylineText?.runs?.map((r: any) => r.text).join("") ||
        "YouTube";
      const durationText = vr.lengthText?.simpleText || "LIVE";
      if (typeof vid === "string" && /^[a-zA-Z0-9_-]{11}$/.test(vid) && title && !seen.has(vid)) {
        seen.add(vid);
        results.push({
          videoId: vid,
          title: String(title),
          channel: String(channel),
          durationText: String(durationText),
          thumbnail: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
        });
      }
      return;
    }
    if (Array.isArray(node)) {
      for (const child of node) walk(child);
    } else {
      for (const val of Object.values(node)) walk(val);
    }
  };
  walk(initialData);

  return results;
}

const VIBE_RUBRIC_CRITERIA = [
  "1 - Clashes strongly with the station genre, mood, and target energy.",
  "2 - Weak fit: noticeable mismatch in tempo, tone, or listener expectation.",
  "3 - Acceptable neutral transition or background fit.",
  "4 - Strong fit matching the station mood, pacing, and identity.",
  "5 - Ideal match for the station mood, energy target, and broadcast flow.",
];

export async function evaluateJevDecision(
  apiKey: string,
  payload: JevEvaluatePayload,
): Promise<JevEvaluateResponse> {
  const decisionsAi = createDecisionsAi(apiKey);
  const started = Date.now();

  const { stationContext, playbackState, jevParams } = payload;

  const inputContext = {
    station: {
      mode: stationContext.mode,
      name: stationContext.stationName,
      genre: stationContext.genre,
      mood: stationContext.mood,
      host: stationContext.hostName,
      language: stationContext.language,
    },
    playback: {
      current_track: playbackState.currentTrackTitle,
      current_channel: playbackState.currentTrackChannel,
      next_track: playbackState.nextTrackTitle || null,
      elapsed_sec: Math.round(playbackState.elapsedSec),
      track_duration_sec: Math.round(playbackState.trackDurationSec),
      queue_length: playbackState.queueLength,
      seconds_since_last_host_break: Math.round(playbackState.secondsSinceLastAnnouncement),
      stream_health: playbackState.streamHealthStatus,
      stream_error_count: playbackState.streamErrorCount,
      buffering_ms: Math.round(playbackState.bufferingMs),
      listener_message: playbackState.listenerMessage || null,
      trigger_reason: playbackState.triggerReason,
    },
    jev_parameters: {
      interjection_threshold: jevParams.interjectionThreshold,
      confidence_gate: jevParams.confidenceGate,
      energy_target_1_to_5: jevParams.energyTarget,
      eval_cadence_sec: jevParams.evalCadenceSec,
      fallback_sensitivity: jevParams.fallbackSensitivity,
    },
  };

  const result = await decisionsAi.decisions.create({
    model: "gemini-decision-1",
    input: [
      {
        type: "text",
        text: JSON.stringify(inputContext),
      },
    ],
    questions: {
      should_interject: {
        type: "noul",
        instructions:
          "Given `playback` and `station`, should the AI radio announcer speak right now? Say true when `listener_message` is present, when `trigger_reason` is `track_transition` or `stream_issue`, or when `seconds_since_last_host_break` is >= `eval_cadence_sec` and interrupting now feels natural for radio flow. Say false if the host spoke very recently (< 20s) with no listener request or stream issue.",
        criteria: {
          true_description: "Appropriate moment for the AI radio host to speak over ducked audio.",
          false_description: "Let the music or stream play uninterrupted without speaking yet.",
        },
      },
      speech_intent: {
        type: "choice",
        instructions:
          "What broadcast segment intent should the AI radio host deliver next based on `playback` and `station`?",
        criteria: {
          cultural_trivia: "Share concise musical context or cultural trivia related to the track or genre.",
          fallback_announcement: "Announce seamless fallback from an unstable live radio stream to AI YouTube Radio simulation.",
          listener_callout: "Respond directly to `listener_message` or send a warm live dedication.",
          station_id: "Short station identification bumper stating station name, frequency vibe, and host name.",
          track_intro: "Introduce the current or upcoming YouTube track title and channel smoothly.",
          transition_bridge: "Bridge smoothly between tracks during a track transition.",
        },
      },
      vibe_alignment: {
        type: "score",
        instructions:
          "Rate how well `playback.current_track` and `playback.current_channel` align with `station.genre`, `station.mood`, and `jev_parameters.energy_target_1_to_5`.",
        criteria: VIBE_RUBRIC_CRITERIA,
      },
      pacing_action: {
        type: "choice",
        instructions:
          "Choose the optimal broadcast control action for the radio engine given `playback.stream_health`, `playback.trigger_reason`, and `station.mode`.",
        criteria: {
          duck_and_speak: "Duck background music volume and trigger the AI radio announcer now.",
          keep_playing: "Keep current stream or YouTube track playing without interruption.",
          skip_to_better_fit: "Current YouTube track fits poorly or ended; advance queue and have host introduce next track.",
          switch_to_youtube_sim: "Real radio stream is degraded/offline/buffering excessively; switch to YouTube + AI Radio simulation.",
        },
      },
      should_fallback_to_sim: {
        type: "noul",
        instructions:
          "When `station.mode` is `real_radio`, is the real stream health sufficiently degraded/offline/buffering (`stream_health` is `offline` or `degraded`, `stream_error_count` >= 1, or `buffering_ms` > 3500) to trigger fallback to simulated YouTube + AI Radio? If `station.mode` is already `youtube_sim`, return false.",
        criteria: {
          true_description: "Real radio stream is failing or unreachable; switch to YouTube + AI simulation.",
          false_description: "Real radio stream is healthy or already running in YouTube simulation mode.",
        },
      },
    },
  });

  const latencyMs = Date.now() - started;
  if (!result.answers) {
    throw new Error(
      `La API de decisiones JEV no devolvió respuestas (${JSON.stringify(result.prompt_feedback || {})}).`,
    );
  }

  const interjectAns = result.answers.should_interject;
  const intentAns = result.answers.speech_intent;
  const vibeAns = result.answers.vibe_alignment;
  const pacingAns = result.answers.pacing_action;
  const fallbackAns = result.answers.should_fallback_to_sim;

  const interjectProb = interjectAns?.type === "noul" ? interjectAns.noul : 0.01;
  const interjectConf = interjectAns?.type === "noul" ? interjectAns.confidence : 0.5;
  const shouldInterjectPassed =
    interjectProb >= jevParams.interjectionThreshold && interjectConf >= jevParams.confidenceGate * 0.85;

  const fallbackProb = fallbackAns?.type === "noul" ? fallbackAns.noul : 0.01;
  const fallbackConf = fallbackAns?.type === "noul" ? fallbackAns.confidence : 0.5;
  const shouldFallbackPassed =
    stationContext.mode === "real_radio" &&
    fallbackProb >= jevParams.fallbackSensitivity &&
    fallbackConf >= jevParams.confidenceGate * 0.85;

  const vibeScoreRaw = vibeAns?.type === "score" ? vibeAns.score : 2;
  const vibeScoreDisplay = Number((vibeScoreRaw + 1).toFixed(2)); // 1..5 human scale
  const vibeProbs = vibeAns?.type === "score" ? vibeAns.probabilities : {};
  const topVibeIdx = Object.entries(vibeProbs).sort(([, a], [, b]) => b - a)[0]?.[0];
  const topLevelLabel =
    topVibeIdx && vibeAns?.type === "score" ? vibeAns.legend[topVibeIdx] || VIBE_RUBRIC_CRITERIA[2] : VIBE_RUBRIC_CRITERIA[2];

  const intentChoice = intentAns?.type === "choice" ? intentAns.choice : "station_id";
  const intentConf = intentAns?.type === "choice" ? intentAns.confidence : 0.5;
  const intentProbs = intentAns?.type === "choice" ? intentAns.probabilities : {};

  const pacingChoice = pacingAns?.type === "choice" ? pacingAns.choice : "keep_playing";
  const pacingConf = pacingAns?.type === "choice" ? pacingAns.confidence : 0.5;
  const pacingProbs = pacingAns?.type === "choice" ? pacingAns.probabilities : {};

  let resolvedAction: "keep_playing" | "duck_and_speak" | "skip_to_better_fit" | "switch_to_youtube_sim" =
    "keep_playing";
  let resolvedIntent = intentChoice;
  let reason = `JEV (${Math.round(latencyMs)}ms) mantuvo reproducción continua`;

  if (shouldFallbackPassed || (stationContext.mode === "real_radio" && pacingChoice === "switch_to_youtube_sim" && pacingConf >= jevParams.confidenceGate)) {
    resolvedAction = "switch_to_youtube_sim";
    resolvedIntent = "fallback_announcement";
    reason = `JEV detectó degradación de stream (P=${(fallbackProb * 100).toFixed(1)}% >= ${(jevParams.fallbackSensitivity * 100).toFixed(0)}%) y activó simulación YouTube + IA`;
  } else if (
    (stationContext.mode === "youtube_sim" || stationContext.mode === "sonovision") &&
    pacingChoice === "skip_to_better_fit" &&
    pacingConf >= jevParams.confidenceGate &&
    vibeScoreDisplay < Math.max(1.8, jevParams.energyTarget - 1.5)
  ) {
    resolvedAction = "skip_to_better_fit";
    resolvedIntent = "transition_bridge";
    reason = `JEV alineación ${vibeScoreDisplay.toFixed(2)}/5 debajo del objetivo ${jevParams.energyTarget}/5; saltando a mejor pista`;
  } else if (
    shouldInterjectPassed ||
    (pacingChoice === "duck_and_speak" && pacingConf >= jevParams.confidenceGate) ||
    Boolean(playbackState.listenerMessage && interjectProb >= 0.45)
  ) {
    resolvedAction = "duck_and_speak";
    if (stationContext.mode === "sonovision" && resolvedIntent === "station_id") {
      resolvedIntent = "sonovision_ip_wap";
    }
    reason = `JEV aprobó intervención de locutora (P=${(interjectProb * 100).toFixed(1)}%, conf=${(interjectConf * 100).toFixed(0)}%, intent=${resolvedIntent})`;
  }

  return {
    model: "gemini-decision-1",
    latencyMs,
    totalOutputTokens: 0,
    evaluatedAt: new Date().toISOString(),
    answers: {
      should_interject: {
        noul: interjectProb,
        confidence: interjectConf,
        threshold: jevParams.interjectionThreshold,
        passed: shouldInterjectPassed,
      },
      speech_intent: {
        choice: intentChoice,
        confidence: intentConf,
        probabilities: intentProbs,
      },
      vibe_alignment: {
        score: vibeScoreDisplay,
        normalized: vibeScoreRaw / (VIBE_RUBRIC_CRITERIA.length - 1),
        confidence: vibeAns?.type === "score" ? vibeAns.confidence : 0.5,
        topLevelLabel,
        probabilities: vibeProbs,
        targetEnergy: jevParams.energyTarget,
      },
      pacing_action: {
        choice: pacingChoice,
        confidence: pacingConf,
        probabilities: pacingProbs,
      },
      should_fallback_to_sim: {
        noul: fallbackProb,
        confidence: fallbackConf,
        threshold: jevParams.fallbackSensitivity,
        passed: shouldFallbackPassed,
      },
    },
    resolvedDirective: {
      action: resolvedAction,
      intent: resolvedIntent,
      reason,
    },
  };
}

const HOST_VOICE_MAP: Record<string, { voiceName: string; style: string; personaDesc: string }> = {
  Valeria: {
    voiceName: "Aoede",
    style: "Cálida, expresiva, profesional locutora de radio FM nocturna",
    personaDesc: "Valeria, locutora carismática y cercana con estilo de radio musical contemporánea",
  },
  "Sofía": {
    voiceName: "Kore",
    style: "Serena, envolvente, tono íntimo de radio lo-fi y jazz",
    personaDesc: "Sofía, locutora nocturna pausada y reflexiva",
  },
  Mateo: {
    voiceName: "Puck",
    style: "Dinámico, entusiasta, ritmo ágil de radio electrónica e indie",
    personaDesc: "Mateo, locutor enérgico especialista en música y tecnología",
  },
  Elena: {
    voiceName: "Zephyr",
    style: "Culta, clara y articulada presentadora cultural",
    personaDesc: "Elena, presentadora cultural con datos musicales precisos",
  },
  Camila: {
    voiceName: "Leda",
    style: "Suave, analítica y conversacional co-locutora de radio en cabina",
    personaDesc: "Camila, co-locutora especialista en tecnología IP-WAP y diálogo en cabina",
  },
};

export interface NeuralSpeechSynthesisResult {
  audioBase64: string | null;
  mimeType: string;
  voiceName: string;
  ttsModel: string;
  sampleRateHz: number;
  ttsError?: string;
}

export async function synthesizeNeuralSpeech(
  apiKey: string,
  opts: {
    text: string;
    hostName?: string;
    voiceName?: string;
    style?: string;
    language?: "es" | "en";
  },
): Promise<NeuralSpeechSynthesisResult> {
  const cleanText = String(opts.text || "").replace(/[*_#`]/g, "").trim();
  if (!cleanText) {
    throw new Error("El texto para la síntesis neural está vacío.");
  }

  const hostProfile =
    (opts.hostName && HOST_VOICE_MAP[opts.hostName]) || HOST_VOICE_MAP.Valeria;
  const resolvedVoiceName =
    opts.voiceName && /^[A-Za-z0-9_-]{2,32}$/.test(opts.voiceName.trim())
      ? opts.voiceName.trim()
      : hostProfile.voiceName;
  const resolvedStyle =
    opts.style && opts.style.trim() ? opts.style.trim() : hostProfile.style;
  const resolvedLang: "es" | "en" = opts.language === "en" ? "en" : "es";

  let audioBase64: string | null = null;
  let ttsError: string | undefined;
  let usedTtsModel = "gemini-3.8-flash-tts";

  const tryGenerateContentTts = async (
    modelName: string,
    apiVersion: "v1beta" | "v1alpha",
    includeSpeechMetadata: boolean,
  ): Promise<string | null> => {
    const client = new GoogleGenAI({
      apiKey,
      apiVersion,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
    const part: Record<string, unknown> = includeSpeechMetadata
      ? { text: cleanText, speechMetadata: { style: resolvedStyle } }
      : { text: cleanText };
    const ttsResp = await client.models.generateContent({
      model: modelName,
      contents: [{ role: "user", parts: [part as any] }],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: resolvedVoiceName,
            },
          },
        },
      },
    });
    const parts = ttsResp.candidates?.[0]?.content?.parts || [];
    for (const p of parts) {
      if (p.inlineData?.data) {
        return p.inlineData.data;
      }
    }
    return null;
  };

  const tryInteractionsTts = async (modelName: string): Promise<string | null> => {
    const langTag = resolvedLang === "en" ? "en-US" : "es-ES";
    const resp = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
        "Api-Revision": "2026-05-20",
        "User-Agent": "aistudio-build",
      },
      body: JSON.stringify({
        model: modelName,
        input: `# AUDIO PROFILE: ${opts.hostName || resolvedVoiceName}\nStyle: ${resolvedStyle}\n\n#### TRANSCRIPT\n${cleanText}`,
        response_modalities: ["audio"],
        generation_config: {
          speech_config: [{ voice: resolvedVoiceName, language: langTag }],
        },
        store: false,
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Interactions TTS HTTP ${resp.status}: ${errText.slice(0, 200)}`);
    }
    const data: any = await resp.json();
    for (const step of Array.isArray(data?.steps) ? data.steps : []) {
      for (const item of Array.isArray(step?.content) ? step.content : []) {
        if (
          (item?.type === "audio" || String(item?.mime_type || "").startsWith("audio/")) &&
          typeof item?.data === "string"
        ) {
          return item.data;
        }
      }
    }
    return null;
  };

  const attempts: Array<{ label: string; fn: () => Promise<string | null> }> = [
    {
      label: "gemini-3.8-flash-tts",
      fn: () => tryGenerateContentTts("gemini-3.8-flash-tts", "v1beta", true),
    },
    {
      label: "gemini-3.8-flash-tts",
      fn: () => tryGenerateContentTts("gemini-3.8-flash-tts", "v1alpha", true),
    },
    {
      label: "gemini-3.8-flash-tts (interactions)",
      fn: () => tryInteractionsTts("gemini-3.8-flash-tts"),
    },
    {
      label: "gemini-3.1-flash-tts-preview",
      fn: () => tryInteractionsTts("gemini-3.1-flash-tts-preview"),
    },
    {
      label: "gemini-3.8-flash-lite-tts",
      fn: () => tryGenerateContentTts("gemini-3.8-flash-lite-tts", "v1beta", false),
    },
    {
      label: "gemini-2.5-flash-preview-tts",
      fn: () => tryGenerateContentTts("gemini-2.5-flash-preview-tts", "v1beta", false),
    },
  ];

  const errors: string[] = [];
  for (const attempt of attempts) {
    try {
      const data = await attempt.fn();
      if (data) {
        audioBase64 = data;
        usedTtsModel = attempt.label;
        break;
      }
    } catch (err: any) {
      errors.push(`${attempt.label}: ${err?.message || String(err)}`);
    }
  }

  if (!audioBase64 && errors.length > 0) {
    ttsError = errors[0];
  }

  return {
    audioBase64,
    mimeType: "audio/wav",
    voiceName: resolvedVoiceName,
    ttsModel: usedTtsModel,
    sampleRateHz: 24000,
    ttsError,
  };
}

export async function generateAnnouncerIntervention(
  apiKey: string,
  opts: {
    stationName: string;
    genre: string;
    mood: string;
    hostName: string;
    language: "es" | "en";
    intent: string;
    currentTrackTitle: string;
    currentTrackChannel: string;
    nextTrackTitle?: string;
    listenerMessage?: string;
    fallbackFromStation?: string;
    taskBrief?: string;
    sourceLinkUrl?: string;
    voiceName?: string;
    style?: string;
    hostSlot?: "primary" | "secondary";
    replyToScript?: string;
  },
): Promise<{
  scriptText: string;
  audioBase64: string | null;
  mimeType: string;
  voiceName: string;
  ttsModel: string;
  sampleRateHz: number;
  ttsError?: string;
}> {
  const studioAi = createStudioAi(apiKey);
  const hostProfile = HOST_VOICE_MAP[opts.hostName] || HOST_VOICE_MAP.Valeria;

  const langPrompt =
    opts.language === "en"
      ? "Write strictly in natural, fluent broadcast English."
      : "Escribe estrictamente en español neutro natural de locución de radio FM (sin usar corchetes, asteriscos ni acotaciones teatrales).";

  const intentDetails =
    opts.intent === "cohost_reply" && opts.replyToScript
      ? `You are Co-Host #2 responding live in the studio to what the lead host just said on air: "${opts.replyToScript}". React warmly, add a fresh perspective about "${opts.currentTrackTitle}" (${opts.currentTrackChannel}) and SonoRadio Difusora's IP-WAP network, and hand the floor back smoothly.`
      : opts.intent === "official_presentation"
        ? `Deliver the official, inspiring radio network presentation word-for-word in essence: introduce "SonoRadio Difusora, la nueva Red de Transmisiones de Ondas de Radio creada en Aguascalientes por Efraín Flores Díaz". Highlight its encrypted IP-WAP web wave transmission without expensive antennas and invite listeners to enjoy the current segment "${opts.currentTrackTitle}".`
        : opts.intent === "sonovision_ip_wap" || Boolean(opts.taskBrief)
          ? `Execute this radio broadcast assignment for "${opts.stationName}": ${
              opts.taskBrief ||
              "Presenta SonoRadio Difusora, la nueva Red de Transmisiones de Ondas de Radio creada en Aguascalientes por Efraín Flores Díaz, operando sobre redes y paquetes IP-WAP encriptados (AES-256-GCM) sin costosas antenas RF."
            }${opts.sourceLinkUrl ? ` Linked architecture node: ${opts.sourceLinkUrl}.` : ""} Mention the active background YouTube segment "${opts.currentTrackTitle}" (${opts.currentTrackChannel}) smoothly.`
          : opts.intent === "fallback_announcement"
            ? `Explain briefly that the live stream "${opts.fallbackFromStation || opts.stationName}" had an interruption, so the station automatically switched to YouTube + AI Radio simulation mode and is now playing "${opts.currentTrackTitle}".`
            : opts.intent === "listener_callout" && opts.listenerMessage
              ? `Respond warmly to this live listener message/request: "${opts.listenerMessage}", connecting it with the current track "${opts.currentTrackTitle}".`
              : opts.intent === "transition_bridge" && opts.nextTrackTitle
                ? `Do a smooth DJ transition from "${opts.currentTrackTitle}" into the next track "${opts.nextTrackTitle}".`
                : opts.intent === "cultural_trivia"
                  ? `Share a brief, engaging musical or cultural note fitting the "${opts.genre}" vibe and current track "${opts.currentTrackTitle}" (${opts.currentTrackChannel}).`
                  : opts.intent === "station_id"
                    ? `Deliver a punchy live station ID for "SonoRadio Difusora · ${opts.stationName}" (${opts.genre}, mood ${opts.mood}), creada en Aguascalientes por Efraín Flores Díaz, and mention the current track "${opts.currentTrackTitle}".`
                    : `Introduce the current YouTube track "${opts.currentTrackTitle}" from "${opts.currentTrackChannel}" on "${opts.stationName}".`;

  const scriptPrompt = `Station: ${opts.stationName} | Genre: ${opts.genre} | Mood: ${opts.mood}
Host: ${hostProfile.personaDesc} (${opts.hostSlot === "secondary" ? "Co-Locutora Canal B" : "Locutora Principal Canal A"})
Segment intent: ${opts.intent}
Task: ${intentDetails}
Constraints: Write ONLY 2 to 4 natural spoken sentences (max 70 words). Do NOT include stage directions, speaker labels, emojis, hashtags, URLs read character-by-character, or markdown. ${langPrompt}`;

  const scriptConfig = {
    thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    systemInstruction:
      "You are a professional live FM & web radio DJ/announcer. Output only the exact spoken words ready for immediate neural text-to-speech synthesis.",
  };

  let scriptText = "";
  const scriptModels = ["gemini-4-hydrogen", "gemini-3.8-flash", "gemini-3.1-flash-lite"];
  let lastScriptError: any = null;
  for (const modelName of scriptModels) {
    try {
      const scriptResp = await studioAi.models.generateContent({
        model: modelName,
        contents: scriptPrompt,
        config: scriptConfig,
      });
      const candidate = (scriptResp.text || "").replace(/[*_#`]/g, "").trim();
      if (candidate) {
        scriptText = candidate;
        break;
      }
    } catch (err: any) {
      lastScriptError = err;
    }
  }

  if (!scriptText) {
    if (opts.intent === "official_presentation" || opts.intent === "sonovision_ip_wap") {
      scriptText =
        opts.language === "en"
          ? `Welcome to SonoRadio Difusora, the new Radio Wave Transmission Network created in Aguascalientes by Efraín Flores Díaz. Operating over encrypted IP-WAP router networks without costly RF antennas, enjoy ${opts.currentTrackTitle} right now.`
          : `Bienvenidos a SonoRadio Difusora, la nueva Red de Transmisiones de Ondas de Radio creada en Aguascalientes por Efraín Flores Díaz. Transmitiendo mediante redes y encriptado IP-WAP sin costosas antenas, disfruta ahora de ${opts.currentTrackTitle}.`;
    } else if (lastScriptError) {
      throw lastScriptError;
    } else {
      throw new Error("El modelo no generó guion para la locutora.");
    }
  }

  const ttsResult = await synthesizeNeuralSpeech(apiKey, {
    text: scriptText,
    hostName: opts.hostName,
    voiceName: opts.voiceName,
    style: opts.style,
    language: opts.language,
  });

  return {
    scriptText,
    ...ttsResult,
  };
}

export async function generateShowNotesQuickTags(
  apiKey: string,
  stationName: string,
  genre: string,
): Promise<string[]> {
  const studioAi = createStudioAi(apiKey);
  const resp = await studioAi.models.generateContent({
    model: "gemini-4-hydrogen",
    contents: `Suggest 3 short YouTube music search queries suitable for a "${genre}" radio station named "${stationName}".`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
    },
  });
  try {
    const arr = JSON.parse(resp.text || "[]");
    return Array.isArray(arr) ? arr.slice(0, 3).map(String) : [];
  } catch {
    return [];
  }
}
