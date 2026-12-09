// Every project in the build room. Written from each repo's README.
//
// TO ADD A DEMO VIDEO: set `video` on the project. Either
//   video: { youtube: 'VIDEO_ID' }            (unlisted is fine), or
//   video: { src: '/work/<slug>/demo.mp4' }   (put the file in public/work/<slug>/)
// TO ADD AN ARTICLE: set `article` to a URL, or paste the text into `writeup`.

export type Status = 'live' | 'sleeps' | 'local' | 'building';

export interface Arch {
  id: string;
  label: string;
  sub: string;
  x: number; // 0..100
  y: number; // 0..100
}

export interface Project {
  slug: string;
  code: string;
  name: string;
  oneLine: string;
  tagline: string;
  kind: string;
  year: string;
  role: string;
  team: string;
  accent: string;
  status: Status;
  host: string;
  /** Problems a client might bring. Used by "Bring me a problem". */
  problems: string[];
  /** The sentence a real user would say. */
  voice: string;
  problem: string;
  /** Headline comparison. */
  before: { v: string; l: string };
  after: { v: string; l: string };
  numbers: { v: string; l: string }[];
  arch: { nodes: Arch[]; edges: [string, string][] };
  decisions: { t: string; d: string }[];
  limits: string[];
  stack: string[];
  links: { label: string; url: string }[];
  /** URL embedded in the "Try it" panel. Leave empty if the host blocks framing. */
  embed?: string;
  /** Health URL pinged from the visitor's browser. */
  health?: string;
  video?: { youtube?: string; src?: string; poster?: string };
  article?: string;
  writeup?: string[];
  shots: { src: string; caption: string }[];
}

const GH = 'https://github.com/Laukikrathod2007';

