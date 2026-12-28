FROM node:24-bookworm-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202 AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS build
COPY package.json package-lock.json ./
COPY packages/saas/package.json ./packages/saas/
RUN npm ci --no-fund --no-audit --ignore-scripts && npm cache clean --force
COPY tsconfig.json next.config.ts ./
COPY packages/saas/src ./packages/saas/src
COPY public ./public
COPY src ./src
ENV PHOTTLY_STANDALONE=1
RUN npm run build

FROM base AS runtime
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000 PHOTTLY_DATA_DIR=/data
RUN mkdir -m 700 /data && chown node:node /data
COPY --from=build /app/public ./public
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
USER node
VOLUME ["/data"]
EXPOSE 3000
CMD ["node", "server.js"]
