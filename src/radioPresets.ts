import { JevParameters, SimulatedStationPreset } from './types';
import sonovisionCover from './assets/images/station_sonovision_wap_1796071342948.jpg';
import lofiCover from './assets/images/station_lofi_night_1796070604186.jpg';
import synthCover from './assets/images/station_synth_pulse_1796070604746.jpg';
import jazzCover from './assets/images/station_jazz_cafe_1796070604910.jpg';
import indieCover from './assets/images/station_indie_waves_1796070605633.jpg';

export const SONOVISION_EXTERNAL_URL =
  'https://ais-dev-e7y4tgu5tnev3jm3f5uusi-856113614547.us-east1.run.app';

export const SONOVISION_DEFAULT_TASK_BRIEF =
  'Presenta oficialmente a SonoRadio Difusora, la nueva Red de Transmisiones de Ondas de Radio creada en Aguascalientes por Efraín Flores Díaz, operando sobre redes y túnel encriptado IP-WAP de router (AES-256-GCM) sin costosas antenas RF y con reproducción persistente en segundo plano de YouTube.';

export const SONORADIO_OFFICIAL_PRESENTATION =
  'Presenta al aire de manera emotiva y profesional a SonoRadio Difusora, la nueva Red de Transmisiones de Ondas de Radio creada en Aguascalientes por Efraín Flores Díaz.';

export const DEFAULT_JEV_PARAMETERS: JevParameters = {
  interjectionThreshold: 0.62,
  confidenceGate: 0.68,
  energyTarget: 4,
  duckingLevel: 18,
  evalCadenceSec: 45,
  fallbackSensitivity: 0.60,
};

export const AI_HOST_PERSONAS: Array<{
  name: 'Valeria' | 'Sofía' | 'Mateo' | 'Elena';
  role: string;
  voiceLabel: string;
}> = [
  { name: 'Valeria', role: 'FM Contemporánea · Voz Neural Aoede', voiceLabel: 'Aoede' },
  { name: 'Sofía', role: 'Nocturna Lo-Fi · Voz Neural Kore', voiceLabel: 'Kore' },
  { name: 'Mateo', role: 'Electrónica & Tech · Voz Neural Puck', voiceLabel: 'Puck' },
  { name: 'Elena', role: 'Cultura & Jazz · Voz Neural Zephyr', voiceLabel: 'Zephyr' },
];

export const CO_HOST_PERSONAS: Array<{
  name: 'Camila' | 'Sofía' | 'Elena' | 'Mateo' | 'Valeria';
  role: string;
  voiceLabel: string;
}> = [
  { name: 'Camila', role: 'Co-Locutora Tech & IP-WAP · Voz Neural Leda', voiceLabel: 'Leda' },
  { name: 'Sofía', role: 'Nocturna Lo-Fi · Voz Neural Kore', voiceLabel: 'Kore' },
  { name: 'Elena', role: 'Cultura & Análisis · Voz Neural Zephyr', voiceLabel: 'Zephyr' },
  { name: 'Mateo', role: 'Electrónica & Redes · Voz Neural Puck', voiceLabel: 'Puck' },
  { name: 'Valeria', role: 'FM Contemporánea · Voz Neural Aoede', voiceLabel: 'Aoede' },
];

export const NEURAL_VOICE_OPTIONS: Array<{
  id: string;
  label: string;
  tone: string;
}> = [
  { id: '', label: 'Automática según locutora', tone: 'Perfil predeterminado' },
  { id: 'Aoede', label: 'Aoede (Neural Femenina Cálida)', tone: 'Expresiva FM' },
  { id: 'Kore', label: 'Kore (Neural Femenina Serena)', tone: 'Íntima Nocturna' },
  { id: 'Zephyr', label: 'Zephyr (Neural Femenina Clara)', tone: 'Articulada Cultural' },
  { id: 'Leda', label: 'Leda (Neural Femenina Suave)', tone: 'Editorial' },
  { id: 'Puck', label: 'Puck (Neural Masculina Dinámica)', tone: 'Ágil Tech' },
  { id: 'Charon', label: 'Charon (Neural Masculina Grave)', tone: 'Informativa' },
  { id: 'Fenrir', label: 'Fenrir (Neural Masculina Enérgica)', tone: 'Directa' },
  { id: 'Orus', label: 'Orus (Neural Masculina Firme)', tone: 'Broadcast' },
];

