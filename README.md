# Laukik Rathod · Portfolio

Source of my personal site. I'm an AI engineer from Pune and a B.TECH IT student at JSPM RSCOE. I build multilingual RAG, agent workflows and audit tooling, and I publish what doesn't work yet.

The site tells that story in one scroll, with a page for each project, one for each hackathon, and a 3D book that holds the whole story.

## What's in it

| Route | What it is |
| --- | --- |
| `/` | Landing page: a 3D peak under a red sun, a street of project landmarks, then the chapters of the story |
| `/work` and `/work/:project` | Build room with one case-study page per project: problem, before and after, live demo, architecture, known limits |
| `/journey` | The path from a doctor plan to AI engineering |
| `/hackathons` | Every hackathon and its result |
| `/japan` | The next stop |
| `/grimoire` | A 3D book that tells the story, with search and deep links |
| `/arena` | The competitive side: live judge stats, the ICPC run, and a problem you can solve against the clock |
| `/pitwall` | Live response times of my deployed apps, shown like an F1 timing screen |
| `/me` | The person behind the work: a few small interactive pieces |

Every project page lists its known limits next to its results.

## Stack

React 19 · TypeScript · Vite · Tailwind CSS 4 · three.js · GSAP · Lenis

The 3D scenes (hero peak, project flight, grimoire) use three.js directly. The textures, terrain and book pages are drawn in code, so there are no image assets for them.

## Run it

```bash
npm install --legacy-peer-deps
npm run dev          # http://localhost:3000
```

```bash
npm run check        # types, unit tests and a production build
node scripts/check.mjs --quick   # the same without the build
npm run smoke        # opens every route in a real browser (needs the dev server)
```

The smoke test uses Playwright. Add `--mobile` to run it at 390×844.

## Project layout

```
src/
  components/   header, hero, 3D peak, street strip
  site/         the chapters of the landing page and their scroll effects
  work/         build room, project pages, project data, 3D flight
  grimoire/     the 3D book: story, page painting, engine, search
  walker/       the illustrated street and the walking figure
  hackathons/ journey/ japan/ arena/ pitwall/ me/   one folder per page
  content.ts    profile and landing-page copy
scripts/        check, smoke test, frame capture, model pipeline
profile/        README for my GitHub profile
```

To change the copy, start with `src/content.ts` for the landing page, `src/work/projects.ts` for projects and `src/hackathons/events.ts` for hackathons.

## Notes

- Numbers on the site come from the projects' own evaluations. Anything I haven't measured stays out.
- All art is original. No third-party characters or logos.

## Contact

[rathodlaukik184@gmail.com](mailto:rathodlaukik184@gmail.com) · [GitHub](https://github.com/Laukikrathod2007) · [LinkedIn](https://www.linkedin.com/in/laukik-rathod-182337311/)
