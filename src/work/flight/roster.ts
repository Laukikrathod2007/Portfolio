export type El = 'ice' | 'fire' | 'thunder';
export const ELEMENTS: El[] = ['ice', 'fire', 'thunder'];

/** The three birds you can ride. Original designs and names (no franchise names or art). */
export const ROSTER: { el: El; kanji: string; name: string; role: string; line: string; world: string; color: string; glow: string }[] = [
  { el: 'ice', kanji: '氷', name: 'Hyō', role: 'The researcher', line: 'Calm and precise. Measures before it moves.', world: 'Over the snow peaks', color: '#7FC4EA', glow: '#DFF4FF' },
  { el: 'fire', kanji: '炎', name: 'Homura', role: 'The builder', line: 'Builds through the night. 48-hour hackathons.', world: 'Into the sunset sea', color: '#F59A3A', glow: '#FFE0A8' },
  { el: 'thunder', kanji: '雷', name: 'Ikazuchi', role: 'The competitor', line: 'Fast under pressure. ICPC and 500+ problems.', world: 'Through the storm', color: '#F4D23C', glow: '#FFF6B8' },
];
