FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npx playwright install --with-deps chromium && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production
COPY . .
CMD ["node", "src/server.js"]
