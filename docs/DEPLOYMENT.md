# Deployment

The app is static files on Netlify at <https://cv-guider.goranjovic.dev>, deployed on every push to `main`. There is no server of our own and no database: user data stays in the browser, which calls the AI providers itself. To run your own copy, see [Host it yourself](#host-it-yourself).

## Netlify site

| Setting           | Value                                                                                                             |
| ----------------- | ----------------------------------------------------------------------------------------------------------------- |
| Repository        | `goran1010/cv-guider`, branch `main`                                                                              |
| Base directory    | Unset (the repo root)                                                                                             |
| Package directory | Unset                                                                                                             |
| Build and publish | From `netlify.toml`: `npm run build`, publishing `dist`                                                           |
| Node version      | The root `.nvmrc`                                                                                                 |
| Site name         | `cv-guider`, so `cv-guider.netlify.app` matches its redirect in `netlify.toml`; change the redirect if it differs |

Netlify builds on its own, apart from CI: a commit that fails lint or tests still deploys if the build passes. The `ignore` command in `netlify.toml` skips the build when nothing the site is made of has changed, such as after a commit to the docs. Deploy previews build the same way at their own `netlify.app` addresses, which aren't redirected.

## Domains

- `cv-guider.goranjovic.dev` is the primary domain.
- `cvguider.goranjovic.dev` is a domain alias; `netlify.toml` redirects it (301) to the primary, as it does `cv-guider.netlify.app`.
- DNS: a `CNAME` record for each name, pointing at the site's `netlify.app` address (the domain settings show the exact target). If `goranjovic.dev` uses Netlify DNS, Netlify adds them itself.
- HTTPS: Netlify provisions the certificates once DNS resolves.

## Security headers

`netlify.toml` sends a strict Content-Security-Policy (no `unsafe-inline`, nothing loaded from other origins) and the other security headers on every path. The app keeps users' data and their API keys in browser storage, which is only as safe as the page, so anything that loads from another origin gets added to the policy for exactly that origin and directive.

Beyond `'self'`, the policy allows five things. The first three are for the PDF renderer, which loads only when a PDF is made:

- `script-src 'wasm-unsafe-eval'`: the layout engine (Yoga) is WebAssembly. This allows compiling WebAssembly and nothing else: `eval` and `new Function` stay blocked.
- `connect-src data:`: the WebAssembly module is inlined in the script as a `data:` URL, which its loader fetches. Without this the loader decodes the module itself and works, but the console shows a blocked request. A `data:` URL reaches no server, so it can't carry anything out of the page.
- `frame-src blob:`: the preview shows the PDF, made in the page as a `blob:` URL, in a frame.
- `img-src data:`: the profile photo is stored as a `data:` URL and shown as one, and so are the small pictures of CVs, which the page draws itself. An image can't run script.
- `connect-src https://api.groq.com https://generativelanguage.googleapis.com`: the AI providers, which the browser calls straight with the user's own key. A new provider in `src/core/ai/providers.ts` needs its origin here.

`npm run preview` serves the build with the same headers, read from `netlify.toml`, so a policy change can be tried before it deploys:

```bash
npm run build && npm run preview
```

Open <http://localhost:4173> and watch the browser console: a blocked request shows as a Content-Security-Policy error. On the live site:

```bash
curl -sI https://cv-guider.goranjovic.dev | grep -i content-security-policy
```

## Host it yourself

CVGuider builds to static files that need no server, database or settings: each person enters their own AI key in the app. Any host that can send headers will do.

1. Install Node 26 (the version is in `.nvmrc`), then build:

   ```bash
   git clone https://github.com/goran1010/cv-guider.git
   cd cv-guider
   npm ci
   npm run build
   ```

2. Put what's in `dist/` on the host, which has to:
   - serve it over HTTPS: the keys and the CVs pass through the page, and copying to the clipboard works only there
   - answer every path that isn't a file with `index.html` and status 200, as the app has its own pages (`/cvs`, `/profile/basics` and so on)
   - send the headers in `netlify.toml`'s first `[[headers]]` on every path, as they are there
   - let browsers keep `/assets/*` for good (`Cache-Control: public, max-age=31536000, immutable`, as the file names change with their content) and check back for everything else (`no-cache`), so a new version reaches people

On Netlify, a fork works as it is. The two redirects at the end of `netlify.toml` match only this site's names, so they do nothing on yours; take them out. On Caddy, with the build in `/srv/cv-guider`:

```text
cv.example.com {
	root * /srv/cv-guider
	encode

	header {
		Content-Security-Policy "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self' data: https://api.groq.com https://generativelanguage.googleapis.com; frame-src blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
		Cross-Origin-Opener-Policy "same-origin"
		X-Frame-Options "DENY"
		X-Content-Type-Options "nosniff"
		Referrer-Policy "strict-origin-when-cross-origin"
		Permissions-Policy "camera=(), microphone=(), geolocation=()"
		Strict-Transport-Security "max-age=31536000"
	}

	@assets path /assets/*
	header @assets Cache-Control "public, max-age=31536000, immutable"
	@pages not path /assets/*
	header @pages Cache-Control "no-cache"

	try_files {path} /index.html
	file_server
}
```

If `netlify.toml` and this differ, `netlify.toml` is right: copy its values. A host that can't send headers, such as GitHub Pages, runs the app without the Content-Security-Policy, which is what keeps the keys in browser storage safe from anything injected into the page. Don't use one.

If you change the code, the AGPL asks you to offer your version's source to the people who use your site. The footer and the privacy page link to this repository and its maintainer: point `src/utils/contact.ts` at your own. The guidelines from The Odin Project are for noncommercial use only (see the License in the [README](../README.md#license)).
