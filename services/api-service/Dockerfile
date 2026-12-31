FROM node:22-slim AS base

WORKDIR /home/node/app

# This exposed port is technically not the same as the published port using Compose (we use the same number for simplicity)
EXPOSE ${PORT_API_SERVICE}

HEALTHCHECK \
  --interval=15s \
  --retries=15 \
  --start-period=60s \
  --timeout=300s \
  CMD node -e "fetch('http://localhost:${PORT_API_SERVICE}/api/health').then((r) => process.exit(r.ok ? 0 : 1))"

FROM base AS build

COPY ./package*.json ./
COPY ./.npmrc ./

RUN --mount=type=cache,target=/root/.npm npm ci

COPY . .

RUN npm run build

FROM base AS production

# Used by Prisma to select its engine
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*

COPY ./package*.json ./
COPY ./.npmrc ./

# Prisma is a development dependency, but this container also runs the migrations
RUN --mount=type=cache,target=/root/.npm \
  npm ci --omit=dev && \
  npm install --omit=dev --no-save --save-prod "prisma@$(node -p "require('./package-lock.json').packages['node_modules/prisma'].version")"

COPY ./src/prisma ./src/prisma
COPY --from=build /home/node/app/dist ./dist

CMD ["npm", "start"]

FROM base AS development

# Install curl (for debugging) and procps (Used by swc)
RUN apt-get update && apt-get install -y --no-install-recommends curl procps && rm -rf /var/lib/apt/lists/*

COPY . .

CMD ["npm", "run", "start:dev"]
