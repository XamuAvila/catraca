FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
RUN npm ci --omit=dev --no-audit --no-fund
COPY apps/web/src apps/web/src
USER node
CMD ["node", "apps/web/src/main.ts"]
