FROM node:24-alpine AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --config.node-linker=hoisted
COPY . .
# Prod'da frontend same-origin'den servis edilir; API ve socket relative "/api" üzerinden
# nginx'e proxy'lenir. Dev'de (host pnpm dev) bu arg kullanılmaz, kod içi default :3000 geçerli.
ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL
RUN pnpm build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
