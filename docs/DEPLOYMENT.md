# Deployment

- **Web app:** static files on Netlify at <https://cv-guider.goranjovic.dev>, deployed on every push to `main`.
- **Server:** reads the articles behind the links people add, at `https://api.cv-guider.goranjovic.dev`. A Docker container on a VPS, behind the shared Caddy from [vps-proxy](https://github.com/goran1010/vps-proxy), deployed by CI when it changed. It has no database and keeps nothing about anybody; user data stays in the browser.

## Netlify site

| Setting           | Value                                                                                                                                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repository        | `goran1010/cv-guider`, branch `main`                                                                                                                                                              |
| Base directory    | Unset (the repo root): npm installs the workspaces there, and the web app builds against `packages/core`'s source                                                                                 |
| Package directory | `apps/web` (only settable in the UI). Netlify reads `apps/web/netlify.toml` from it                                                                                                               |
| Build and publish | From `netlify.toml`: `npm run build -w @cv-guider/web`, publishing `apps/web/dist`                                                                                                                |
| Node version      | The root `.nvmrc`                                                                                                                                                                                 |
| `VITE_API_URL`    | From `netlify.toml`, for the live site only: the server refuses every other origin. Without it, as on deploy previews, the app asks people to paste an article's text instead of reading its link |
| Site name         | `cv-guider`, so `cv-guider.netlify.app` matches its redirect in `netlify.toml`; change the redirect if it differs                                                                                 |

Netlify builds on its own, apart from CI: a commit that fails lint or tests still deploys if the build passes. The `ignore` command in `netlify.toml` skips the build when nothing the site is made of has changed, such as after a commit to the docs or the server. Deploy previews build the same way at their own `netlify.app` addresses, which aren't redirected.

## Server

`docker-compose.yml` describes the container: no access to its own files, no privileges, and 1 GB of memory, which is what five pages made to do harm take at once (`PAGES_AT_ONCE` in `apps/server/src/app.ts`). Its settings are in `apps/server/src/settings.ts`; on the VPS the compose file sets them all, so there's no `.env` and no secret.

Every push to `main` runs the checks. If the server, `packages/core` or the packages changed since the last run that succeeded, CI builds the image, pushes it to `ghcr.io/goran1010/cv-guider-server`, and has the VPS pull and start it. The run fails if the new container doesn't get healthy. **Run workflow** on the "CI and Deploy" page deploys without a change.

### Setting it up

In this order, so that nothing points at something that isn't there yet:

1. **DNS:** an `A` record for `api.cv-guider.goranjovic.dev` with the VPS's IP. Go on when `dig +short api.cv-guider.goranjovic.dev` shows it: Caddy asks for the certificate as soon as it knows the name. At Cloudflare set the record to "DNS only": behind its proxy, the limits would count Cloudflare's addresses and not the visitors'.
2. **Image:** push to `main` and wait for "CI and Deploy". It skips the deploy while `VPS_HOST` isn't set. The very first push of an image can end in "denied", as it creates the package; re-run the failed job then. A new package on GitHub is private: on the package's settings page, change its visibility to public, so the VPS can pull it without logging in.
3. **VPS:** start the server. It needs the `web` network, which vps-proxy's README creates.

   ```bash
   git clone https://github.com/goran1010/cv-guider.git /root/cv-guider
   cd /root/cv-guider
   docker compose up -d --no-build --wait
   ```

4. **Caddy:** with the block for `api.cv-guider.goranjovic.dev` in vps-proxy's `caddy/Caddyfile`, reload it as its README describes. `curl https://api.cv-guider.goranjovic.dev/health` then answers `{"status":"ok"}`, usually within a minute. If it ends in a TLS error instead, see [No certificate](#no-certificate).
5. **Deploys:** a key for CI alone, made on the VPS:

   ```bash
   ssh-keygen -t ed25519 -N "" -C cv-guider-ci -f /root/cv-guider-ci
   cat /root/cv-guider-ci.pub >> /root/.ssh/authorized_keys
   cat /root/cv-guider-ci    # for the secret below; delete both files afterwards
   ```

   In the repository's settings, under Secrets and variables > Actions, add the secret `VPS_SSH_KEY` with the private key and the variable `VPS_HOST` with the VPS's IP. Run "CI and Deploy" by hand once to see the deploy pass.

6. **Web app:** `VITE_API_URL` in `apps/web/netlify.toml` points the site at the server. Push it last, or the site offers to read links before anything can.

### No certificate

A TLS error ("internal error") means that Caddy has no certificate for the name. Its log says why:

```bash
cd /root/vps-proxy
docker compose logs --since 1h caddy | grep -i cv-guider
```

After "job failed" Caddy doesn't try again by itself, and a reload with the same Caddyfile is skipped. Once the cause is gone, `--force` makes it ask again, without a restart:

```bash
docker compose exec caddy caddy reload --config /etc/caddy/Caddyfile --force
```

Let's Encrypt gives out only a few certificates a week for the same name, so read the log before every try. If the log says "Certificate not found", the fault was on their side and a second try is enough.

### Logs

One line of JSON for each request, with the route, the status and how long it took. Never the link, the article or an IP address. A deploy starts the log over.

```bash
cd /root/cv-guider
docker compose logs --tail 200 server
```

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
- `img-src data:`: the profile photo is stored as a `data:` URL and shown as one, and so are the small pictures of CVs, which the page draws itself. An image can't run script.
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
