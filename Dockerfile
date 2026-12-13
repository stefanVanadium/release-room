FROM node:22-bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 python3-pip ffmpeg libsndfile1 ca-certificates \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY worker/requirements.txt worker/requirements.txt
RUN pip3 install --no-cache-dir --break-system-packages -r worker/requirements.txt
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile && pnpm -r build
ENV DEMO_REPLAY=1 PORT=10000
EXPOSE 10000
CMD ["pnpm", "--filter", "@rr/backend", "start"]
