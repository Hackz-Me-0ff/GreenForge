FROM node:20-alpine

WORKDIR /app

# Install build dependencies for better-sqlite3
RUN apk add --no-cache python3 make g++

COPY package*.json ./
RUN npm install --production

COPY . .

# Create data directories
RUN mkdir -p db public/img

EXPOSE 3000

ENV NODE_ENV=production

CMD ["node", "server.js"]
