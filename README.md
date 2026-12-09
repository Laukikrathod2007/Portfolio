# Personal AI & Systems Engineering Portfolio

A formal, responsive portfolio featuring an interactive autonomous street-walker built with a 2D inverse-kinematics gait engine, a Pleurat-inspired project workspace, competitive programming progression chart, experience stories, interactive off-screen hobbies, and a recruiter FAQ.

## Running Locally

```bash
npm install
npm run dev
```

Build for deployment (Netlify, Vercel, or GitHub Pages):

```bash
npm run build
```

Run the walker gait & street unit tests:

```bash
npx --yes tsx --test src/walker/gait.test.ts src/utils/street.test.ts
```

## Editing Content

All copy, bracketed placeholders (`[Your Name]`, `[University]`, etc.), projects, metrics, Codeforces rating series, experience items, off-screen hobbies, and recruiter FAQ entries live in a single file:

- `src/content.ts`

Search for `[` in `src/content.ts` (and `index.html` for the `<title>` / meta description) to fill in your real details and replace sample project metrics.

## Changing the Character's Colours

In `src/content.ts`, edit the `walkerPalette` object:

- `jacket` / `jacketShadow`: two-tone jacket colour
- `pants` / `pantsShadow`: two-tone trouser colour
- `sneakers` / `sneakerSole`: shoe upper and sole accent
- `hair` / `hairHighlight`: hair crown and animated locks
- `headphones` / `headphonesPad`: neck-worn headphones and earcup accent
