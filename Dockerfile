FROM node:24-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY . .
RUN npm run build
FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production PORT=8080 DATA_ROOT=/data
COPY --from=build --chown=node:node /app/public ./public
COPY --chown=node:node server ./server
RUN mkdir -p /data/newyear /data/tree && chown -R node:node /data
USER node
EXPOSE 8080
CMD ["node","server/index.mjs"]
