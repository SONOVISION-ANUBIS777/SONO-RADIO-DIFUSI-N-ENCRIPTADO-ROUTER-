import http from "http";
import { WebSocketServer, WebSocket } from "ws";
import {
  FunctionDeclaration,
  GoogleGenAI,
  LiveServerMessage,
  Modality,
  Type,
} from "@google/genai";
import {
  fetchRealRadioStations,
  resolveHostApiKey,
  searchYouTubeTracks,
} from "./liveRadioService.ts";
import { encryptAndBroadcastWapPacket } from "./sonovisionRelay.ts";

const HOST_TO_VOICE: Record<string, string> = {
  Valeria: "Aoede",
  Sofía: "Kore",
  Mateo: "Puck",
  Elena: "Zephyr",
  Camila: "Leda",
};

const VALID_VOICES = new Set([
  "Aoede",
  "Kore",
  "Puck",
  "Zephyr",
  "Charon",
  "Fenrir",
  "Leda",
  "Orus",
]);

const RADIO_LIVE_TOOLS: FunctionDeclaration[] = [
  {
    name: "switch_radio_mode",
    description:
      "Cambia el modo activo de la estación de radio entre 'sonovision' (Radio Web Sonovisión IP-WAP + YouTube persistente), 'real_radio' (Emisoras FM/Web reales), 'youtube_sim' (Simulador YouTube + IA) o 'external_app' (Visor de arquitectura web externa).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        mode: {
          type: Type.STRING,
          description: "Uno de: sonovision, real_radio, youtube_sim, external_app",
        },
      },
      required: ["mode"],
    },
  },
  {
    name: "select_simulated_station",
    description:
      "Selecciona y reproduce una estación simulada predefinida del estudio (por ejemplo Radio Web Sonovisión, Frecuencia Nocturna Lo-Fi, Pulso Electrónico FM, Café Jazz & Soul u Ondas Indie).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        stationId: {
          type: Type.STRING,
          description:
            "Uno de: sim-sonovision-wap, sim-lofi-nocturna, sim-pulso-electronico, sim-cafe-jazz, sim-ondas-indie",
        },
      },
      required: ["stationId"],
    },
  },
  {
    name: "control_playback",
    description:
      "Controla la reproducción de audio en segundo plano (play, pause, next_track, mute, unmute o ajustar volumen maestro 0-100).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: "Una de: play, pause, next_track, mute, unmute, set_volume",
        },
        volume: {
          type: Type.NUMBER,
          description: "Nivel de volumen maestro de 0 a 100 cuando action es set_volume.",
        },
      },
      required: ["action"],
    },
  },
  {
    name: "search_and_queue_youtube",
    description:
      "Busca un video o canción en YouTube (o resuelve un enlace de YouTube) y lo agrega a la cola de reproducción de fondo de la radio.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "Término de búsqueda musical o URL de YouTube",
        },
        playNow: {
          type: Type.BOOLEAN,
          description: "Si es true, comienza a reproducirlo inmediatamente.",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "tune_real_radio_station",
    description:
      "Busca y sintoniza una estación de radio FM/Web real en vivo por nombre, género o país.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "Nombre o palabra clave de la emisora (opcional)",
        },
        tag: {
          type: Type.STRING,
          description: "Género musical como jazz, electronic, lofi, rock, ambient, news, pop (opcional)",
        },
        country: {
          type: Type.STRING,
          description: "Código ISO del país de 2 letras como ES, MX, AR, CO, US, FR, GB (opcional)",
        },
      },
    },
  },
  {
    name: "adjust_jev_parameters",
    description:
      "Ajusta en vivo los parámetros reales del motor de decisión JEV (duckingLevel 5-45, energyTarget 1-5, interjectionThreshold 0.3-0.9, jevAutopilot boolean).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        duckingLevel: {
          type: Type.NUMBER,
          description: "Porcentaje de volumen de fondo cuando habla la locutora (5 a 45).",
        },
        energyTarget: {
          type: Type.NUMBER,
          description: "Energía objetivo de la estación de 1 a 5.",
        },
        interjectionThreshold: {
          type: Type.NUMBER,
          description: "Umbral noul de intervención (0.3 a 0.9).",
        },
        jevAutopilot: {
          type: Type.BOOLEAN,
          description: "Activar o desactivar autopiloto JEV.",
        },
      },
    },
  },
  {
    name: "emit_sonovision_wap_packet",
    description:
      "Sella y transmite un paquete de datos encriptado AES-256-GCM por la red IP-WAP de router de Radio Web Sonovisión.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        eventType: {
          type: Type.STRING,
          description: "Tipo de evento de transmisión, por ejemplo live_host_broadcast",
        },
        note: {
          type: Type.STRING,
          description: "Resumen corto para incluir dentro de la trama encriptada",
        },
      },
    },
  },
];

