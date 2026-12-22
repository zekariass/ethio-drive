# Zey Drive website image (Next.js, standalone output).
# Build context: zey-drive-fe/. NEXT_PUBLIC_* values are baked into the JS at build time,
# so they are build args (set in deploy/.env), not runtime variables.

# ---- build ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG NEXT_PUBLIC_API_BASE_URL
ARG NEXT_PUBLIC_APP_URL
ARG NEXT_PUBLIC_FILES_BASE_URL
ARG NEXT_PUBLIC_GOOGLE_CLIENT_ID
ARG NEXT_PUBLIC_DEFAULT_JURISDICTION_ID
ARG NEXT_PUBLIC_ANDROID_APP_URL
ARG NEXT_PUBLIC_IOS_APP_URL
ARG NEXT_PUBLIC_SUPPORT_EMAIL
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL \
    NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL \
    NEXT_PUBLIC_FILES_BASE_URL=$NEXT_PUBLIC_FILES_BASE_URL \
    NEXT_PUBLIC_GOOGLE_CLIENT_ID=$NEXT_PUBLIC_GOOGLE_CLIENT_ID \
    NEXT_PUBLIC_DEFAULT_JURISDICTION_ID=$NEXT_PUBLIC_DEFAULT_JURISDICTION_ID \
    NEXT_PUBLIC_ANDROID_APP_URL=$NEXT_PUBLIC_ANDROID_APP_URL \
    NEXT_PUBLIC_IOS_APP_URL=$NEXT_PUBLIC_IOS_APP_URL \
    NEXT_PUBLIC_SUPPORT_EMAIL=$NEXT_PUBLIC_SUPPORT_EMAIL \
    NEXT_TELEMETRY_DISABLED=1 \
    NODE_OPTIONS=--max-old-space-size=1536
RUN npm run build

# ---- run ----
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S zeydrive && adduser -S zeydrive -G zeydrive
COPY --from=build --chown=zeydrive:zeydrive /app/.next/standalone ./
COPY --from=build --chown=zeydrive:zeydrive /app/.next/static ./.next/static
COPY --from=build --chown=zeydrive:zeydrive /app/public ./public
USER zeydrive
EXPOSE 3000
CMD ["node", "server.js"]
