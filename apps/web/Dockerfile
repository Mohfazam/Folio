FROM node:24.22.1-slim

RUN npm install --global pnpm@10.17.1

WORKDIR /app

COPY . .

ARG NEXT_PUBLIC_CALLING_SERVICE_URL=""
ARG NEXT_PUBLIC_WEBHOOK_URL=""
ENV NEXT_PUBLIC_CALLING_SERVICE_URL=${NEXT_PUBLIC_CALLING_SERVICE_URL}
ENV NEXT_PUBLIC_WEBHOOK_URL=${NEXT_PUBLIC_WEBHOOK_URL}

RUN pnpm install --frozen-lockfile --filter web...
RUN pnpm --filter web build

ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

EXPOSE 3000

CMD ["pnpm", "--filter", "web", "start"]
