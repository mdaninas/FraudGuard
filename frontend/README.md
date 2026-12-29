# FraudGuard frontend

React interface for FraudGuard. See the [main README](../README.md) for the whole
project.

```bash
npm install
npm run dev      # http://localhost:5173, expects the backend on port 8000
npm run lint
npm test
npm run build    # output in dist/
```

In development, Vite forwards `/api/*` to the backend. For a frontend hosted
separately, set `VITE_API_BASE` to the backend URL before building.

| Folder | Contents |
| --- | --- |
| `src/pages` | One file per page |
| `src/components` | Shared interface parts; the icons are drawn in `Icon.tsx` |
| `src/lib` | API client, types, error messages, and the English and Indonesian text in `i18n.ts` |
| `src/providers` | Theme and language |
| `public/theme.js` | Applies dark mode before the first paint |