export const PROJECTS: Project[] = [
  {
    slug: 'drillwise',
    code: '01',
    name: 'DrillWise',
    oneLine: 'Offset-well memory for Oil India drilling engineers',
    tagline: 'The offset-well memory that drills alongside you.',
    kind: 'Smart India Hackathon 2026 · PS 26121 · Oil India',
    year: '2026',
    role: 'Team lead',
    team: 'Team Midnight Ciphers',
    accent: '#D9822B',
    status: 'live',
    host: 'Vercel + Render + Supabase',
    problems: ['search', 'documents', 'industry', 'prediction', '3d', 'trust', 'realtime'],
    voice: '2,850 m down, eleven offset wells around her, and the warning she needs is on page two of one report out of thirty-nine.',
    problem:
      'Oil India’s eRTMAC shows everything about the well being drilled now, but nothing about the wells drilled around it. That history lives in scanned PDFs, daily reports and people’s memory. Finding the one relevant page takes hours while the bit keeps going down.',
    before: { v: 'Hours', l: 'to find the right page, by hand' },
    after: { v: 'Ahead', l: 'of the bit, with the evidence page cited' },
    numbers: [
      { v: '15', l: 'cockpit pages' },
      { v: '5', l: 'factor offset ranking (DORS)' },
      { v: '74 s', l: 'real-time 3D story' },
      { v: '14', l: 'real Equinor Volve documents ingested' },
    ],
    arch: {
      nodes: [
        { id: 'r', label: 'Reports', sub: 'DDRs · WCRs · scans', x: 8, y: 50 },
        { id: 'i', label: 'Ingest', sub: 'OCR · extraction · physics checks', x: 28, y: 22 },
        { id: 'c', label: 'Connect', sub: 'events ↔ wells ↔ formations', x: 46, y: 50 },
        { id: 'k', label: 'Rank', sub: 'DORS, 5 factors', x: 64, y: 22 },
        { id: 'p', label: 'Project', sub: 'history onto the path ahead', x: 78, y: 62 },
        { id: 'a', label: 'Advise', sub: 'alert · action · confidence', x: 93, y: 30 },
      ],
      edges: [['r', 'i'], ['i', 'c'], ['c', 'k'], ['k', 'p'], ['p', 'a']],
    },
    decisions: [
      { t: 'Nearby isn’t relevant', d: 'The closest well ranks ninth: it stops short of the active depth. Wells are ranked on five factors, not distance.' },
      { t: 'Align by formation, not depth', d: 'Wells are compared by position inside a formation, so the Kopili lines up across the basin.' },
      { t: 'Every claim cites a page', d: 'Extracted values are physics-checked and linked back to the source report and page.' },
    ],
    limits: [
      'The demo field’s drilling events and daily reports are a labelled synthetic test set.',
      'Live rig telemetry is a physics simulation, not a real eRTMAC feed.',
      'Story terrain is drawn at 3× height so the relief reads.',
    ],
    stack: ['React 18', 'TypeScript', 'three.js', 'Cesium', 'Leaflet', 'FastAPI', 'scikit-learn', 'XGBoost', 'PostGIS', 'pgvector', 'Gemini'],
    links: [
      { label: 'Watch the story', url: 'https://drillwise-three.vercel.app' },
      { label: 'Open the app', url: 'https://drillwise-three.vercel.app/app' },
      { label: 'Docs', url: 'https://drillwise-three.vercel.app/docs' },
      { label: 'GitHub', url: `${GH}/SIH_121` },
    ],
    embed: 'https://drillwise-three.vercel.app',
    health: 'https://drillwise-three.vercel.app',
    shots: [
      { src: '/work/drillwise/story-earth.jpg', caption: 'The story opens on the Earth and falls into Upper Assam' },
      { src: '/work/drillwise/story-reports.jpg', caption: 'Thirty-nine reports become structured events' },
      { src: '/work/drillwise/story-ranking.jpg', caption: 'Nearby, then relevant: the closest well ranks ninth' },
      { src: '/work/drillwise/story-correlate.jpg', caption: 'One formation, the Kopili, runs under all of them' },
      { src: '/work/drillwise/command-center.png', caption: 'Command Center: ahead-of-bit risk and its evidence' },
      { src: '/work/drillwise/globe.png', caption: 'The Upper Assam field on a 3D globe' },
    ],
  },
  {
    slug: 'paykavach',
    code: '02',
    name: 'PayKavach',
    oneLine: 'Stops UPI scams before a single rupee moves',
    tagline: 'Intercept. Before it reaches.',
    kind: 'Multi-agent fraud interception',
    year: '2026',
    role: 'Design, architecture and build',
    team: 'Team lead of 4',
    accent: '#7D4DFF',
    status: 'sleeps',
    host: 'Railway (Docker)',
    problems: ['fraud', 'trust', 'agents', 'realtime', 'fintech', 'languages'],
    voice: '“If you don’t act in the next 10 minutes, your account will be frozen.”',
    problem:
      'A retired schoolteacher is told by a fake bank officer to move her savings. The payment looks normal by every number, so every rule engine lets it through. She is being scammed, and nobody is there to tell her.',
    before: { v: 'Let through', l: 'by rule engines: the numbers look normal' },
    after: { v: '≤ 15 ms', l: 'decision before the PIN screen, so zero money moves' },
    numbers: [
      { v: '114', l: 'signals per transaction' },
      { v: '99.5%', l: 'clean payments, zero friction' },
      { v: '3', l: 'specialist agents in parallel' },
      { v: '0', l: 'times an LLM decides the verdict' },
    ],
    arch: {
      nodes: [
        { id: 'a', label: 'UPI app', sub: 'payment intent', x: 8, y: 50 },
        { id: 'h', label: 'Hot path', sub: 'LightGBM · 114 features', x: 28, y: 50 },
        { id: 'w', label: 'Agents', sub: 'intent · stats · mule graph', x: 50, y: 22 },
        { id: 'g', label: 'Policy gate', sub: 'deterministic, no LLM', x: 68, y: 50 },
        { id: 'i', label: 'Intervene', sub: 'dwell gate · voice · video', x: 86, y: 22 },
        { id: 'l', label: 'Audit', sub: 'SHA-256 hash chain', x: 86, y: 78 },
      ],
      edges: [['a', 'h'], ['h', 'w'], ['w', 'g'], ['h', 'g'], ['g', 'i'], ['g', 'l']],
    },
    decisions: [
      { t: 'The LLM never decides', d: 'Agents investigate and vote. A deterministic policy gate seals the verdict, so a hallucination can’t move money.' },
      { t: 'Decide before the PIN', d: 'Intercepting at payment confirmation means a freeze guarantees zero loss, with no clawback needed.' },
      { t: 'Missing data isn’t a green light', d: 'If banking history can’t be fetched in time, the floor is STEP-UP, never ALLOW.' },
    ],
    limits: [
      'The LightGBM hot path is fully specified, but needs real training data.',
      'Live banking feeds and the 1930 registry are placeholders that need formal agreements.',
      'Without API keys, voice and video run in a realistic demo mode.',
    ],
    stack: ['React', 'Vite', 'three.js', 'GSAP', 'FastAPI', 'LangGraph', 'LightGBM', 'Redis', 'PostgreSQL', 'Vapi AI', 'TruGen AI', 'Docker'],
    links: [{ label: 'GitHub', url: `${GH}/build2026` }],
    shots: [{ src: '/work/paykavach/logo.png', caption: 'PayKavach: intercept, before it reaches' }],
  },
  {
    slug: 'inboxiq',
    code: '03',
    name: 'InBoxIQ',
    oneLine: 'The Gmail assistant that asks before it acts',
    tagline: 'Local-first. Measured. Reversible by default.',
    kind: 'Local AI inbox agent',
    year: '2026',
    role: 'Solo build',
    team: 'Solo',
    accent: '#2F9E6B',
    status: 'sleeps',
    host: 'Hugging Face Spaces',
    problems: ['automation', 'email', 'privacy', 'agents', 'trust'],
    voice: 'It looked great in a demo. Then I measured it on 50 of my own emails.',
    problem:
      'My first version hid 57.6% of my important email. So I stopped adding features and rebuilt the filter around one rule: never hide mail on a guess.',
    before: { v: '57.6%', l: 'important mail wrongly hidden' },
    after: { v: '0.0%', l: 'after the rebuild, on the same 50 real emails' },
    numbers: [
      { v: '0.0%', l: 'needs-action mail hidden (was 66.7%)' },
      { v: '100%', l: 'precision on what it hides' },
      { v: '63', l: 'tests in CI' },
      { v: 'Local', l: 'model runs on your laptop' },
    ],
    arch: {
      nodes: [
        { id: 'g', label: 'Gmail', sub: 'new mail', x: 8, y: 50 },
        { id: 'r', label: 'Rules', sub: 'fast, deterministic', x: 28, y: 50 },
        { id: 'l', label: 'Local LLM', sub: 'summary + importance', x: 48, y: 22 },
        { id: 's', label: 'Safety check', sub: 'unsure → ask you', x: 66, y: 50 },
        { id: 'q', label: 'Needs you', sub: 'review queue', x: 86, y: 22 },
        { id: 'u', label: 'Act + undo', sub: 'audit log', x: 86, y: 78 },
      ],
      edges: [['g', 'r'], ['r', 'l'], ['r', 's'], ['l', 's'], ['s', 'q'], ['s', 'u']],
    },
    decisions: [
      { t: 'A guess never archives', d: 'A low model score alone used to hide mail. That one choice caused most of the 57.6%.' },
      { t: 'Rules before the model', d: 'Cheap rules catch obvious ads in milliseconds and can be tested exactly. The model only sees the rest.' },
      { t: 'Dry run by default', d: 'It logs what it would do. You turn real actions on, and every action has Undo.' },
    ],
    limits: [
      'Tested on one person’s mail: 50 emails, so one wrong hide moves the number by about 3 points.',
      'Prompt-injection behaviour is not tested yet.',
      'Login is a local token for one user on one PC.',
    ],
    stack: ['FastAPI', 'LangGraph', 'Ollama', 'React 19', 'Tailwind v4', 'SQLite', 'Gmail API', 'PyMuPDF', 'Pyodide', 'GitHub Actions'],
    links: [
      { label: 'Try in your browser', url: 'https://huggingface.co/spaces/Laukik007/inboxiq#/try' },
      { label: 'GitHub', url: `${GH}/InBoxAI--Final` },
    ],
    health: 'https://huggingface.co/spaces/Laukik007/inboxiq',
    shots: [],
  },
  {
    slug: 'navcore',
    code: '04',
    name: 'NavCore',
    oneLine: 'Offline multilingual hospital navigation (research)',
    tagline: 'Ask in Marathi. Walk to Cardiology.',
    kind: 'Research project',
    year: '2026',
    role: 'Researcher and builder',
    team: 'Solo',
    accent: '#E82C20',
    status: 'building',
    host: 'Research prototype',
    problems: ['languages', 'search', 'healthcare', 'offline', 'voice'],
    voice: '“dil ke doctor kahan hai?”',
    problem:
      'Hospital visitors don’t say “Cardiology OPD”. They say “dil ke doctor”, in Hindi, Marathi or a mix. Keyword search fails them, and an LLM on its own can invent corridors that don’t exist.',
    before: { v: '39%', l: 'keyword search · 0% in Marathi' },
    after: { v: '76%', l: 'NavCore destination accuracy, 200 queries' },
    numbers: [
      { v: '16.6 ms', l: 'P50 latency on CPU' },
      { v: '77.9%', l: 'junction accuracy' },
      { v: '4', l: 'languages incl. code-mixed' },
      { v: '0', l: 'invented corridors (LLM only rewords)' },
    ],
    arch: {
      nodes: [
        { id: 'v', label: 'Visitor', sub: 'text or voice', x: 8, y: 50 },
        { id: 'w', label: 'Whisper', sub: 'speech → text', x: 26, y: 22 },
        { id: 'q', label: 'Qdrant', sub: '104 alias vectors (e5)', x: 44, y: 50 },
        { id: 'g', label: 'NetworkX', sub: 'shortest walkable path', x: 64, y: 22 },
        { id: 'l', label: 'LLM', sub: 'rewords only', x: 80, y: 62 },
        { id: 'd', label: 'Directions', sub: 'template fallback', x: 93, y: 30 },
      ],
      edges: [['v', 'w'], ['v', 'q'], ['w', 'q'], ['q', 'g'], ['g', 'l'], ['l', 'd']],
    },
    decisions: [
      { t: 'Two memories, not one', d: 'Vectors map what the visitor said to a place. A graph computes the route. Neither job is given to the LLM.' },
      { t: 'The LLM can’t invent corridors', d: 'It only rewords a path that was already computed, with a template fallback if it is unavailable.' },
      { t: 'Measured per language', d: 'English 88%, Hindi 66%, Marathi 74%, code-mixed 76%. Keyword search got 0% on Marathi.' },
    ],
    limits: ['Runs on a sample hospital map, not a real facility.', 'Disambiguation currently picks the top candidate automatically.'],
    stack: ['FastAPI', 'LangGraph', 'Qdrant', 'NetworkX', 'multilingual-e5-small', 'Whisper', 'Ollama', 'Next.js'],
    links: [{ label: 'GitHub', url: `${GH}/NavCore` }],
    shots: [],
  },
  {
    slug: 'smartresource',
    code: '05',
    name: 'SmartResource',
    oneLine: 'AI triage and volunteer dispatch for disaster response',
    tagline: 'Every request seen. The most urgent first.',
    kind: 'AI coordination platform',
    year: '2026',
    role: 'Design and build',
    team: 'Solo',
    accent: '#3D7BE0',
    status: 'building',
    host: 'Docker',
    problems: ['ngo', 'dispatch', 'languages', 'realtime', 'maps', 'voice'],
    voice: '“Water entering houses near the river. 40 people. Please send help.”',
    problem:
      'In a flood, requests for help arrive as scattered messages in several languages. Coordinators read them one at a time, judge urgency by hand and phone volunteers one by one. The most critical cases can be missed.',
    before: { v: 'One by one', l: 'messages read and volunteers phoned by hand' },
    after: { v: 'Ranked', l: 'every request scored, mapped and dispatched' },
    numbers: [
      { v: '3', l: 'intake channels: web, WhatsApp, voice' },
      { v: '6', l: 'step pipeline, collect to review' },
      { v: 'Auto', l: 'hand-over when a volunteer doesn’t answer' },
      { v: 'Pilot', l: 'being prepared with a partner NGO' },
    ],
    arch: {
      nodes: [
        { id: 'c', label: 'Collect', sub: 'web · WhatsApp · voice', x: 8, y: 50 },
        { id: 'u', label: 'Understand', sub: 'Gemini, multilingual', x: 26, y: 22 },
        { id: 'p', label: 'Prioritise', sub: 'urgency score', x: 44, y: 50 },
        { id: 'm', label: 'Match', sub: 'skills · distance · reliability', x: 62, y: 22 },
        { id: 'd', label: 'Dispatch', sub: 'WhatsApp, auto hand-over', x: 80, y: 50 },
        { id: 'r', label: 'Review', sub: 'live map · analytics', x: 94, y: 22 },
      ],
      edges: [['c', 'u'], ['u', 'p'], ['p', 'm'], ['m', 'd'], ['d', 'r']],
    },
    decisions: [
      { t: 'Coordinators stay in control', d: 'The system suggests and ranks. People make every decision.' },
      { t: 'Keeps running without AI', d: 'If the AI is unavailable, triage falls back so requests still flow.' },
      { t: 'Meet people where they are', d: 'Volunteers accept, decline and confirm with a photo, all on WhatsApp.' },
    ],
    limits: ['A coordination tool, not an emergency service.', 'Under active development, pilot not yet run.'],
    stack: ['React', 'Vite', 'Tailwind', 'Leaflet', 'Node.js', 'Express', 'WebSocket', 'Firebase', 'Gemini', 'Twilio WhatsApp', 'Docker'],
    links: [{ label: 'GitHub', url: `${GH}/Smart_Resource_Allocation` }],
    shots: [
      { src: '/work/smartresource/landing.png', caption: 'Landing' },
      { src: '/work/smartresource/map-view.png', caption: 'Live map of incidents and volunteers' },
      { src: '/work/smartresource/field-intelligence.png', caption: 'Field Intelligence' },
      { src: '/work/smartresource/voice-copilot.png', caption: 'Voice Copilot' },
    ],
  },
  {
    slug: 'anumaan',
    code: '06',
    name: 'ANUMAAN',
    oneLine: 'Digital twin and health monitoring for UAV engines',
    tagline: 'Know the engine is failing before it does.',
    kind: 'Smart India Hackathon 2026 · PS 26054 · DRDO',
    year: '2026',
    role: 'Team member',
    team: 'With Aayush Deshpande (Team Maverick)',
    accent: '#2E8A9A',
    status: 'local',
    host: 'Docker · local',
    problems: ['prediction', 'iot', 'industry', '3d', 'realtime'],
    voice: 'Cylinder 2 is running hot, at 4,000 m, mid-mission.',
    problem:
      'MALE UAVs fly long missions on aero piston engines. A fault noticed late can end the mission or the aircraft. The ground station needs to see faults coming, explain them and say what to do.',
    before: { v: 'Thresholds', l: 'alarms only after a limit is crossed' },
    after: { v: 'Predicted', l: 'faults, remaining life and mission reliability' },
    numbers: [
      { v: '8', l: 'DRDO fault modes, each with an ATA directive' },
      { v: '20 Hz', l: 'live telemetry over WebSocket' },
      { v: '0', l: 'LLMs in the diagnosis itself' },
      { v: '5', l: 'engines selectable' },
    ],
    arch: {
      nodes: [
        { id: 's', label: 'Sensors', sub: 'CAN bus, SAE J1939', x: 8, y: 50 },
        { id: 't', label: 'Physics twin', sub: 'thermodynamic model', x: 28, y: 22 },
        { id: 'm', label: 'ML', sub: 'faults · anomaly · RUL', x: 48, y: 50 },
        { id: 'a', label: 'Diagnostic agent', sub: 'deterministic ATA', x: 68, y: 22 },
        { id: 'g', label: 'Ground station', sub: 'React + 3D twin', x: 88, y: 50 },
      ],
      edges: [['s', 't'], ['s', 'm'], ['t', 'm'], ['m', 'a'], ['a', 'g']],
    },
    decisions: [
      { t: 'Physics and ML together', d: 'A thermodynamic twin gives the expected value. ML watches the difference.' },
      { t: 'No LLM in the diagnosis', d: 'Each fault maps to a deterministic ATA-chapter directive with a checklist.' },
      { t: 'Honest about what’s real', d: 'Generated manuals were archived, and every doc carries an evidence label.' },
    ],
    limits: ['Classifier accuracy hasn’t been re-validated against the independent plant model yet.', 'Faults 5–8 still run through the original generator.'],
    stack: ['Python', 'FastAPI', 'WebSocket', 'scikit-learn', 'React', 'TypeScript', 'three.js', 'Blender', 'Docker'],
    links: [{ label: 'GitHub', url: 'https://github.com/Aayush-Deshpande/Maverick' }],
    shots: [],
  },
  {
    slug: 'certifypro',
    code: '07',
    name: 'CertifyPro',
    oneLine: '500 certificates, generated and emailed, zero copy-paste',
    tagline: 'Design once. Send hundreds.',
    kind: 'VLED Lab, IIT Ropar internship',
    year: '2026',
    role: 'AI/ML intern, end to end',
    team: 'Solo',
    accent: '#4C9A6E',
    status: 'local',
    host: 'Render (internship deployment)',
    problems: ['automation', 'documents', 'events', 'email'],
    voice: '“We have 500 participants. Can the certificates go out tonight?”',
    problem: 'Event teams were making and emailing hundreds of certificates by hand. Names were misplaced, emails failed silently, and it took days.',
    before: { v: 'Days', l: 'of manual work per event' },
    after: { v: '−95%', l: 'manual effort, 500+ documents' },
    numbers: [
      { v: '500+', l: 'certificates generated' },
      { v: '95%', l: 'less manual effort' },
      { v: '0–1', l: 'ratio coordinates, any template size' },
      { v: 'Every', l: 'email attempt logged, with retry' },
    ],
    arch: {
      nodes: [
        { id: 'c', label: 'CSV', sub: 'name · email', x: 8, y: 50 },
        { id: 'e', label: 'Layout editor', sub: 'drag, ratio coords', x: 28, y: 22 },
        { id: 'g', label: 'Generator', sub: 'ReportLab PDFs', x: 50, y: 50 },
        { id: 's', label: 'SMTP', sub: 'retry · rate limits', x: 72, y: 22 },
        { id: 'l', label: 'Log', sub: 'every attempt', x: 90, y: 50 },
      ],
      edges: [['c', 'g'], ['e', 'g'], ['g', 's'], ['s', 'l']],
    },
    decisions: [
      { t: 'Ratios, not pixels', d: 'Positions are stored as 0–1 ratios, so the preview and the final PDF always match.' },
      { t: 'Nothing fails silently', d: 'A SendAttempt record for every email, with retries.' },
    ],
    limits: [],
    stack: ['Python', 'FastAPI', 'SQLAlchemy', 'ReportLab', 'pandas', 'SMTP', 'Vanilla JS'],
    links: [{ label: 'GitHub', url: `${GH}/CertifyPro` }],
    shots: [],
  },
  {
    slug: 'byherside',
    code: '08',
    name: 'ByHerSide',
    oneLine: 'Details coming soon',
    tagline: 'Write-up in progress.',
    kind: 'Project',
    year: '2026',
    role: '—',
    team: '—',
    accent: '#C9568A',
    status: 'building',
    host: '—',
    problems: ['safety', 'healthcare'],
    voice: '',
    problem: 'Write-up coming soon.',
    before: { v: '—', l: '' },
    after: { v: '—', l: '' },
    numbers: [],
    arch: { nodes: [], edges: [] },
    decisions: [],
    limits: [],
    stack: [],
    links: [{ label: 'GitHub', url: `${GH}/ByHerSide` }],
    shots: [],
  },
  {
    slug: 'campusconnect',
    code: '09',
    name: 'Campus Connect',
    oneLine: 'Clubs and events app for students (in progress)',
    tagline: 'Every campus event, in one place.',
    kind: 'Mobile app',
    year: '2026',
    role: 'Solo build',
    team: 'Solo',
    accent: '#5A6BD6',
    status: 'building',
    host: 'Flutter + Firebase',
    problems: ['mobile', 'events', 'students'],
    voice: '“Which club events are on this week, and is there still space?”',
    problem: 'Club events are announced across scattered groups. Students miss them and coordinators can’t track capacity.',
    before: { v: 'Scattered', l: 'announcements across groups' },
    after: { v: 'One app', l: 'browse, register, track capacity' },
    numbers: [{ v: 'Per event', l: 'capacity tracking' }, { v: '2', l: 'roles: student and coordinator' }],
    arch: {
      nodes: [
        { id: 's', label: 'Student', sub: 'browse · register', x: 14, y: 50 },
        { id: 'f', label: 'Firebase', sub: 'auth · Firestore', x: 50, y: 50 },
        { id: 'c', label: 'Coordinator', sub: 'create · manage', x: 86, y: 50 },
      ],
      edges: [['s', 'f'], ['c', 'f']],
    },
    decisions: [],
    limits: ['Still being completed.'],
    stack: ['Flutter', 'Dart', 'Firebase'],
    links: [{ label: 'GitHub', url: `${GH}/Campus-Connect-` }],
    shots: [],
  },
];

