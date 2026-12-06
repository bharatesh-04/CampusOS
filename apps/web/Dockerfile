FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
COPY package.json .
RUN corepack enable && pnpm install
COPY . .
RUN pnpm build
USER node
EXPOSE 3000
CMD ["pnpm", "start"]
