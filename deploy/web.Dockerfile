# Website: Build mit Vite, Auslieferung mit Caddy (HTTPS automatisch).
# Build-Kontext ist das Projektverzeichnis (siehe docker-compose.yml).

FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .

# Adresse der Website und der API. Variablen aus der Umgebung haben bei Vite
# Vorrang vor .env.production - dort steht noch die alte bplaced-Adresse.
ARG SITE_URL
ARG API_BASE
ARG PLANSPIEL_URL
ENV VITE_SITE_URL=${SITE_URL} \
    VITE_PLANSPIEL_URL=${PLANSPIEL_URL} \
    REACT_APP_API_BASE=${API_BASE} \
    GENERATE_SOURCEMAP=false
RUN npm run build \
 # Nur fuer Apache/Netlify gedacht, hier ohne Funktion und nicht oeffentlich noetig.
 && rm -f build/.htaccess build/_redirects

FROM caddy:2
COPY deploy/caddy/ /etc/caddy/
COPY --from=build /app/build /srv
# Konfiguration schon beim Bauen pruefen - ein Tippfehler bricht den Build ab,
# statt die laufende Seite lahmzulegen.
RUN DOMAIN=example.org ACME_EMAIL=test@example.org caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
