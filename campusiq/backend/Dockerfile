# ============================================================
# CampusIQ Backend - Multi-stage Dockerfile
# Node.js 20 Alpine
# ============================================================

# --- Base stage ---
FROM node:20-alpine AS base
WORKDIR /app
RUN apk add --no-cache tini curl
ENTRYPOINT ["/sbin/tini", "--"]

# --- Dependencies stage ---
FROM base AS dependencies
COPY package.json package-lock.json* ./
RUN npm ci --only=production && \
    cp -R node_modules /prod_modules && \
    npm ci

# --- Development stage ---
FROM base AS development
ENV NODE_ENV=development
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
    CMD curl -f http://localhost:5000/api/health || exit 1
CMD ["node", "--watch", "src/index.js"]

# --- Build stage (for TypeScript projects, lint, etc.) ---
FROM dependencies AS build
COPY . .
RUN npm run lint --if-present && \
    npm run build --if-present

# --- Production stage ---
FROM base AS production
ENV NODE_ENV=production
RUN addgroup -g 1001 -S nodejs && \
    adduser -S campusiq -u 1001
COPY --from=dependencies /prod_modules ./node_modules
COPY --from=build /app/src ./src
COPY --from=build /app/package.json ./
RUN mkdir -p /app/uploads /app/logs && \
    chown -R campusiq:nodejs /app
USER campusiq
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
    CMD curl -f http://localhost:5000/api/health || exit 1
CMD ["node", "src/index.js"]
