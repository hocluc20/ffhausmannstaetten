# Backend (API + Redaktion unter /admin).
#
# better-sqlite3 und sharp bringen native Module mit. Normalerweise gibt es
# fertige Binaries; falls nicht, kompiliert die Build-Stufe sie selbst.
# slim statt alpine: alpine hat eine andere libc, dort fehlen die Binaries.

FROM node:24-slim AS deps
WORKDIR /app
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ \
 && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production

COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
# public/ enthaelt die Redaktionsoberflaeche unter /admin.
COPY public ./public

# Datenbank und Uploads liegen im Volume, nicht im Image.
ENV FF_DATA_DIR=/app/data
RUN mkdir -p /app/data && chown node:node /app/data
VOLUME ["/app/data"]

# Nicht als root laufen.
USER node

ENV PORT=4000
EXPOSE 4000

# In Produktion leitet der Server HTTP auf HTTPS um. Der Healthcheck kommt
# direkt (ohne Reverse Proxy) und meldet sich deshalb wie der Proxy als HTTPS.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD node -e "fetch('http://localhost:'+(process.env.PORT||4000)+'/health',{headers:{'x-forwarded-proto':'https'},redirect:'manual'}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "src/server.js"]