/** Problems a visitor can bring, mapped to project tags. */
export const NEEDS: { id: string; label: string; tags: string[]; words: string[] }[] = [
  { id: 'lang', label: 'My users speak different languages', tags: ['languages'], words: ['language', 'hindi', 'marathi', 'multilingual', 'translate', 'voice', 'speech', 'bhasha'] },
  { id: 'fraud', label: 'Stop fraud before it happens', tags: ['fraud', 'fintech', 'trust'], words: ['fraud', 'scam', 'payment', 'upi', 'bank', 'risk', 'fintech', 'money'] },
  { id: 'trust', label: 'I need AI I can actually trust', tags: ['trust', 'agents'], words: ['trust', 'hallucinat', 'safe', 'reliable', 'audit', 'agent', 'llm', 'control'] },
  { id: 'docs', label: 'Find answers buried in documents', tags: ['documents', 'search'], words: ['document', 'pdf', 'report', 'search', 'rag', 'knowledge', 'archive', 'ocr'] },
  { id: 'auto', label: 'Automate repetitive work', tags: ['automation', 'email'], words: ['automat', 'email', 'inbox', 'manual', 'certificate', 'bulk', 'workflow', 'repetitive'] },
  { id: 'predict', label: 'Predict problems before they happen', tags: ['prediction', 'iot'], words: ['predict', 'forecast', 'failure', 'sensor', 'iot', 'maintenance', 'anomaly', 'machine'] },
  { id: 'ops', label: 'Coordinate people in real time', tags: ['dispatch', 'realtime', 'ngo'], words: ['coordinat', 'volunteer', 'dispatch', 'ngo', 'disaster', 'realtime', 'real-time', 'team', 'map'] },
];

export const STATUS_LABEL: Record<Status, string> = {
  live: 'LIVE',
  sleeps: 'WAKES ON VISIT',
  local: 'RUNS LOCALLY',
  building: 'IN PROGRESS',
};
