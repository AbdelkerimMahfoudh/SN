FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev && rm -f dist/*.test.js

FROM node:22-alpine
# poppler: renders PDF pages to images (src/providers/pdfPages.ts). Fonts: Word PDFs often don't embed
# Times New Roman/Arial; without substitutes that text renders blank. Liberation has the same metrics.
RUN apk add --no-cache poppler-utils fontconfig font-liberation
WORKDIR /app
ENV NODE_ENV=production SN_BUDGET_FILE=/data/budget.json SN_USAGE_FILE=/data/usage.jsonl
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
# /data holds only the month's spend counter (a volume); everything else is read-only at run time.
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:8080/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/server.js"]
