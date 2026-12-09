export type CityTheme = 'pune' | 'tokyo';

export interface ProjectItem {
  id: string;
  code: string;
  name: string;
  category: string;
  shortTags: string;
  year: string;
  landmarkType: 'library' | 'camera' | 'stadium' | 'server';
  landmarkNamePune: string;
  landmarkNameTokyo: string;
  roleLabel: string;
  heroStat: string;
  heroStatSub: string;
  resultHeadline: string;
  resultContext: string;
  summary: string;
  stack: string[];
  metrics: { label: string; value: string }[];
  repoUrl: string;
  liveUrl: string;
  screens: {
    title: string;
    caption: string;
    kind: 'rag' | 'vision' | 'contest' | 'latency';
  }[];
}

export interface ContestPoint {
  date: string;
  contest: string;
  rating: number;
  rank: number;
  delta: number;
}

export interface ExperienceItem {
  id: string;
  period: string;
  role: string;
  organization: string;
  location: string;
  metricValue: string;
  metricLabel: string;
  story: string;
}

export interface SketchItem {
  id: string;
  title: string;
  medium: string;
  year: string;
  subject: 'temple' | 'portrait' | 'rickshaw' | 'torii';
  note: string;
}

export interface JapaneseWord {
  kanji: string;
  kana: string;
  romaji: string;
  meaning: string;
  context: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface StorySegment {
  text: string;
  mark?: 'highlight' | 'circle' | 'underline' | 'strike';
  color?: string;
}

export interface JourneyStop {
  id: string;
  badge: string;
  color: string;
  title: string;
  when: string;
  place: string;
  headline: string;
  story: string;
  stats?: { v: string; l: string }[];
  future?: boolean;
  x: number;
  y: number;
}

export interface ShippedCase {
  id: string;
  code: string;
  name: string;
  org: string;
  tagline: string;
  from: string;
  to: string;
  stat: string;
  statLabel: string;
  problem: string;
  built: string[];
  numbers: { v: string; l: string }[];
  stack: string[];
  limits: string[];
  links: { label: string; url: string }[];
}

const GITHUB = 'https://github.com/Laukikrathod2007';
const LINKEDIN = 'https://www.linkedin.com/in/laukik-rathod-182337311/';

export const PORTFOLIO_CONTENT = {
  profile: {
    initials: 'LR',
    wordmark: 'Laukik Rathod',
    fullName: 'Laukik Kishor Rathod',
    tagline: 'AI Engineer · Builder · Team Lead',
    university: 'JSPM Rajarshi Shahu College of Engineering · B.Tech IT, Class of 2028',
    location: 'Pune, India',
    availability: 'OPEN TO AI / ML INTERNSHIPS · REMOTE OR ON-SITE · ANYWHERE',
    email: 'rathodlaukik184@gmail.com',
    // Kept off the public site on purpose. Add it here if you want it shown.
    phone: '',
    // Put your PDF at public/Laukik-Rathod-Resume.pdf, then change this to '/Laukik-Rathod-Resume.pdf'.
    resumeUrl: '#resume-preview',
    resumeLabel: 'Résumé ↓',
    socials: [
      { label: 'GitHub', handle: 'github.com/Laukikrathod2007', url: GITHUB },
      { label: 'LinkedIn', handle: 'in/laukik-rathod', url: LINKEDIN },
      { label: 'LeetCode', handle: '[leetcode handle]', url: 'https://leetcode.com/' },
      { label: 'Codeforces', handle: '[codeforces handle]', url: 'https://codeforces.com/' },
    ],
  },

  nav: [
    { label: 'Origin', href: '#origin' },
    { label: 'Ledger', href: '#journey' },
    { label: 'Work', href: '#work' },
    { label: '日本', href: '#japan' },
    { label: 'Contact', href: '#contact' },
  ],

  hero: {
    headlineParts: [
      { text: 'I build AI systems ', accent: false },
      { text: 'that ship', accent: true },
      { text: ', and I publish ', accent: false },
      { text: 'where they break.', accent: true },
    ],
    intro:
      'AI engineer from Pune and B.Tech IT student at JSPM RSCOE. I build multilingual RAG, agent workflows and audit tooling, and I led my teams to 8+ national hackathon and coding wins.',
    primaryCta: 'See the work →',
    secondaryCta: 'Say hello',
    impactStrip: [
      { value: '8+', label: 'national hackathon & coding wins, as team lead' },
      { value: '76%', label: 'NavCore accuracy vs a 39% keyword baseline' },
      { value: '500+', label: 'DSA problems solved across 4 judges' },
      { value: '5,500+', label: 'LinkedIn followers reading what I build' },
    ],
  },

  walkerPalette: {
    skin: '#D69A72',
    skinShadow: '#A66D4B',
    hair: '#131318',
    hairHighlight: '#2D2932',
    jacket: '#15161D',
    jacketShadow: '#0C0D12',
    shirt: '#ECEEF3',
    pants: '#14151C',
    pantsShadow: '#0B0C11',
    sneakers: '#14151C',
    sneakerSole: '#F1F3F8',
    headphones: '#191B24',
    headphonesPad: '#8FA2C2',
    backpack: '#171922',
    backpackShadow: '#0E0F15',
    backpackAccent: '#98A6BE',
  },

  // The four buildings on the landing street.
  projects: [
    {
      id: 'navcore',
      code: '01',
      name: 'NavCore',
      category: 'Offline multilingual navigation · 2026',
      shortTags: '01 · RAG · AGENTS',
      year: '2026',
      landmarkType: 'library',
      landmarkNamePune: 'Aga Khan Palace & Shaniwar Wada',
      landmarkNameTokyo: 'Jinbocho Archive',
      roleLabel: 'Solo builder',
      heroStat: '76%',
      heroStatSub: 'destination accuracy vs a 39% keyword baseline',
      resultHeadline: '76% destination accuracy on 200 multilingual queries',
      resultContext: 'English, Hindi, Marathi and code-mixed Hindi-English.',
      summary:
        'A kiosk navigator for hospitals. Visitors speak in their own language and get a route they can walk, all offline on a CPU.',
      stack: ['FastAPI', 'LangGraph', 'Qdrant', 'NetworkX', 'Whisper', 'Ollama', 'Next.js'],
      metrics: [
        { label: 'Destination accuracy', value: '76%' },
        { label: 'Latency on CPU (P50)', value: '16.6 ms' },
        { label: 'Languages', value: '4' },
      ],
      repoUrl: '[NavCore repo URL]',
      liveUrl: '#workspace-inspector',
      screens: [
        { title: 'Route view', caption: 'A walkable path computed by the graph', kind: 'rag' },
        { title: 'Benchmark', caption: '200 queries across 4 languages', kind: 'latency' },
      ],
    },
    {
      id: 'sentinel',
      code: '02',
      name: 'SENTINEL',
      category: 'AI trust & integrity audits · 2026',
      shortTags: '02 · SECURITY · AUDIT',
      year: '2026',
      landmarkType: 'server',
      landmarkNamePune: 'Goodluck & Deccan Gopuram',
      landmarkNameTokyo: 'Otemachi Data Center',
      roleLabel: 'Solo builder',
      heroStat: '87',
      heroStatSub: 'passing tests across 5 audit modules + red team',
      resultHeadline: 'Black-box audits with a tamper-evident ledger',
      resultContext: 'Ed25519 signatures, SHA-256 hash chain and a Merkle root.',
      summary:
        'Audits AI systems from the outside. Every result is signed and chained, so nobody can quietly edit the record.',
      stack: ['FastAPI', 'Ed25519', 'Docker Compose', 'JWT'],
      metrics: [
        { label: 'Audit modules', value: '5 + red team' },
        { label: 'Passing tests', value: '87' },
        { label: 'Source files', value: '28' },
      ],
      repoUrl: '[SENTINEL repo URL]',
      liveUrl: '#workspace-inspector',
      screens: [
        { title: 'Audit ledger', caption: 'Signed, hash-chained results', kind: 'latency' },
        { title: 'Red team', caption: 'Adversarial probes against the model', kind: 'contest' },
      ],
    },
    {
      id: 'paykavach',
      code: '03',
      name: 'PayKavach',
      category: 'Multi-agent fraud interception · Hackathon',
      shortTags: '03 · MULTI-AGENT · TEAM LEAD',
      year: '2026',
      landmarkType: 'stadium',
      landmarkNamePune: 'Dilli Darwaza & Shikhara',
      landmarkNameTokyo: 'Shibuya Tech Loft',
      roleLabel: 'Team lead · 4 people',
      heroStat: '4',
      heroStatSub: 'person team I led to a production-grade workflow',
      resultHeadline: 'A policy-gated multi-agent fraud interceptor',
      resultContext: 'A deterministic gatekeeper decides, the LLM never does.',
      summary:
        'Stops fraudulent payments before they settle. Agents investigate, but a deterministic policy gate makes the final call.',
      stack: ['FastAPI', 'LangGraph', 'React', 'Docker'],
      metrics: [
        { label: 'Team', value: '4' },
        { label: 'Audit chain', value: 'SHA-256 Merkle' },
        { label: 'Auth', value: 'JWT + RBAC' },
      ],
      repoUrl: '[PayKavach repo URL]',
      liveUrl: '#workspace-inspector',
      screens: [
        { title: 'Live monitor', caption: 'Real-time interception dashboard', kind: 'latency' },
        { title: 'Policy gate', caption: 'Deterministic rules over agent output', kind: 'rag' },
      ],
    },
    {
      id: 'inboxiq',
      code: '04',
      name: 'InBoxIQ',
      category: 'Email & PDF automation · 2026',
      shortTags: '04 · LOCAL LLM · AUTOMATION',
      year: '2026',
      landmarkType: 'camera',
      landmarkNamePune: 'Dagdusheth & Heritage Wada',
      landmarkNameTokyo: 'Akihabara Optics',
      roleLabel: 'Solo builder',
      heroStat: '0',
      heroStatSub: 'emails sent without a human approving them',
      resultHeadline: 'An inbox that reads PDFs and drafts replies',
      resultContext: 'A person approves every reply. Nothing is sent automatically.',
      summary:
        'Reads Gmail, extracts fields from PDF attachments with a local LLM, writes them to Sheets and drafts replies for a human to approve.',
      stack: ['Python', 'Gmail API', 'PyMuPDF', 'Ollama', 'LangGraph', 'React'],
      metrics: [
        { label: 'Pipeline stages', value: '6' },
        { label: 'Auto-sent emails', value: '0' },
        { label: 'Duplicate runs', value: 'Idempotent' },
      ],
      repoUrl: `${GITHUB}/InBoxAI--Final`,
      liveUrl: '#workspace-inspector',
      screens: [
        { title: 'Triage board', caption: 'Action items and AI-drafted replies', kind: 'rag' },
        { title: 'Extraction', caption: 'Fields pulled from PDF attachments', kind: 'vision' },
      ],
    },
  ] as ProjectItem[],

  /* ---------- The new story sections ---------- */

  // "How I got here": text with hand-drawn marks (circles, highlights, underlines).
  story: {
    kicker: 'How I got here',
    segments: [
      { text: 'I started out wanting to be a ' },
      { text: 'doctor.', mark: 'strike' },
      { text: ' In my first year of college I ' },
      { text: "didn't know what a variable was.", mark: 'highlight', color: 'rgba(255,106,61,0.55)' },
      { text: ' So I taught myself, one build at a time. Now I build ' },
      { text: 'multilingual RAG,', mark: 'highlight', color: 'rgba(91,140,255,0.5)' },
      { text: ' ' },
      { text: 'agent workflows', mark: 'highlight', color: 'rgba(246,193,75,0.5)' },
      { text: ' and audit tooling, and I ' },
      { text: 'publish their limits', mark: 'underline', color: '#FF6A3D' },
      { text: ' along with the results.' },
    ] as StorySegment[],
    notes: [
      { text: 'B.Tech IT · CGPA 8.58', sub: 'JSPM RSCOE · CLASS OF 2028', color: '#F6E27A', rot: 4 },
      { text: 'AI/ML Intern at IIT Ropar. Shipped CertifyPro.', sub: 'VLED LAB · 2026', color: '#F7B9A6', rot: -3 },
      { text: 'ICPC Asia West onsite qualifier. Team lead.', sub: 'TEAM MIDNIGHT CIPHERS', color: '#BFD9F2', rot: 2 },
    ],
  },

  // Journey map: stops in order. x / y are positions (0..100) on the map.
  journey: {
    kicker: 'The journey',
    title: ['Pre-med by plan,', 'engineer by obsession.'],
    sub: 'From "what is a variable?" to IIT Ropar. Scroll to walk the path.',
    stops: [
      {
        id: 'start', badge: '?', color: '#9AA3AE', title: 'Day zero', when: 'Aug 2024', place: 'Pune',
        headline: "I didn't know what a variable was.",
        story: 'I wanted to be a doctor. I ended up in B.Tech IT at JSPM RSCOE with no coding background, so I started from the very first line.',
        x: 14, y: 78,
      },
      {
        id: 'dsa', badge: '{ }', color: '#4C9A6E', title: 'The grind', when: '2025', place: 'LeetCode · Codeforces',
        headline: 'Every day, one more problem.',
        story: 'Daily DSA turned confusion into habit. It is where I learned to break a problem down before I touch the keyboard.',
        stats: [{ v: '500+', l: 'problems solved' }, { v: '350+', l: 'on LeetCode' }],
        x: 26, y: 52,
      },
      {
        id: 'oss', badge: 'OS', color: '#7A5AC8', title: 'Open source', when: 'Oct 2025', place: 'GitHub',
        headline: 'My first pull requests went to strangers.',
        story: 'Hacktoberfest 2025 made me a Super Contributor, and later I became Campus Lead for Open Source Connect, onboarding other students.',
        stats: [{ v: 'Super', l: 'Hacktoberfest contributor' }],
        x: 38, y: 30,
      },
      {
        id: 'wins', badge: '🏆', color: '#E0A43C', title: 'First wins', when: '2025 – 26', place: 'National hackathons',
        headline: 'Leading teams taught me more than coding did.',
        story: 'Data Axle National AI/ML Hackathon, Kurukshetra 2.0, LogicLoop 2026, Abhudaya. I led each team: scope it, split it, ship it, pitch it.',
        stats: [{ v: '8+', l: 'national wins' }, { v: '1st', l: 'Data Axle AI/ML' }],
        x: 52, y: 22,
      },
      {
        id: 'gemini', badge: 'G', color: '#4C7AE0', title: 'Teaching', when: '2026', place: 'Campus',
        headline: 'Explaining it is how I check I understand it.',
        story: 'As a Google Gemini Student Ambassador I ran 5+ workshops for 100+ students. My LinkedIn posts now reach 5,500+ followers.',
        stats: [{ v: '100+', l: 'students taught' }, { v: '37K', l: 'top post impressions' }],
        x: 64, y: 34,
      },
      {
        id: 'iit', badge: 'IIT', color: '#C8553D', title: 'IIT Ropar', when: 'May – Aug 2026', place: 'VLED Lab · Remote',
        headline: 'My code was used at real events.',
        story: 'I built CertifyPro end to end: FastAPI, SQLAlchemy, pandas, retry logic and a log of every email. It generated 500+ certificates.',
        stats: [{ v: '95%', l: 'less manual effort' }, { v: '500+', l: 'documents' }],
        x: 74, y: 52,
      },
      {
        id: 'icpc', badge: 'ICPC', color: '#2E8A9A', title: 'ICPC', when: '2026', place: 'Asia West',
        headline: 'Qualified for the onsite regional.',
        story: 'Team lead of Team Midnight Ciphers. Rank 175 in the India preliminaries.',
        stats: [{ v: '175', l: 'India prelims rank' }],
        x: 84, y: 70,
      },
      {
        id: 'japan', badge: '日', color: '#E8735A', title: 'Next stop', when: 'Next', place: 'Japan',
        headline: 'Next chapter: wherever the best problem is.',
        story: 'Remote or on-site, any country. I am also learning Japanese because I love the culture, so a team in Japan would be a bonus, not a condition.',
        future: true,
        x: 92, y: 86,
      },
    ] as JourneyStop[],
  },

  // "Things I shipped": the card box. Gradients are the card colours.
  shipped: {
    kicker: 'Selected work',
    title: ['Things I shipped, and', 'the numbers they moved.'],
    sub: 'Real systems with real benchmarks. Pick a card from the box.',
    cases: [
      {
        id: 'navcore', code: '01', name: 'NavCore', org: 'Solo build · 2026', tagline: 'Ask in Marathi. Walk to Cardiology.',
        from: '#F08A5D', to: '#C8553D', stat: '76%', statLabel: 'destination accuracy',
        problem: 'Hospital visitors ask for directions in Hindi, Marathi or a mix like "dil ke doctor". Keyword search fails them.',
        built: [
          'Qdrant maps what the visitor said to a place, using 104 multilingual alias vectors.',
          'A NetworkX graph computes the route. The LLM only rewords it, so it cannot invent corridors.',
          'An 8-node LangGraph workflow: language, intent, retrieval, rephrasing, disambiguation, planning, directions.',
          'Voice goes through Whisper into the same pipeline. QR codes set your location.',
        ],
        numbers: [
          { v: '76%', l: 'destination accuracy (keyword: 39%)' },
          { v: '77.9%', l: 'junction accuracy' },
          { v: '16.6 ms', l: 'P50 latency on CPU' },
          { v: '0% → 74%', l: 'Marathi, keyword vs NavCore' },
        ],
        stack: ['FastAPI', 'LangGraph', 'Qdrant', 'NetworkX', 'multilingual-e5-small', 'Whisper', 'Ollama', 'Next.js'],
        limits: ['Runs on a sample hospital map, not a real facility.', 'Disambiguation picks the top candidate automatically.'],
        links: [
          { label: 'Article', url: '[NavCore article URL]' },
          { label: 'Live API', url: '[NavCore live URL]' },
          { label: 'GitHub', url: '[NavCore repo URL]' },
        ],
      },
      {
        id: 'sentinel', code: '02', name: 'SENTINEL', org: 'Solo build · 2026', tagline: 'Audits you can’t quietly edit.',
        from: '#5C6BC0', to: '#2E3A8C', stat: '87', statLabel: 'passing tests',
        problem: 'AI audits are only useful if nobody can change the results afterwards.',
        built: [
          '5 audit modules and a red-team module, run against the model as a black box.',
          'Every result is Ed25519-signed into a SHA-256 hash chain with a Merkle root.',
          'A Rényi differential privacy accountant written from scratch, without Opacus.',
          'JWT auth, per-role quotas and rate limiting. Deployed on Render and Vercel.',
        ],
        numbers: [
          { v: '87', l: 'passing tests (fast suite)' },
          { v: '28', l: 'source files' },
          { v: '6', l: 'audit modules' },
        ],
        stack: ['FastAPI', 'Ed25519', 'Docker Compose', 'JWT', 'Render', 'Vercel'],
        limits: ['Tested on a synthetic model.', 'Demo roles are not identity-verified.', 'The privacy accounting is not a formal DP guarantee.'],
        links: [{ label: 'GitHub', url: '[SENTINEL repo URL]' }],
      },
      {
        id: 'paykavach', code: '03', name: 'PayKavach', org: 'Hackathon · Team lead of 4', tagline: 'Agents investigate. Rules decide.',
        from: '#E0A43C', to: '#B5651D', stat: '4', statLabel: 'person team I led',
        problem: 'Fraud checks need AI reasoning, but you cannot let an LLM approve money.',
        built: [
          'Led a 4-person team from proof of concept to a production-grade LangGraph workflow.',
          'Designed a deterministic policy gatekeeper so LLM mistakes cannot approve a payment.',
          'Idempotency through transaction-ID deduplication, and a SHA-256 Merkle audit chain.',
          'JWT/RBAC APIs and a React dashboard for real-time monitoring.',
        ],
        numbers: [
          { v: '4', l: 'people led' },
          { v: '1', l: 'policy gate the LLM cannot bypass' },
        ],
        stack: ['FastAPI', 'LangGraph', 'React', 'Docker', 'JWT', 'RBAC'],
        limits: ['[Add the hackathon name and result]'],
        links: [{ label: 'GitHub', url: '[PayKavach repo URL]' }],
      },
      {
        id: 'certifypro', code: '04', name: 'CertifyPro', org: 'VLED Lab, IIT Ropar · 2026', tagline: '500 certificates. Zero copy-paste.',
        from: '#4C9A6E', to: '#2F6B4B', stat: '95%', statLabel: 'less manual effort',
        problem: 'Event teams were making and emailing hundreds of certificates by hand.',
        built: [
          'FastAPI + SQLAlchemy service with a Participant, SendAttempt and SystemLog data model.',
          'Bulk CSV import with pandas, PDFs with ReportLab, delivery over SMTP.',
          'Retry logic and a log of every email attempt, so nothing silently fails.',
          'Deployed on Render and used at real events.',
        ],
        numbers: [
          { v: '500+', l: 'documents generated' },
          { v: '95%', l: 'manual effort cut' },
        ],
        stack: ['Python', 'FastAPI', 'SQLAlchemy', 'ReportLab', 'pandas', 'SMTP', 'Render'],
        limits: [],
        links: [{ label: 'GitHub', url: `${GITHUB}/CertifyPro` }],
      },
      {
        id: 'inboxiq', code: '05', name: 'InBoxIQ', org: 'Solo build · 2026', tagline: 'Your inbox, read for you.',
        from: '#8E6CC8', to: '#5A3E99', stat: '0', statLabel: 'emails sent without a human',
        problem: 'Invoices and forms arrive as PDF attachments, and someone retypes them into a sheet.',
        built: [
          'Polls Gmail, pulls PDF attachments and extracts fields with a local LLM (Ollama, Gemini fallback).',
          'A 6-stage LangGraph pipeline writes results to Google Sheets and prepares reply drafts.',
          'Idempotent: no email is processed twice. A person approves every reply.',
          'A React dashboard and a /process-now endpoint for manual runs.',
        ],
        numbers: [
          { v: '6', l: 'pipeline stages' },
          { v: '0', l: 'auto-sent emails' },
        ],
        stack: ['Python', 'Gmail API', 'PyMuPDF', 'Ollama', 'Gemini', 'LangGraph', 'FastAPI', 'React'],
        limits: [],
        links: [{ label: 'GitHub', url: `${GITHUB}/InBoxAI--Final` }],
      },
    ] as ShippedCase[],
    more: [
      { name: 'WhatsApp AI Agent', note: 'Text and voice notes, with a tool registry for Calendar and Gmail.', stack: 'Twilio · Gemini · Whisper' },
      { name: 'Campus Connect', note: 'Club and event app with per-event capacity.', stack: 'Flutter · Firebase', url: `${GITHUB}/Campus-Connect-` },
      { name: 'FedNeMo', note: 'Federated LoRA fine-tuning of an LLM on medical text, with Aayush Deshpande.', stack: 'Nemotron-Mini-4B · LoRA' },
      { name: 'Smart Resource Allocation', note: 'Gemini turns WhatsApp messages into structured data.', stack: 'FastAPI · PostgreSQL · JWT', url: `${GITHUB}/Google_Solution` },
      { name: 'Coronary segmentation', note: 'U-Net model to isolate coronary arteries and detect stenosis (Infosys Springboard).', stack: 'PyTorch · U-Net' },
    ],
  },

  // NavCore deep dive: "How I work", step by step.
  method: {
    kicker: 'How I work',
    title: ['I start with a baseline,', 'then I go find where it breaks.'],
    sub: 'NavCore, step by step. It is how I approach most problems.',
    steps: [
      { t: 'Find the real user', d: '"Dil ke doctor" has to mean Cardiology OPD.' },
      { t: 'Measure a baseline', d: 'Keyword search: 39%. Marathi: 0%.' },
      { t: 'Split the problem', d: 'Vectors find the place. A graph finds the path.' },
      { t: 'Fence the LLM', d: 'It only rewords a path that was already computed.' },
      { t: 'Benchmark it', d: '200 queries, 4 languages, CPU only.' },
      { t: 'Publish the limits', d: 'Sample map. Auto-disambiguation. Written down.' },
    ],
  },

  // "Every hat I wore" + big numbers (NavCore).
  hats: {
    title: 'Every hat I wore to ship NavCore',
    items: [
      { icon: '🔍', t: 'Researcher', d: 'Studied how visitors really ask' },
      { icon: '🧠', t: 'ML engineer', d: 'Embeddings, retrieval, graph' },
      { icon: '⚙️', t: 'Backend', d: '8-node LangGraph on FastAPI' },
      { icon: '🎙️', t: 'Voice', d: 'Whisper + FFmpeg pipeline' },
      { icon: '🖥️', t: 'Frontend', d: 'Next.js kiosk + admin panel' },
      { icon: '✍️', t: 'Writer', d: 'Published the technical article' },
    ],
    numbers: [
      { v: 76, suffix: '%', l: 'destination accuracy' },
      { v: 200, suffix: '', l: 'benchmark queries' },
      { v: 16.6, suffix: ' ms', l: 'P50 latency on CPU', decimals: 1 },
    ],
  },

  // Competitive programming and wins.
  arena: {
    kicker: 'The arena',
    title: ['I compete', 'to stay sharp.'],
    sub: 'Timed contests and 48-hour hackathons. Same skill: break it down, then ship.',
    stats: [
      { v: 500, suffix: '+', l: 'DSA problems solved' },
      { v: 350, suffix: '+', l: 'on LeetCode' },
      { v: 175, suffix: '', l: 'ICPC India prelims rank' },
      { v: 8, suffix: '+', l: 'national wins as team lead' },
    ],
    trophies: [
      { t: 'Winner', d: 'Data Axle National AI/ML Hackathon', c: '#E0A43C' },
      { t: 'Winner', d: 'DCN Hackathon', c: '#E0A43C' },
      { t: 'Winner', d: 'Abhudaya', c: '#E0A43C' },
      { t: 'Winner · solo', d: 'Model X competition', c: '#E0A43C' },
      { t: 'Winner · solo', d: 'Poster presentation', c: '#E0A43C' },
      { t: '2nd runner-up', d: 'Tech Manthan', c: '#C9CED6' },
      { t: 'Winner', d: 'Kurukshetra 2.0', c: '#E0A43C' },
      { t: 'Winner', d: 'LogicLoop 2026 Hackathon', c: '#E0A43C' },
      { t: 'Regionalist', d: 'OpenAI Buildathon', c: '#4C7AE0' },
      { t: 'Institute round cleared', d: 'Smart India Hackathon 2026', c: '#4C9A6E' },
      { t: 'Qualifier', d: 'ICPC Asia West 2026 · Onsite regional', c: '#4C9A6E' },
      { t: 'Super Contributor', d: 'Hacktoberfest 2025', c: '#8E6CC8' },
    ],
    research: [
      { t: 'Agent workflow security', d: 'How often do public n8n AI workflows let untrusted input reach tools that take actions? I am building a linter that flags those patterns.' },
      { t: 'Marathi voice agents', d: 'Where voice agents fail on dialect speech, especially names, numbers and dates.' },
    ],
  },

  // Off the clock: pinboard.
  about: {
    kicker: 'Off the clock',
    title: 'Builder, but also human.',
    sub: 'Pune-based. When I am not shipping, I am usually playing guitar, singing, or planning the next trip.',
    hello: "Hi, I'm Laukik. Not the work version.",
    cantStop: ['Playing guitar and singing', 'Travelling to new places', 'Learning Japanese, watching anime', 'Writing about what I build'],
    whenNot: ['Probably arguing about a benchmark', 'Asking "but where does it break?"'],
    // Replace each src with a real photo in public/photos/ (e.g. '/photos/guitar.jpg').
    photos: [
      { src: '', caption: 'me, probably mid-build', tint: '#E9B872' },
      { src: '', caption: 'guitar, always nearby', tint: '#C9A0C0' },
      { src: '', caption: 'hackathon, hour 40', tint: '#8FB8A8' },
      { src: '', caption: '[a trip you loved]', tint: '#9AA8D6' },
      { src: '', caption: '[on stage / workshop]', tint: '#D98E73' },
    ],
    ticket: { from: 'PNQ', fromCity: 'Pune', to: 'NRT', toCity: 'Tokyo', passenger: 'Laukik Rathod', seat: '23A' },
  },

  contact: {
    title: ['Let’s build something', 'that actually ships.'],
    sub: 'Open to AI / ML internships and research collaborations, remote or on-site, with good teams anywhere. I reply fast.',
    keys: [
      { k: 'M', label: 'Email me', hint: 'Roles, projects, or just hi.', bg: '#E0533C', href: 'mailto:rathodlaukik184@gmail.com' },
      { k: 'L', label: 'LinkedIn', hint: 'Where I write about what I build.', bg: '#2E6BC8', href: LINKEDIN },
      { k: 'G', label: 'GitHub', hint: 'The code behind the claims.', bg: '#2B2B33', href: GITHUB },
      { k: 'R', label: 'Résumé', hint: 'One page, one click.', bg: '#E8B53C', href: '#resume' },
    ],
  },

  /* ---------- Data still used by older sections and the résumé ---------- */

  algorithms: {
    heading: 'Competitive Programming',
    subheading: 'Daily problem-solving across four judges.',
    handles: [
      { platform: 'LeetCode', handle: '[handle]', rating: '[rating]', solved: '350+' },
      { platform: 'Codeforces', handle: '[handle]', rating: '[rating]', solved: '[n]' },
      { platform: 'CodeChef', handle: '[handle]', rating: '[rating]', solved: '[n]' },
    ],
    highlights: [],
    ratingSeries: [] as ContestPoint[],
  },

  experience: {
    heading: 'Experience',
    subheading: '',
    items: [
      {
        id: 'iit', period: 'May 2026 — Aug 2026', role: 'AI/ML Intern', organization: 'VLED Lab, IIT Ropar', location: 'Remote',
        metricValue: '-95% manual effort', metricLabel: 'across 500+ documents',
        story: 'Built CertifyPro end to end with FastAPI, SQLAlchemy and pandas, deployed on Render. Designed the data model with retry logic and a log of every email attempt.',
      },
      {
        id: 'infosys', period: 'Aug 2026 — Present', role: 'AI Intern', organization: 'Infosys Springboard', location: 'Remote',
        metricValue: 'U-Net', metricLabel: 'medical image segmentation',
        story: 'Developing a U-Net / PyTorch model to isolate coronary arteries and detect stenosis.',
      },
      {
        id: 'gsa', period: '2026', role: 'Google Gemini Student Ambassador', organization: 'Google', location: 'Pune',
        metricValue: '100+ students', metricLabel: 'across 5+ workshops',
        story: 'Ran workshops on Google AI tools. Also Campus Lead, Open Source Connect 2026.',
      },
    ] as ExperienceItem[],
  },

  hackathons: { heading: '', subheading: '', items: [] as { code: string; name: string; role: string; note: string }[] },
  tracks: { heading: '', subheading: '', items: [] as { title: string; body: string }[], toolsHeading: '', tools: [] as string[] },

  offscreen: {
    heading: '',
    subheading: '',
    guitar: { title: '', level: '', note: '', strings: [] as { name: string; freq: number; gauge: number }[] },
    japanese: { title: '', level: '', note: '', words: [] as JapaneseWord[] },
    sketching: { title: '', note: '', sketches: [] as SketchItem[] },
  },

  faq: [] as FaqItem[],
};
