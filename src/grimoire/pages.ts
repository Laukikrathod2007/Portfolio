// The Grimoire's pages: everything it is allowed to say about Laukik.
// Each page is one fact, written in his voice, with where it comes from.
// Add your own notes here; the search picks them up automatically.

export interface Page {
  id: string;
  title: string;
  text: string;
  /** Extra words people might use to ask about this. */
  tags: string;
  source: string;
  href?: string;
}

export const PAGES: Page[] = [
  {
    id: 'who',
    title: 'Who I am',
    text: 'I’m Laukik Kishor Rathod, an AI engineer and B.Tech IT student at JSPM RSCOE in Pune, class of 2028, with a CGPA of 8.58. I build multilingual RAG, agent workflows and audit tooling.',
    tags: 'about yourself introduce intro name who are you student college university degree cgpa gpa marks',
    source: 'Profile',
    href: '/',
  },
  {
    id: 'origin',
    title: 'How I started',
    text: 'I planned to become a doctor. In my first year I knew no code, starting from “what is a variable?”. I kept going because building things felt like the best kind of puzzle.',
    tags: 'start begin beginning first year doctor medical pre-med background story journey how did you learn coding',
    source: 'Journey',
    href: '/journey',
  },
  {
    id: 'iit',
    title: 'IIT Ropar internship',
    text: 'I was an AI/ML intern at VLED Lab, IIT Ropar, from May to August 2026. I built CertifyPro end to end with FastAPI, SQLAlchemy and pandas. It generated and emailed 500+ certificates and cut manual effort by 95%, with a log and retry for every email.',
    tags: 'internship intern experience work job iit ropar vled certifypro certificates fastapi backend',
    source: 'Experience',
    href: '/work/certifypro',
  },
  {
    id: 'infosys',
    title: 'Infosys Springboard',
    text: 'Since August 2026 I’m an AI intern at Infosys Springboard, building a U-Net model in PyTorch that isolates coronary arteries and detects stenosis.',
    tags: 'infosys springboard intern medical imaging segmentation unet u-net pytorch deep learning computer vision heart',
    source: 'Experience',
    href: '/#experience',
  },
  {
    id: 'skills',
    title: 'What I work with',
    text: 'Python, TypeScript, FastAPI, React, LangGraph, Qdrant, PyTorch, scikit-learn, LightGBM, PostgreSQL, Docker and three.js. Most of my systems combine retrieval, agents and a deterministic layer the LLM can’t override.',
    tags: 'skills stack tech technologies languages tools framework python react typescript ml ai llm rag agents',
    source: 'Projects',
    href: '/work',
  },
  {
    id: 'best',
    title: 'My strongest project',
    text: 'DrillWise, for Smart India Hackathon 2026 (Oil India). It gives drilling engineers the history of the wells around them, ranked on five factors, with every claim linked to the report page it came from. It is live.',
    tags: 'best project proud favourite flagship sih drillwise oil india live demo',
    source: 'Build room',
    href: '/work/drillwise',
  },
  {
    id: 'trust',
    title: 'How I build AI people can trust',
    text: 'I never let the LLM make the final call. In PayKavach a deterministic policy gate seals the verdict. In NavCore the LLM only rewords a route a graph already computed. I also publish each project’s known limits next to its results.',
    tags: 'trust safe safety hallucination reliable responsible ai approach philosophy design principles llm decide',
    source: 'Build room',
    href: '/work/paykavach',
  },
  {
    id: 'measure',
    title: 'Measuring, not guessing',
    text: 'My first InBoxIQ hid 57.6% of my important email. I stopped adding features and rebuilt the filter around one rule, never hide mail on a guess, and got it to 0.0% on the same 50 real emails.',
    tags: 'failure mistake learn lesson measure evaluation metrics testing inboxiq email bug fix improve',
    source: 'InBoxIQ',
    href: '/work/inboxiq',
  },
  {
    id: 'navcore',
    title: 'NavCore research',
    text: 'NavCore is my research on offline multilingual hospital navigation. Visitors ask in Hindi, Marathi or a mix like “dil ke doctor”. It reached 76% destination accuracy against 39% for keyword search, at 16.6 ms on a CPU.',
    tags: 'research navcore multilingual hindi marathi language navigation hospital rag qdrant',
    source: 'Build room',
    href: '/work/navcore',
  },
  {
    id: 'research',
    title: 'What I’m researching',
    text: 'Agent workflow security: how often public n8n AI workflows let untrusted input reach tools that take actions. I’m building a linter that flags those patterns. I’m also studying where voice agents fail on Marathi dialect speech.',
    tags: 'research agentic genai agents security n8n linter voice marathi current working on',
    source: 'Profile',
  },
  {
    id: 'icpc',
    title: 'ICPC',
    text: 'I led Team Midnight Ciphers to the ICPC Asia West 2026 onsite regional, with India prelims rank 175.',
    tags: 'icpc competitive programming contest regional team midnight ciphers rank',
    source: 'Arena',
    href: '/arena',
  },
  {
    id: 'dsa',
    title: 'Problem solving',
    text: 'I’ve solved 500+ problems: 350+ on LeetCode and the rest on Codeforces, CodeChef and AtCoder. On the Arena page you can try a problem against my time.',
    tags: 'dsa leetcode codeforces codechef atcoder problems algorithms data structures practice',
    source: 'Arena',
    href: '/arena',
  },
  {
    id: 'hackathons',
    title: 'Hackathons',
    text: 'My first hackathon was Techneeti on 18–19 August 2025, where we made the top 10. Since then I won Data Axle, DCN and Abhudaya with my team, Model X and a poster presentation on my own, was 2nd runner-up at Tech Manthan, a regionalist at the OpenAI Buildathon, and cleared the SIH 2026 institute round.',
    tags: 'hackathon hackathons wins won competitions awards achievements prizes techneeti data axle dcn abhudaya model x tech manthan openai',
    source: 'Hackathons',
    href: '/hackathons',
  },
  {
    id: 'lead',
    title: 'Leading teams',
    text: 'I lead my hackathon teams: scope it, split it, ship it, pitch it. I was also Campus Lead for Open Source Connect, and a Google Gemini Student Ambassador who ran 5+ workshops for 100+ students.',
    tags: 'leadership lead team manage teamwork communication workshop ambassador gemini google campus lead open source',
    source: 'Experience',
    href: '/#experience',
  },
  {
    id: 'oss',
    title: 'Open source',
    text: 'I was a Hacktoberfest 2025 Super Contributor. My first pull requests went to strangers’ repositories.',
    tags: 'open source github hacktoberfest contributions pull request',
    source: 'Hackathons',
    href: '/hackathons',
  },
  {
    id: 'amazon',
    title: 'Amazon ML Summer School',
    text: 'I was selected for Amazon’s ML Summer School.',
    tags: 'amazon ml summer school machine learning selected',
    source: 'Experience',
  },
  {
    id: 'writing',
    title: 'Writing',
    text: 'I write on LinkedIn about what I build and what broke. 5,500+ people follow along.',
    tags: 'linkedin writing blog posts followers audience social',
    source: 'Profile',
  },
  {
    id: 'japan',
    title: 'Japan',
    text: 'I’m open to roles anywhere, remote or on-site. I’m also learning Japanese because I love the culture, the idea of craft and anime, so Japan is one of the places I’d happily go. My name in katakana is ラウキック.',
    tags: 'japan japanese tokyo relocate move abroad language nihongo work in japan visa',
    source: 'Japan',
    href: '/japan',
  },
  {
    id: 'hire',
    title: 'Working with me',
    text: 'I take a project from the problem to a live deployment, and I publish what doesn’t work yet. Email me at rathodlaukik184@gmail.com.',
    tags: 'hire hiring available availability job role open contact email reach freelance client work together opportunity',
    source: 'Contact',
    href: '/#contact',
  },
  {
    id: 'music',
    title: 'Music',
    text: 'I play guitar and sing. I’ve sung many songs. On the Me page you can strum five chords.',
    tags: 'hobby hobbies interests fun free time outside work weekend guitar music sing singing songs',
    source: 'Me',
    href: '/me',
  },
  {
    id: 'sport',
    title: 'Football and racing',
    text: 'Cristiano Ronaldo fan, Hala Madrid. In F1 I’m with Max Verstappen and Red Bull, and in MotoGP with Marc Márquez.',
    tags: 'football soccer ronaldo cristiano real madrid siuuu f1 formula one verstappen red bull motogp marquez sports',
    source: 'Me',
    href: '/me',
  },
  {
    id: 'anime',
    title: 'Anime',
    text: 'Black Clover and Blue Lock. One is about training until having no magic doesn’t matter, the other about ego and getting better every match.',
    tags: 'anime manga black clover blue lock favourite shows',
    source: 'Me',
    href: '/me',
  },
  {
    id: 'travel',
    title: 'Travel and history',
    text: 'I travel a lot: Goa, Konkan, Lonavala and many more. Tokyo is the next stamp. I also love learning history.',
    tags: 'travel trips places visited goa konkan lonavala history explore',
    source: 'Me',
    href: '/me',
  },
];

/** Questions offered as spells when the book opens. */
export const SPELLS = [
  'Who are you?',
  'What is your best project?',
  'How do you make AI people can trust?',
  'Tell me about your internships',
  'What hackathons have you won?',
  'Why Japan?',
  'What do you do for fun?',
  'How can I hire you?',
];
