FROM node:20-alpine

WORKDIR /app

COPY package.json package-lock.json* ./

RUN npm ci --only=production=false

COPY . .

RUN npm run build

EXPOSE 5000

# Start the server (initDb runs inside index.ts on startup and seeds the admin)
CMD ["node", "dist/src/index.js"]
