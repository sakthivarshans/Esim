# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# Compile service image.
#
# The Arduino toolchain is installed during the build and never at runtime, so
# the container works with egress denied. Build context is apps/compile:
#   docker build -t workbench-compile apps/compile
#
# Stages:
#   toolchain  arduino-cli + arduino:avr, pinned, non-root ready
#   deps       all dependencies (used by build and test)
#   build      TypeScript -> dist
#   prod-deps  runtime node_modules only
#   test       source + dev dependencies + toolchain, for integration tests
#   runtime    the shipped image
# ---------------------------------------------------------------------------

ARG NODE_IMAGE=node:20-bookworm-slim
ARG ARDUINO_CLI_VERSION=1.1.1
ARG AVR_CORE_VERSION=1.8.6

# --- toolchain: arduino-cli + arduino:avr, pinned ---------------------------
FROM ${NODE_IMAGE} AS toolchain

ARG ARDUINO_CLI_VERSION
ARG AVR_CORE_VERSION

ENV ARDUINO_DIRECTORIES_DATA=/var/lib/arduino/data \
    ARDUINO_DIRECTORIES_DOWNLOADS=/var/lib/arduino/staging \
    ARDUINO_DIRECTORIES_USER=/var/lib/arduino/user

RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl tar \
 && rm -rf /var/lib/apt/lists/*

RUN set -eux; \
    url="https://github.com/arduino/arduino-cli/releases/download/v${ARDUINO_CLI_VERSION}/arduino-cli_${ARDUINO_CLI_VERSION}_Linux_64bit.tar.gz"; \
    curl -fsSL -o /tmp/arduino-cli.tar.gz "$url"; \
    tar -xzf /tmp/arduino-cli.tar.gz -C /usr/local/bin arduino-cli; \
    rm -f /tmp/arduino-cli.tar.gz; \
    chmod +x /usr/local/bin/arduino-cli; \
    arduino-cli version

RUN set -eux; \
    arduino-cli core update-index; \
    arduino-cli core install "arduino:avr@${AVR_CORE_VERSION}"; \
    arduino-cli core list

# Servo is not bundled with arduino:avr; pin it so builds are reproducible.
ARG SERVO_LIB_VERSION=1.3.0
RUN set -eux; \
    arduino-cli lib install "Servo@${SERVO_LIB_VERSION}"; \
    arduino-cli lib list

# `avr-size` lives inside the core's tool bundle; expose it on PATH for the
# memory-stat fallback used when arduino-cli prints no usage summary.
RUN set -eux; \
    size_bin="$(find /var/lib/arduino -type f -name avr-size | head -n 1)"; \
    test -n "$size_bin"; \
    ln -sf "$size_bin" /usr/local/bin/avr-size; \
    avr-size --version | head -n 1

RUN set -eux; \
    groupadd --system --gid 10001 workbench; \
    useradd --system --uid 10001 --gid workbench --create-home workbench; \
    mkdir -p /var/cache/workbench /var/cache/arduino /tmp/jobs; \
    chown -R workbench:workbench /var/cache /tmp/jobs /var/lib/arduino

# --- dependencies ----------------------------------------------------------
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json ./
RUN npm install --no-audit --no-fund

# --- build -----------------------------------------------------------------
FROM deps AS build
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# --- runtime dependencies only ---------------------------------------------
FROM deps AS prod-deps
RUN npm prune --omit=dev

# --- test image (real arduino-cli, real compiler) --------------------------
FROM toolchain AS test
ENV NODE_ENV=test \
    ARDUINO_CLI_PATH=/usr/local/bin/arduino-cli \
    ARDUINO_BUILD_CACHE_PATH=/var/cache/arduino \
    FQBN=arduino:avr:uno \
    JOB_DIR=/tmp/jobs \
    CACHE_DIR=/var/cache/workbench \
    BUILD_CACHE_DIR=/var/cache/arduino \
    LOG_LEVEL=silent
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json tsconfig.json vitest.config.ts ./
COPY src ./src
COPY test ./test
RUN npm run build \
 && chown -R workbench:workbench /app
USER workbench
CMD ["npx", "vitest", "run", "test/integration", "test/security"]

# --- runtime ---------------------------------------------------------------
FROM toolchain AS runtime

ARG ARDUINO_CLI_VERSION
ARG AVR_CORE_VERSION

ENV NODE_ENV=production \
    PORT=8787 \
    HOST=0.0.0.0 \
    ARDUINO_CLI_VERSION=${ARDUINO_CLI_VERSION} \
    AVR_CORE_VERSION=${AVR_CORE_VERSION} \
    CACHE_DIR=/var/cache/workbench \
    BUILD_CACHE_DIR=/var/cache/arduino \
    JOB_DIR=/tmp/jobs \
    ARDUINO_CLI_PATH=/usr/local/bin/arduino-cli \
    ARDUINO_BUILD_CACHE_PATH=/var/cache/arduino \
    FQBN=arduino:avr:uno

WORKDIR /app
COPY --from=build --chown=workbench:workbench /app/dist ./dist
COPY --from=prod-deps --chown=workbench:workbench /app/node_modules ./node_modules
COPY --from=build --chown=workbench:workbench /app/package.json ./package.json

USER workbench

EXPOSE 8787

HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
    CMD curl -fsS http://127.0.0.1:8787/health || exit 1

CMD ["node", "dist/index.js"]
