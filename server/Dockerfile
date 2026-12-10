FROM node:22-slim

WORKDIR /app

RUN apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

COPY package*.json ./

RUN npm ci

COPY . .

RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" npx prisma generate --config prisma7.config.ts

EXPOSE 5000

CMD ["sh", "-c", "npx prisma migrate deploy --config prisma7.config.ts && node prisma/seed.js && node src/server.js"]
