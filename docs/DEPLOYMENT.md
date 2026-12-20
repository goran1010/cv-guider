# Deployment

- **Web app:** static files on Netlify at <https://cv-guider.goranjovic.dev>, deployed on every push to `main`.
- **Server:** none yet. Everything runs in the browser and user data stays there. A server arrives with fetching article links and the shared demo, and will run on a VPS behind the shared Caddy from [vps-proxy](https://github.com/goran1010/vps-proxy).

## Netlify site

| Setting           | Value                                                                                                                                                             |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repository        | `goran1010/cv-guider`, branch `main`                                                                                                                              |
| Base directory    | Unset (the repo root): npm installs the workspaces there, and the web app builds against `packages/core`'s source                                                 |
| Package directory | `apps/web` (only settable in the UI). Netlify reads `apps/web/netlify.toml` from it                                                                               |
| Build and publish | From `netlify.toml`: `npm run build -w @cv-guider/web`, publishing `apps/web/dist`                                                                                |
| Node version      | The root `.nvmrc`                                                                                                                                                 |
| `VITE_API_URL`    | Not set until the server runs. Then `https://api.cv-guider.goranjovic.dev`; without it the app asks people to paste an article's text instead of reading its link |
| Site name         | `cv-guider`, so `cv-guider.netlify.app` matches its redirect in `netlify.toml`; change the redirect if it differs                                                 |

Netlify builds on its own, apart from CI: a commit that fails lint or tests still deploys if the build passes. The `ignore` command in `netlify.toml` skips the build when nothing the site is made of has changed, such as after a commit to the docs or the server. Deploy previews build the same way at their own `netlify.app` addresses, which aren't redirected.

## Domains

- `cv-guider.goranjovic.dev` is the primary domain.
- `cvguider.goranjovic.dev` is a domain alias; `netlify.toml` redirects it (301) to the primary, as it does `cv-guider.netlify.app`.
- DNS: a `CNAME` record for each name, pointing at the site's `netlify.app` address (the domain settings show the exact target). If `goranjovic.dev` uses Netlify DNS, Netlify adds them itself.
- HTTPS: Netlify provisions the certificates once DNS resolves.

## Security headers

`netlify.toml` sends a strict Content-Security-Policy (no `unsafe-inline`, nothing loaded from other origins) and the other security headers on every path. The app keeps users' data and their API keys in browser storage, which is only as safe as the page, so anything that loads from another origin gets added to the policy for exactly that origin and directive.

Beyond `'self'`, the policy allows six things. The first three are for the PDF renderer, which loads only when a PDF is made:

- `script-src 'wasm-unsafe-eval'`: the layout engine (Yoga) is WebAssembly. This allows compiling WebAssembly and nothing else: `eval` and `new Function` stay blocked.
- `connect-src data:`: the WebAssembly module is inlined in the script as a `data:` URL, which its loader fetches. Without this the loader decodes the module itself and works, but the console shows a blocked request. A `data:` URL reaches no server, so it can't carry anything out of the page.
- `frame-src blob:`: the preview shows the PDF, made in the page as a `blob:` URL, in a frame.
- `img-src data:`: the profile photo is stored as a `data:` URL and shown as one. An image can't run script.
- `connect-src https://api.groq.com https://generativelanguage.googleapis.com`: the AI providers, which the browser calls straight with the user's own key. A new provider in `packages/core/src/ai/providers.ts` needs its origin here.
- `connect-src https://api.cv-guider.goranjovic.dev`: our own server, which gets the links people add and nothing else. A site of your own with a server of its own needs that server's origin here, and in `VITE_API_URL`.

`npm run preview` serves the build with the same headers, read from `netlify.toml`, so a policy change can be tried before it deploys:

```bash
npm run build && npm run preview
```

Open <http://localhost:4173> and watch the browser console: a blocked request shows as a Content-Security-Policy error. On the live site:

```bash
curl -sI https://cv-guider.goranjovic.dev | grep -i content-security-policy
```
