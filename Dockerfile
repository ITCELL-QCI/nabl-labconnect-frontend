# The web app as a standalone Next.js server on port 3100.
# NEXT_PUBLIC_API_URL is baked in at build time (the browser calls the API directly),
# so build one image per API address, e.g.
#   docker build --build-arg NEXT_PUBLIC_API_URL=https://api.example.com/v1 .

FROM node:24-bookworm-slim AS base
RUN npm install -g pnpm@11.3.0
WORKDIR /app

FROM base AS build
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN test -n "$NEXT_PUBLIC_API_URL" || (echo "Set the NEXT_PUBLIC_API_URL build argument" && exit 1)
RUN pnpm build
# public/ holds no tracked files yet, and git does not keep empty folders.
RUN mkdir -p public

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3100 HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3100
CMD ["node", "server.js"]
