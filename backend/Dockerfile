# --- build: tüm bağımlılıklar + prisma generate + tsc. prisma CLI burada KALIR
#     (migrate servisi bu hedefi kullanır). ---
FROM node:24-alpine AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY tsconfig.json prisma.config.ts ./
COPY prisma ./prisma
COPY src ./src
COPY scripts ./scripts
# prisma generate derleme öncesi tip üretir; DB bağlantısı gerekmez ama
# config env("DATABASE_URL") okuduğu için placeholder verilir (runtime değeri compose'dan gelir)
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"
RUN pnpm prisma generate && pnpm build

# --- prod-deps: build çıktısından devDependency'leri at (üretilen prisma client kalır) ---
FROM build AS prod-deps
RUN pnpm prune --prod

# --- runtime: yalnızca dist + prod node_modules ---
FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
EXPOSE 3000
CMD ["node", "dist/index.js"]
