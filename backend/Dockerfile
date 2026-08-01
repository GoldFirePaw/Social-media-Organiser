FROM node:20-alpine

WORKDIR /app

# Dépendances système (sqlite, prisma)
RUN apk add --no-cache libc6-compat openssl

# Dépendances Node
COPY package*.json ./
RUN npm install

# Code
COPY . .

# Build TypeScript
RUN npm run build

# Prisma client (important)
COPY prisma ./prisma
RUN npx prisma generate

# Port interne
EXPOSE 3003

# Lancer le serveur compilé
CMD ["node", "dist/server.js"]
