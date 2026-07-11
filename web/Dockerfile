FROM node:20-slim AS deps
WORKDIR /app
COPY web/package.json web/package-lock.json ./
COPY web/scripts/copybench.mjs ./scripts/
RUN npm ci

FROM node:20-slim AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY web/ ./
RUN npm run build

FROM node:20-slim AS tools
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY web/ ./
COPY data /data
COPY benchmark /benchmark
CMD ["npm", "run", "db:migrate"]

FROM node:20-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY benchmark /benchmark
EXPOSE 3000
CMD ["node", "server.js"]