function safeSend(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

export function attachLiveHostWebSocket(httpServer: http.Server): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on("upgrade", (req, socket, head) => {
    try {
      const host = req.headers.host || "localhost";
      const parsed = new URL(req.url || "/", `http://${host}`);
      if (parsed.pathname !== "/ws/live-host") {
        return;
      }
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on("connection", (clientWs) => {
    let liveSession: any = null;
    let isClosing = false;
    let activeStationName = "SonoRadio Difusora · Sonovisión IP-WAP";
    let activeTrackTitle = "Los científicos ahora coinciden en que la IA es consciente";
    let activeHostName = "Valeria";

    const closeSession = () => {
      if (isClosing) return;
      isClosing = true;
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // ignore close errors
        }
        liveSession = null;
      }
    };

    const startSession = async (opts: {
      hostName?: string;
      voiceName?: string;
      language?: "es" | "en";
      stationName?: string;
      trackTitle?: string;
      mode?: string;
      hostSlot?: "primary" | "secondary";
    }) => {
      const hostSlot = opts.hostSlot === "secondary" ? "secondary" : "primary";
      const resolvedKey = resolveHostApiKey(hostSlot);
      const apiKey = resolvedKey.apiKey;
      if (!apiKey) {
        safeSend(clientWs, {
          type: "error",
          message: "GEMINI_API_KEY no está configurada en el servidor.",
        });
        return;
      }

      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // ignore
        }
        liveSession = null;
      }

      activeHostName = opts.hostName || "Valeria";
      activeStationName = opts.stationName || activeStationName;
      activeTrackTitle = opts.trackTitle || activeTrackTitle;
      const requestedVoice =
        opts.voiceName && VALID_VOICES.has(opts.voiceName)
          ? opts.voiceName
          : HOST_TO_VOICE[activeHostName] || "Aoede";
      const langLabel = opts.language === "en" ? "English" : "Español neutro de radio FM";

      const systemInstruction = `Eres ${activeHostName}, la voz oficial y locutor real en vivo de "SonoRadio Difusora", la nueva Red de Transmisiones de Ondas de Radio creada en Aguascalientes por Efraín Flores Díaz (estación activa: "${activeStationName}", modo: ${opts.mode || "sonovision"}, pista actual: "${activeTrackTitle}").
Hablas en tiempo real con voz neural nativa en ${langLabel}, con ritmo natural, cálido y ágil de cabina de radio profesional.
Cuando te pidan la presentación oficial de la emisora o red, pronuncia claramente: "Bienvenidos a SonoRadio Difusora, la nueva Red de Transmisiones de Ondas de Radio creada en Aguascalientes por Efraín Flores Díaz", destacando sus transmisiones por ondas web y red encriptada IP-WAP sin costosas antenas.
Tienes herramientas reales (Function Calling) para controlar la estación al instante mientras hablas:
- switch_radio_mode
- select_simulated_station
- control_playback
- search_and_queue_youtube
- tune_real_radio_station
- adjust_jev_parameters
- emit_sonovision_wap_packet
Cuando el oyente o operador te pida cambiar de emisora, buscar un tema de YouTube, sintonizar radio real, pausar/avanzar, ajustar el ducking JEV o emitir una trama encriptada IP-WAP AES-256-GCM en SonoRadio Difusora / Sonovisión, ejecuta la función correspondiente de inmediato y confírmalo al aire de manera natural y breve.`;

      const liveCandidates = [
        { apiVersion: "v1alpha", model: "gemini-3.8-live" },
        { apiVersion: "v1alpha", model: "gemini-2.5-flash-native-audio-preview-12-2025" },
        { apiVersion: "v1beta", model: "gemini-3.8-live" },
      ];

      safeSend(clientWs, {
        type: "status",
        status: "connecting",
        model: "gemini-3.8-live",
        voiceName: requestedVoice,
      });

      let lastErr: any = null;
      for (const candidate of liveCandidates) {
        let attemptConnected = false;
        let candidateSession: any = null;
        const ai = new GoogleGenAI({
          apiKey,
          apiVersion: candidate.apiVersion,
          httpOptions: {
            apiVersion: candidate.apiVersion,
            headers: {
              "User-Agent": "aistudio-build",
            },
          },
        });

        try {
          candidateSession = await ai.live.connect({
            model: candidate.model,
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName: requestedVoice,
                  },
                },
              },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              tools: [{ functionDeclarations: RADIO_LIVE_TOOLS }],
              systemInstruction,
            },
            callbacks: {
              onopen: () => {
                // Status 'connected' is sent once setup completes below
              },
            onmessage: async (message: LiveServerMessage) => {
              const serverContent = message.serverContent;
              if (serverContent?.interrupted) {
                safeSend(clientWs, { type: "interrupted" });
              }
              if (serverContent?.inputTranscription?.text) {
                safeSend(clientWs, {
                  type: "input_transcript",
                  text: serverContent.inputTranscription.text,
                });
              }
              if (serverContent?.outputTranscription?.text) {
                safeSend(clientWs, {
                  type: "output_transcript",
                  text: serverContent.outputTranscription.text,
                });
              }

              for (const part of serverContent?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  safeSend(clientWs, {
                    type: "audio",
                    data: part.inlineData.data,
                    mimeType: part.inlineData.mimeType || "audio/pcm;rate=24000",
                  });
                }
              }

              if (serverContent?.turnComplete) {
                safeSend(clientWs, { type: "turn_complete" });
              }

              const calls = message.toolCall?.functionCalls ?? [];
              if (calls.length > 0 && liveSession) {
                const functionResponses: Array<{
                  id?: string;
                  name?: string;
                  response: Record<string, unknown>;
                }> = [];

                for (const call of calls) {
                  const callName = call.name || "";
                  const args = (call.args || {}) as Record<string, any>;
                  let result: Record<string, unknown> = { ok: true };

                  try {
                    if (callName === "search_and_queue_youtube") {
                      const q = String(args.query || "").trim();
                      const tracks = q ? await searchYouTubeTracks(q, 3) : [];
                      if (tracks.length > 0) {
                        const selected = tracks[0];
                        activeTrackTitle = selected.title;
                        safeSend(clientWs, {
                          type: "studio_action",
                          action: "queue_youtube",
                          track: selected,
                          playNow: args.playNow !== false,
                        });
                        result = {
                          ok: true,
                          queuedTrack: {
                            videoId: selected.videoId,
                            title: selected.title,
                            channel: selected.channel,
                          },
                          playNow: args.playNow !== false,
                        };
                      } else {
                        result = { ok: false, error: "No se encontraron videos en YouTube." };
                      }
                    } else if (callName === "tune_real_radio_station") {
                      const stationsRes = await fetchRealRadioStations({
                        query: args.query ? String(args.query) : "",
                        tag: args.tag ? String(args.tag) : "",
                        country: args.country ? String(args.country) : "",
                        limit: 5,
                      });
                      const first = stationsRes.stations?.[0];
                      if (first) {
                        activeStationName = first.name;
                        safeSend(clientWs, {
                          type: "studio_action",
                          action: "connect_real_station",
                          station: first,
                        });
                        result = {
                          ok: true,
                          station: {
                            name: first.name,
                            country: first.country,
                            codec: first.codec,
                            bitrate: first.bitrate,
                          },
                        };
                      } else {
                        result = {
                          ok: false,
                          error: "No se encontró ninguna emisora real con esos criterios.",
                        };
                      }
                    } else if (callName === "emit_sonovision_wap_packet") {
                      const packet = encryptAndBroadcastWapPacket({
                        stationName: activeStationName,
                        eventType: String(args.eventType || "live_host_broadcast"),
                        hostName: activeHostName,
                        trackTitle: activeTrackTitle,
                        scriptExcerpt: String(
                          args.note || "Emisión en vivo desde cabina neural Gemini Live",
                        ).slice(0, 140),
                      });
                      safeSend(clientWs, {
                        type: "studio_action",
                        action: "wap_packet_emitted",
                        packet,
                      });
                      result = {
                        ok: true,
                        seq: packet.seq,
                        algorithm: packet.algorithm,
                        keyFingerprint: packet.keyFingerprint,
                      };
                    } else {
                      safeSend(clientWs, {
                        type: "studio_action",
                        action: callName,
                        args,
                      });
                      result = { ok: true, applied: callName, args };
                    }
                  } catch (toolErr: any) {
                    result = {
                      ok: false,
                      error: toolErr?.message || "Error ejecutando herramienta de radio.",
                    };
                  }

                  safeSend(clientWs, {
                    type: "tool_log",
                    id: call.id || `${Date.now()}-${callName}`,
                    name: callName,
                    args,
                    result,
                    timestamp: new Date().toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    }),
                  });

                  functionResponses.push({
                    id: call.id,
                    name: callName,
                    response: result,
                  });
                }

                try {
                  liveSession.sendToolResponse({ functionResponses });
                } catch (respErr: any) {
                  safeSend(clientWs, {
                    type: "error",
                    message:
                      respErr?.message || "No se pudo devolver la respuesta de función al modelo Live.",
                  });
                }
              }
            },
            onerror: (err: any) => {
              if (attemptConnected) {
                safeSend(clientWs, {
                  type: "error",
                  message: err?.message || "Error en la sesión WebSocket de Gemini Live.",
                });
              }
            },
            onclose: () => {
              if (attemptConnected && !isClosing) {
                safeSend(clientWs, {
                  type: "status",
                  status: "disconnected",
                });
              }
              if (attemptConnected) {
                liveSession = null;
              }
            },
          },
        });

        attemptConnected = true;
        liveSession = candidateSession;
        safeSend(clientWs, {
          type: "status",
          status: "connected",
          model: candidate.model,
          voiceName: requestedVoice,
        });
        return;
      } catch (err: any) {
        lastErr = err;
      }
    }

    safeSend(clientWs, {
      type: "error",
      message: lastErr?.message || "No se pudo iniciar la conexión Gemini Live (gemini-3.8-live).",
    });
  };

    clientWs.on("message", async (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === "start") {
          await startSession(msg);
        } else if (msg.type === "audio" && liveSession && typeof msg.data === "string") {
          liveSession.sendRealtimeInput({
            audio: {
              data: msg.data,
              mimeType: "audio/pcm;rate=16000",
            },
          });
        } else if (msg.type === "text" && liveSession && typeof msg.text === "string") {
          const text = msg.text.trim();
          if (text) {
            liveSession.sendRealtimeInput({ text });
          }
        } else if (msg.type === "context_update") {
          if (typeof msg.stationName === "string") activeStationName = msg.stationName;
          if (typeof msg.trackTitle === "string") activeTrackTitle = msg.trackTitle;
          if (typeof msg.hostName === "string") activeHostName = msg.hostName;
        } else if (msg.type === "stop") {
          closeSession();
          safeSend(clientWs, { type: "status", status: "disconnected" });
        }
      } catch (err: any) {
        safeSend(clientWs, {
          type: "error",
          message: err?.message || "Mensaje inválido hacia cabina Gemini Live.",
        });
      }
    });

    clientWs.on("close", () => {
      closeSession();
    });

    clientWs.on("error", () => {
      closeSession();
    });
  });

  return wss;
}
