# Software Engineer Interview Prep Portal

A Vite + Lit portal shell for navigating four knowledge sites from one GitHub Pages entry point.

## Included sites

- Lit Framework 完全指南
- 資深前端工程師技術指南
- 系統設計實戰手冊
- Book of DSA

## Local development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

The production build uses `GITHUB_REPOSITORY` to derive the Pages base path. If that variable is not set, it falls back to `/SoftwareEngineerInterviewPrep/`.

## Deployment

The repo includes `.github/workflows/deploy.yml` for GitHub Pages deployment through GitHub Actions.
