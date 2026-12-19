# Stage 1: install all dependencies and compile TypeScript
FROM node:24-alpine AS build
WORKDIR /app
# .dockerignore keeps node_modules, dist, .git and config out of this copy
COPY . ./
RUN npm ci
RUN npm run build:ts

# Stage 2: production runtime
FROM node:24-alpine AS runtime
WORKDIR /app
# tini runs as process 1, forwards signals and reaps zombie processes,
# see https://github.com/krallin/tini
RUN apk add --no-cache tini curl

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# drizzle-kit push reads src/db/schema.ts, and scripts/ import from src/
COPY --from=build /app/src ./src
# package.json is needed at runtime, since "type": "module" tells node
# to load dist/ as ES modules
COPY package.json drizzle.config.ts docker-entrypoint.sh ./
COPY scripts ./scripts
RUN chmod +x docker-entrypoint.sh

# config/production.yaml is not in the image. Docker Compose and
# Kubernetes mount it at /app/config when the container starts.

# run as the unprivileged user `node`, which the base image provides
USER node
EXPOSE 3000
HEALTHCHECK --start-period=20s --interval=30s --timeout=5s --retries=3 \
  CMD curl --fail --silent http://127.0.0.1:3000/api/health || exit 1

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["./docker-entrypoint.sh"]
