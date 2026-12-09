// Every hackathon and competition, in the order they happened.
// Fill in `built`, `team` and `role` as you remember them; empty fields are hidden.

export type Result = 'winner' | 'podium' | 'regional' | 'top10' | 'qualified' | 'contributor';

export interface Event {
  id: string;
  name: string;
  when: string;
  result: Result;
  label: string;
  /** What we built, one or two sentences. */
  built?: string;
  team?: string;
  role?: string;
  solo?: boolean;
  /** A line about what this one taught me. */
  lesson?: string;
  /** Link to a project page in the build room, if there is one. */
  project?: string;
}

export const EVENTS: Event[] = [
  {
    id: 'techneeti',
    name: 'Techneeti',
    when: '18–19 Aug 2025',
    result: 'top10',
    label: 'Top 10 teams',
    lesson: 'My first hackathon, in the first semester of second year. Finishing in the top 10 told me I could compete.',
  },
  {
    id: 'hacktoberfest',
    name: 'Hacktoberfest 2025',
    when: 'Oct 2025',
    result: 'contributor',
    label: 'Super Contributor',
    solo: true,
    lesson: 'My first pull requests went to strangers’ repositories.',
  },
  { id: 'openai', name: 'OpenAI Buildathon', when: '', result: 'regional', label: 'Regionalist' },
  { id: 'abhudaya', name: 'Abhudaya', when: '', result: 'winner', label: 'Winner' },
  { id: 'techmanthan', name: 'Tech Manthan', when: '', result: 'podium', label: '2nd runner-up' },
  { id: 'modelx', name: 'Model X', when: '', result: 'winner', label: 'Winner', solo: true },
  { id: 'poster', name: 'Poster presentation', when: '', result: 'winner', label: 'Winner', solo: true },
  { id: 'dataaxle', name: 'Data Axle Hackathon', when: '', result: 'winner', label: 'Winner' },
  { id: 'dcn', name: 'DCN Hackathon', when: '', result: 'winner', label: 'Winner' },
  // Already listed on the site before; confirm where they belong in the order.
  { id: 'kurukshetra', name: 'Kurukshetra 2.0', when: '', result: 'winner', label: 'Winner' },
  { id: 'logicloop', name: 'LogicLoop 2026', when: '2026', result: 'winner', label: 'Winner' },
  {
    id: 'sih',
    name: 'Smart India Hackathon 2026',
    when: '2026',
    result: 'qualified',
    label: 'Cleared the institute round',
    built: 'DrillWise: an offset-well memory for Oil India drilling engineers.',
    team: 'Team Midnight Ciphers',
    role: 'Team lead',
    project: 'drillwise',
  },
];

/** Height on the staircase: how close each result is to the top. */
export const RANK: Record<Result, number> = { contributor: 1, top10: 1, qualified: 2, regional: 2, podium: 3, winner: 4 };

export const RESULT_STYLE: Record<Result, { c: string; name: string }> = {
  winner: { c: '#E0A43C', name: 'Won' },
  podium: { c: '#C9CED6', name: 'Podium' },
  regional: { c: '#4C7AE0', name: 'Regional round' },
  qualified: { c: '#2FA36B', name: 'Qualified' },
  top10: { c: '#8E6CC8', name: 'Top 10' },
  contributor: { c: '#8E6CC8', name: 'Open source' },
};
