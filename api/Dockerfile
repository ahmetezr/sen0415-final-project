FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY server.mjs ./
USER node
EXPOSE 3102
CMD ["node", "server.mjs"]
