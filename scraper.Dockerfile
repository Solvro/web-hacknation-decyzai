# syntax=docker.io/docker/dockerfile:1

FROM node:22-alpine

WORKDIR /app

COPY package.json pnpm-lock.yaml* ./

RUN corepack enable pnpm \
    && pnpm install --frozen-lockfile

ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0

USER node

COPY . .

ENV NODE_ENV=production

CMD ["pnpm", "run", "fetch-cbosa-api"]