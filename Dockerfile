# Node 20 reached end of life in April 2026; 24 is the current LTS.
ARG NODE_VERSION=24

# ---- build: install all deps, generate the Prisma client, compile TS ----
FROM node:${NODE_VERSION}-alpine AS build

WORKDIR /usr/src/app

# Toolchain for native modules (bcrypt) when no prebuilt binary is available.
RUN apk add --no-cache python3 make g++ openssl

RUN --mount=type=bind,source=package.json,target=package.json \
    --mount=type=bind,source=package-lock.json,target=package-lock.json \
    --mount=type=cache,target=/root/.npm \
    npm ci

COPY . .

# Generate the client here so it carries the Alpine (musl) query engine, then
# copy all of it (engine and schema included) next to the compiled code: tsc
# only copies the .js files.
RUN npx prisma generate \
    && npm run build \
    && cp -r src/generated/prisma/. dist/generated/prisma/ \
    && npm prune --omit=dev

# ---- runtime: only what the server needs ----
FROM node:${NODE_VERSION}-alpine

ENV NODE_ENV=production

# Prisma's query engine needs OpenSSL.
RUN apk add --no-cache openssl

WORKDIR /usr/src/app

COPY --from=build /usr/src/app/package.json ./
COPY --from=build /usr/src/app/node_modules ./node_modules
COPY --from=build /usr/src/app/dist ./dist
COPY --from=build /usr/src/app/migrations ./migrations
COPY --from=build /usr/src/app/public ./public

# Winston writes to ./logs, and STORAGE_DRIVER=local writes uploads under each
# API's file/ folder (served by its GET /<resource>/{param*} route); the
# non-root user must be able to create files in both.
RUN mkdir logs && chown node:node logs \
    && mkdir -p dist/api/albums/file dist/api/songs/file \
        dist/api/playlists/file dist/api/users/file \
    && chown node:node dist/api/albums/file dist/api/songs/file \
        dist/api/playlists/file dist/api/users/file

USER node

EXPOSE 5000

# Apply pending migrations, then replace the shell with node so it receives
# SIGTERM from `docker stop`.
CMD ["sh", "-c", "node_modules/.bin/node-pg-migrate up && exec node dist/server.js"]
