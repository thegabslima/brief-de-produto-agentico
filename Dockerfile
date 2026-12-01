FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY src ./src
COPY test ./test
COPY scripts/check-syntax.js ./scripts/check-syntax.js
EXPOSE 3000
HEALTHCHECK --interval=2s --timeout=3s --start-period=5s --retries=30 \
  CMD wget -qO- http://127.0.0.1:3000/health >/dev/null || exit 1
CMD ["node", "src/server.js"]
