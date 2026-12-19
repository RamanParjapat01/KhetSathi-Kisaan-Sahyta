# ==============================================================================
# Stage 1: Build React SPA (Vite) + Express TypeScript Server
# ==============================================================================
FROM node:24-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install

COPY index.html tsconfig.json tsconfig.server.json vite.config.ts ./
COPY shared ./shared
COPY client ./client
COPY server ./server

RUN npm run build && npm prune --omit=dev

# ==============================================================================
# Stage 2: Minimal Non-Root Production Runtime for Google Cloud Run
# Listens on 0.0.0.0:$PORT (default 8080); zero secrets baked into image layers
# ==============================================================================
FROM node:24-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

COPY --from=builder --chown=node:node /app/package.json ./package.json
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/dist ./dist

USER node
EXPOSE 8080

CMD ["node", "dist/server/index.js"]
