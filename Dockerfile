# syntax=docker/dockerfile:1

# Debian, not Alpine, in every stage: sharp installs a binary for the libc it
# finds, and the runtime image is glibc.
FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Compiled into the bundle, so /health can report which build is running.
ARG VERSION=dev
RUN VERSION="$VERSION" npm run build

# Only what cannot be bundled. "dependencies" in package.json is exactly that
# list; everything esbuild or Vite inlines is a devDependency.
FROM node:24-bookworm-slim AS runtime-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Distroless runs as UID 65532, which is what the chart's securityContext
# expects. No shell, so draining is handled in-process rather than by a
# preStop hook.
FROM gcr.io/distroless/nodejs24-debian12:nonroot AS production
WORKDIR /app
# libvips allocates from many threads, and glibc gives each its own arena and
# rarely returns the memory. Two arenas keeps resident memory near what is in use.
ENV NODE_ENV=production MALLOC_ARENA_MAX=2
COPY --from=runtime-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
EXPOSE 8080
CMD ["dist/server.js"]
