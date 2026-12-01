import crypto from "node:crypto";
import os from "node:os";
import type express from "express";

export interface EncryptedIpWapPacket {
  seq: number;
  timestamp: string;
  stationId: string;
  stationName: string;
  sourceUrl: string;
  algorithm: "AES-256-GCM";
  keyFingerprint: string;
  ivHex: string;
  authTagHex: string;
  ciphertextB64: string;
  verified?: boolean;
}

export interface NetworkWapEndpoint {
  interfaceName: string;
  family: "IPv4" | "IPv6";
  address: string;
  netmask: string;
  cidr: string | null;
  mac: string;
  internal: boolean;
  wapStreamUrl: string;
}

const SONOVISION_LINK_URL =
  "https://ais-dev-e7y4tgu5tnev3jm3f5uusi-856113614547.us-east1.run.app";

// Ephemeral 256-bit station encryption key for IP-WAP packet sealing (AES-256-GCM)
const stationMasterKey = crypto.randomBytes(32);
const keyFingerprint = crypto
  .createHash("sha256")
  .update(stationMasterKey)
  .digest("hex")
  .slice(0, 16)
  .toUpperCase();

let packetSequence = 0;
const recentPackets: EncryptedIpWapPacket[] = [];
const sseClients = new Set<express.Response>();

export function getSonovisionNetworkInfo(port = 3000): {
  stationName: string;
  sourceLink: string;
  encryption: {
    algorithm: "AES-256-GCM";
    keyBits: 256;
    keyFingerprint: string;
    transportMode: "IP-WAP Router Mesh (Zero RF Antennas)";
  };
  interfaces: NetworkWapEndpoint[];
  connectedListeners: number;
  recentPackets: EncryptedIpWapPacket[];
} {
  const rawIfaces = os.networkInterfaces();
  const interfaces: NetworkWapEndpoint[] = [];

  for (const [ifaceName, entries] of Object.entries(rawIfaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family !== "IPv4") continue;
      interfaces.push({
        interfaceName: ifaceName,
        family: "IPv4",
        address: entry.address,
        netmask: entry.netmask,
        cidr: entry.cidr ?? null,
        mac: entry.mac,
        internal: entry.internal,
        wapStreamUrl: `http://${entry.address}:${port}/api/sonovision/live-feed`,
      });
    }
  }

  // Prefer non-internal LAN/router interfaces first
  interfaces.sort((a, b) => Number(a.internal) - Number(b.internal));

  return {
    stationName: "Radio Web Sonovisión · Red IP-WAP",
    sourceLink: SONOVISION_LINK_URL,
    encryption: {
      algorithm: "AES-256-GCM",
      keyBits: 256,
      keyFingerprint,
      transportMode: "IP-WAP Router Mesh (Zero RF Antennas)",
    },
    interfaces,
    connectedListeners: sseClients.size,
    recentPackets: recentPackets.slice(0, 10),
  };
}

export function encryptAndBroadcastWapPacket(payload: {
  stationName?: string;
  sourceUrl?: string;
  eventType: string;
  hostName?: string;
  trackTitle?: string;
  scriptExcerpt?: string;
}): EncryptedIpWapPacket {
  packetSequence += 1;
  const iv = crypto.randomBytes(12);
  const stationName = payload.stationName || "Radio Web Sonovisión · Red IP-WAP";
  const sourceUrl = payload.sourceUrl || SONOVISION_LINK_URL;

  const plaintext = JSON.stringify({
    seq: packetSequence,
    ts: new Date().toISOString(),
    station: stationName,
    sourceUrl,
    eventType: payload.eventType,
    hostName: payload.hostName || "Valeria",
    trackTitle: payload.trackTitle || "",
    scriptExcerpt: payload.scriptExcerpt || "",
  });

  const cipher = crypto.createCipheriv("aes-256-gcm", stationMasterKey, iv);
  cipher.setAAD(Buffer.from(`sonovision-wap:${packetSequence}`, "utf8"));
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const packet: EncryptedIpWapPacket = {
    seq: packetSequence,
    timestamp: new Date().toISOString(),
    stationId: "sonovision-wap",
    stationName,
    sourceUrl,
    algorithm: "AES-256-GCM",
    keyFingerprint,
    ivHex: iv.toString("hex"),
    authTagHex: authTag.toString("hex"),
    ciphertextB64: encrypted.toString("base64"),
    verified: true,
  };

  recentPackets.unshift(packet);
  if (recentPackets.length > 20) recentPackets.pop();

  const ssePayload = `data: ${JSON.stringify(packet)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(ssePayload);
    } catch {
      sseClients.delete(client);
    }
  }

  return packet;
}

export function verifyAndDecryptWapPacket(packet: EncryptedIpWapPacket): {
  verified: boolean;
  decryptedPayload: Record<string, unknown>;
} {
  const iv = Buffer.from(packet.ivHex, "hex");
  const authTag = Buffer.from(packet.authTagHex, "hex");
  const ciphertext = Buffer.from(packet.ciphertextB64, "base64");

  const decipher = crypto.createDecipheriv("aes-256-gcm", stationMasterKey, iv);
  decipher.setAAD(Buffer.from(`sonovision-wap:${packet.seq}`, "utf8"));
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString(
    "utf8",
  );
  return {
    verified: true,
    decryptedPayload: JSON.parse(decrypted),
  };
}

export function registerSonovisionSseClient(req: express.Request, res: express.Response): void {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });

  sseClients.add(res);

  // Send initial handshake packet
  const handshake = encryptAndBroadcastWapPacket({
    eventType: "wap_tunnel_handshake",
    scriptExcerpt: "Nodo receptor conectado al túnel encriptado AES-256-GCM de Sonovisión Web.",
  });
  res.write(`data: ${JSON.stringify(handshake)}\n\n`);

  const keepAlive = setInterval(() => {
    try {
      res.write(`:\n\n`);
    } catch {
      clearInterval(keepAlive);
    }
  }, 15000);

  req.on("close", () => {
    clearInterval(keepAlive);
    sseClients.delete(res);
  });
}

export async function probeExternalSonovisionNode(targetUrl: string): Promise<{
  url: string;
  reachable: boolean;
  statusCode: number;
  latencyMs: number;
  requiresBrowserSession: boolean;
  note: string;
}> {
  const started = Date.now();
  try {
    const parsed = new URL(targetUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new Error("Solo se permiten URLs HTTP/HTTPS");
    }
    const resp = await fetch(parsed.toString(), {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
    });
    const latencyMs = Date.now() - started;
    const location = resp.headers.get("location") || "";
    const requiresBrowserSession =
      resp.status === 302 && location.includes("__cookie_check");

    return {
      url: parsed.toString(),
      reachable: resp.status >= 200 && resp.status < 400,
      statusCode: resp.status,
      latencyMs,
      requiresBrowserSession,
      note: requiresBrowserSession
        ? "Nodo web activo en Cloud Run (autenticación de sesión en navegador). Puedes abrirlo en el visor integrado y transmitir vía túnel IP-WAP."
        : `Nodo web respondió HTTP ${resp.status} en ${latencyMs} ms.`,
    };
  } catch (err: any) {
    return {
      url: targetUrl,
      reachable: false,
      statusCode: 0,
      latencyMs: Date.now() - started,
      requiresBrowserSession: false,
      note: err?.message || "No se pudo contactar el nodo web externo.",
    };
  }
}
