FROM node:20-alpine
WORKDIR /app
RUN apk add --no-cache dumb-init
COPY package.json package-lock.json* ./
RUN npm ci --only=production
COPY . .
RUN mkdir -p logs
EXPOSE 3003
USER node
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "services/product/index.js"]
