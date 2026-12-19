# Reels Studio: one image for the web app and the render worker (run with different commands).
FROM node:22-trixie-slim

ENV DEBIAN_FRONTEND=noninteractive \
    PLAYWRIGHT_BROWSERS_PATH=/srv/ms-playwright \
    NEXT_TELEMETRY_DISABLED=1
RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg python3 python3-venv git ca-certificates curl \
 && rm -rf /var/lib/apt/lists/*

# Lemo-Opuscar, pinned: its voice tools (Microsoft neural voices via edge-tts, Kokoro offline) and, for Director mode, the film styles.
ARG LEMO_COMMIT=439b98af08b04400f8fd8a8dd19cd773c0c96532
WORKDIR /srv
RUN git clone --filter=blob:none https://github.com/lemomo-ai/lemo-opuscar.git lemo-opuscar \
 && git -C lemo-opuscar checkout -q "$LEMO_COMMIT" \
 && LEMO_OPUSCAR_HOME=/srv/lemo-opuscar sh lemo-opuscar/plugin/skills/lemo-opuscar/scripts/setup.sh deps voice

# The app
WORKDIR /srv/app
COPY package.json package-lock.json ./
COPY scripts/copy-fonts.mjs scripts/
RUN npm ci --no-audit --no-fund \
 && npx playwright-core install --with-deps chromium-headless-shell
COPY . .
RUN npm run build

# Claude Code, for Director mode (only used when DIRECTOR_ENABLED=1)
RUN npm install -g @anthropic-ai/claude-code

RUN mkdir -p /data && chown -R node:node /srv /data
USER node
ENV NODE_ENV=production \
    LEMO_OPUSCAR_HOME=/srv/lemo-opuscar \
    STORAGE_DIR=/data/storage \
    WORK_DIR=/data/work \
    PORT=3000
EXPOSE 3000
CMD ["npm", "run", "start"]
