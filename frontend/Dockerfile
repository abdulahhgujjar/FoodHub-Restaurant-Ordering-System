# The FoodHub pages served by a small Node.js web server (web-server/),
# which also passes /api and /ws on to the API container.
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev
COPY web-server ./web-server
COPY public ./public
# Do not run the server as root
USER node
EXPOSE 8080
CMD ["node", "web-server/start.js"]
