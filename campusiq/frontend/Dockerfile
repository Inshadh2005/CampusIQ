# ============================================================
# CampusIQ Frontend - Multi-stage Dockerfile
# Build: Node 20 Alpine | Serve: Nginx Alpine
# ============================================================

# --- Development stage ---
FROM node:20-alpine AS development
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci
COPY . .
EXPOSE 3000
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "3000"]

# --- Build stage ---
FROM node:20-alpine AS build
WORKDIR /app

# Accept build-time env vars
ARG VITE_API_URL=http://localhost:5000/api
ARG VITE_ML_SERVICE_URL=http://localhost:8000
ARG VITE_APP_NAME=CampusIQ

ENV VITE_API_URL=$VITE_API_URL \
    VITE_ML_SERVICE_URL=$VITE_ML_SERVICE_URL \
    VITE_APP_NAME=$VITE_APP_NAME

COPY package.json package-lock.json* ./
RUN npm ci
COPY . .
RUN npm run build

# --- Production stage ---
FROM nginx:1.25-alpine AS production

# Remove default nginx config
RUN rm -rf /etc/nginx/conf.d/default.conf

# Copy custom nginx config
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy built assets from build stage
COPY --from=build /app/dist /usr/share/nginx/html

# Add non-root user support
RUN chown -R nginx:nginx /usr/share/nginx/html && \
    chown -R nginx:nginx /var/cache/nginx && \
    chown -R nginx:nginx /var/log/nginx && \
    chown -R nginx:nginx /etc/nginx/conf.d && \
    touch /var/run/nginx.pid && \
    chown -R nginx:nginx /var/run/nginx.pid

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:3000/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
