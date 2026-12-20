# Built from the repo root: the server uses packages/core as it is, and Node runs the
# TypeScript of both without a build.
FROM node:26.15.1-slim

ENV NODE_ENV=production
WORKDIR /app

# before the source, so that npm ci runs again only when a package changes; npm checks
# the lockfile against every workspace
COPY package.json package-lock.json .npmrc LICENSE ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY e2e/package.json e2e/
COPY packages/core/package.json packages/core/
RUN npm ci --omit=dev --workspace @cv-guider/server && npm cache clean --force

COPY packages/core/src packages/core/src
COPY apps/server/src apps/server/src

USER node
EXPOSE 3001

# node itself and not npm, so that it gets Docker's signal to stop
CMD ["node", "apps/server/src/index.ts"]
