# syntax=docker/dockerfile:1.6

# ===== Base commune =====
FROM node:20-alpine AS base
WORKDIR /app
RUN addgroup -S app && adduser -S app -G app

# ===== Dev: toutes les deps (nodemon, livereload...) =====
FROM base AS deps-dev
COPY package.json package-lock.json* ./
RUN npm install --no-audit --no-fund

# ===== Prod: deps prod uniquement =====
FROM base AS deps-prod
COPY package.json package-lock.json* ./
RUN npm install --omit=dev --no-audit --no-fund

# ===== Cible DEV (utilisée par docker-compose) =====
# Le code source est monté en volume; nodemon redémarre sur les changements.
FROM base AS dev
ENV NODE_ENV=development
COPY --from=deps-dev /app/node_modules ./node_modules
USER app
EXPOSE 3001 35729
CMD ["npm", "run", "dev"]

# ===== Cible PROD =====
FROM base AS prod
ENV NODE_ENV=production
COPY --from=deps-prod /app/node_modules ./node_modules
COPY --chown=app:app package.json server.js ./
COPY --chown=app:app views ./views
COPY --chown=app:app public ./public
COPY --chown=app:app data ./data

USER app
EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3001/ >/dev/null 2>&1 || exit 1

CMD ["node", "server.js"]
