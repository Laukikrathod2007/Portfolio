import type { El } from './roster';

export interface Bird3 {
  body: string;
  belly: string;
  head: string;
  crest: string;
  beak: string;
  beakTip: string;
  legs: string;
  eye: string;
  ink: string;
  rim: string;
  ribbonA: string;
  ribbonB: string;
  trail: [number, number, number][];
}

export const BIRD: Record<El, Bird3> = {
  ice: {
    body: '#9FD6F2', belly: '#F2FAFE', head: '#A8DCF4', crest: '#3F78C8', beak: '#9C8F86', beakTip: '#5C5450', legs: '#8E8A8C', eye: '#C8372D', ink: '#1D3360', rim: '#FFFFFF',
    ribbonA: '#7CC0EA', ribbonB: '#2F62B8',
    trail: [[0.93, 0.98, 1], [0.7, 0.88, 1], [0.85, 0.95, 1]],
  },
  fire: {
    body: '#F8B24A', belly: '#FFD27A', head: '#F9BE58', crest: '#F25A22', beak: '#E8A15A', beakTip: '#B4563A', legs: '#7A4A2E', eye: '#3A1A10', ink: '#5A200E', rim: '#FFF0B0',
    ribbonA: '#FFB040', ribbonB: '#E2401C',
    trail: [[1, 0.85, 0.45], [1, 0.55, 0.18], [1, 0.38, 0.1]],
  },
  thunder: {
    body: '#F4D23C', belly: '#F7DE66', head: '#F6D94A', crest: '#F2C62C', beak: '#E88A2C', beakTip: '#9C4A16', legs: '#C47A30', eye: '#1A1418', ink: '#231D16', rim: '#FFFFFF',
    ribbonA: '#F4D23C', ribbonB: '#2B2731',
    trail: [[1, 0.98, 0.7], [1, 0.92, 0.35], [0.85, 0.9, 1]],
  },
};

export interface World {
  id: number;
  sun: [number, number, number]; // direction toward the sun
  sunCol: string;
  sunPow: number;
  skyAmb: string;
  groundAmb: string;
  rim: string;
  zenith: string;
  horizon: string;
  fog: string;
  fogDen: number;
  fogNear: number;
  fogFar: number;
  deck: number;
  cloudHi: string;
  cloudLit: string;
  cloudShade: string;
  skyClouds: number;
  cloudOpacity: number;
  streak: string;
  dust: string;
  dustSize: number;
  dustRise: number;
  flashes: boolean;
}

// Ice flies over snow peaks in clear daylight, fire into a sunset over the sea,
// thunder through a storm over green plains and sandstone mesas.
export const WORLD: Record<El, World> = {
  ice: {
    id: 0, sun: [-0.45, 0.62, -0.64], sunCol: '#FFF6E8', sunPow: 1.05, skyAmb: '#9CC2EC', groundAmb: '#7C8EB0', rim: '#E8F6FF',
    zenith: '#2A64C8', horizon: '#CFE5F8', fog: '#CFE3F5', fogDen: 1 / 620, fogNear: 140, fogFar: 950, deck: 0.92, cloudHi: '#FFFFFF', cloudLit: '#FFFFFF', cloudShade: '#B4C8E8', skyClouds: 0.8, cloudOpacity: 0.95,
    streak: '#FFFFFF', dust: '#FFFFFF', dustSize: 0.32, dustRise: -1.2, flashes: false,
  },
  fire: {
    id: 1, sun: [0.18, 0.12, -0.98], sunCol: '#FFB06A', sunPow: 1.45, skyAmb: '#8A5A9A', groundAmb: '#5A3048', rim: '#FFD08A',
    zenith: '#2E2452', horizon: '#FF9358', fog: '#E9906A', fogDen: 1 / 560, fogNear: 110, fogFar: 900, deck: 0.8, cloudHi: '#FFE2B0', cloudLit: '#FFB07A', cloudShade: '#6A3E78', skyClouds: 1, cloudOpacity: 0.92,
    streak: '#FFE0A8', dust: '#FFB050', dustSize: 0.26, dustRise: 1.4, flashes: false,
  },
  thunder: {
    id: 2, sun: [-0.3, 0.75, -0.55], sunCol: '#D8E2E4', sunPow: 0.8, skyAmb: '#7F949C', groundAmb: '#4E5A5A', rim: '#F2F6FF',
    zenith: '#34444E', horizon: '#A3B4B0', fog: '#A3B2AE', fogDen: 1 / 520, fogNear: 100, fogFar: 820, deck: 0.85, cloudHi: '#EEF1F1', cloudLit: '#C9D0D2', cloudShade: '#4A5860', skyClouds: 1, cloudOpacity: 0.97,
    streak: '#FFF6C0', dust: '#D8E4FF', dustSize: 0.18, dustRise: -6, flashes: true,
  },
};