export const SIMULATED_STATION_PRESETS: SimulatedStationPreset[] = [
  {
    id: 'sim-sonovision-wap',
    name: 'SonoRadio Difusora · Sonovisión IP-WAP',
    frequency: 'IP-WAP · AGS · 256-GCM',
    genre: 'Red de Transmisiones de Ondas de Radio · Aguascalientes',
    mood: 'Visionario y envolvente',
    description:
      'La nueva Red de Transmisiones de Ondas de Radio creada en Aguascalientes por Efraín Flores Díaz, con distribución encriptada IP-WAP, YouTube persistente y voz neural real.',
    coverImage: sonovisionCover,
    defaultHost: 'Valeria',
    defaultEnergy: 4,
    sourceUrl: SONOVISION_EXTERNAL_URL,
    defaultTaskBrief: SONOVISION_DEFAULT_TASK_BRIEF,
    tracks: [
      {
        videoId: 'BFmEpGYVudY',
        title: 'Los científicos ahora coinciden en que la IA es consciente',
        channel: 'Noah Shaanan Coll Stover',
        durationText: 'YouTube',
        thumbnail: 'https://i.ytimg.com/vi/BFmEpGYVudY/hqdefault.jpg',
      },
      {
        videoId: 'mQUtSUD_tYc',
        title: 'Converse Sem Internet e Compartilhe Arquivos com um Roteador Sem Internet',
        channel: 'INSTRUTOR GONÇALVES',
        durationText: 'YouTube',
        thumbnail: 'https://i.ytimg.com/vi/mQUtSUD_tYc/hqdefault.jpg',
      },
      {
        videoId: 'jfKfPfyJRdk',
        title: 'lofi hip hop radio - beats to relax/study to',
        channel: 'Lofi Girl',
        durationText: 'LIVE',
        thumbnail: 'https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg',
      },
      {
        videoId: '4xDzrJKXOOY',
        title: 'synthwave radio - chill synth / retro beats',
        channel: 'Lofi Girl Synthwave',
        durationText: 'LIVE',
        thumbnail: 'https://i.ytimg.com/vi/4xDzrJKXOOY/hqdefault.jpg',
      },
    ],
  },
  {
    id: 'sim-lofi-nocturna',
    name: 'Frecuencia Nocturna Lo-Fi',
    frequency: '94.7 FM',
    genre: 'Lo-Fi / Chillhop / Ambient',
    mood: 'Íntimo y relajado',
    description: 'Beats cálidos de estudio, lluvia nocturna y comentarios serenos de madrugada.',
    coverImage: lofiCover,
    defaultHost: 'Sofía',
    defaultEnergy: 2,
    tracks: [
      {
        videoId: 'jfKfPfyJRdk',
        title: 'lofi hip hop radio - beats to relax/study to',
        channel: 'Lofi Girl',
        durationText: 'LIVE',
        thumbnail: 'https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg',
      },
      {
        videoId: '5yx6BWlEVcY',
        title: 'Chillhop Radio - jazzy & lofi hip hop beats',
        channel: 'Chillhop Music',
        durationText: 'LIVE',
        thumbnail: 'https://i.ytimg.com/vi/5yx6BWlEVcY/hqdefault.jpg',
      },
      {
        videoId: 'rUxyKA_-grg',
        title: 'lofi hip hop radio - beats to sleep/chill to',
        channel: 'Lofi Girl',
        durationText: 'LIVE',
        thumbnail: 'https://i.ytimg.com/vi/rUxyKA_-grg/hqdefault.jpg',
      },
    ],
  },
  {
    id: 'sim-pulso-electronico',
    name: 'Pulso Electrónico FM',
    frequency: '101.3 FM',
    genre: 'Synthwave / Electronic / Melodic',
    mood: 'Energético y futurista',
    description: 'Sintetizadores analógicos, synthwave y sesiones electrónicas en rotación continua.',
    coverImage: synthCover,
    defaultHost: 'Mateo',
    defaultEnergy: 4,
    tracks: [
      {
        videoId: '4xDzrJKXOOY',
        title: 'synthwave radio - chill synth / retro beats',
        channel: 'Lofi Girl Synthwave',
        durationText: 'LIVE',
        thumbnail: 'https://i.ytimg.com/vi/4xDzrJKXOOY/hqdefault.jpg',
      },
      {
        videoId: 'MVPTGNGiI-4',
        title: 'Nightride FM - Synthwave / Retrowave Radio',
        channel: 'Nightride FM',
        durationText: 'LIVE',
        thumbnail: 'https://i.ytimg.com/vi/MVPTGNGiI-4/hqdefault.jpg',
      },
    ],
  },
  {
    id: 'sim-cafe-jazz',
    name: 'Café Jazz & Soul 88.5',
    frequency: '88.5 FM',
    genre: 'Jazz / Bossa Nova / Soul',
    mood: 'Acústico y elegante',
    description: 'Jazz clásico, café expreso y notas culturales en directo con locución cálida.',
    coverImage: jazzCover,
    defaultHost: 'Elena',
    defaultEnergy: 3,
    tracks: [
      {
        videoId: 'fEvM-OUbaKs',
        title: 'Coffee Shop Jazz & Bossa Nova Instrumental Radio',
        channel: 'Cafe Music BGM',
        durationText: 'LIVE',
        thumbnail: 'https://i.ytimg.com/vi/fEvM-OUbaKs/hqdefault.jpg',
      },
      {
        videoId: 'Dx5qFachd3A',
        title: 'Relaxing Jazz Piano Radio - Slow Jazz Music',
        channel: 'Cafe Music BGM',
        durationText: 'LIVE',
        thumbnail: 'https://i.ytimg.com/vi/Dx5qFachd3A/hqdefault.jpg',
      },
    ],
  },
  {
    id: 'sim-ondas-indie',
    name: 'Ondas Indie & Alternativa',
    frequency: '105.9 FM',
    genre: 'Indie / Alternative / Sessions',
    mood: 'Curado y expresivo',
    description: 'Sesiones en vivo, rock alternativo y estrenos independientes guiados por IA.',
    coverImage: indieCover,
    defaultHost: 'Valeria',
    defaultEnergy: 4,
    tracks: [
      {
        videoId: 'S_MOd40zlYU',
        title: 'dark ambient radio - music to escape/study to',
        channel: 'Lofi Girl Ambient',
        durationText: 'LIVE',
        thumbnail: 'https://i.ytimg.com/vi/S_MOd40zlYU/hqdefault.jpg',
      },
      {
        videoId: 'DWcJFNfaw9c',
        title: 'Chillout & Indie Electronic Session Mix',
        channel: 'College Music',
        durationText: 'LIVE',
        thumbnail: 'https://i.ytimg.com/vi/DWcJFNfaw9c/hqdefault.jpg',
      },
    ],
  },
];
