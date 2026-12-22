
# Stage 1: Build the NestJS application
FROM node:22-alpine AS build

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy backend source code
COPY . .

# Temporary URL required for Prisma Client generation
ENV DATABASE_URL="mysql://user:password@localhost:3306/ecommerce_db"

# Generate Prisma Client
RUN npx prisma generate

# Build NestJS application
RUN npm run build


# Stage 2: Create production image
FROM node:22-alpine AS production

WORKDIR /app

ENV NODE_ENV=production

# Copy package files
COPY package*.json ./

# Install production dependencies
RUN npm ci --omit=dev

# Copy compiled application
COPY --from=build /app/dist ./dist

# Copy generated Prisma Client
COPY --from=build /app/src/generated/prisma ./src/generated/prisma

# Copy Prisma schema and migrations
COPY --from=build /app/prisma ./prisma

# Expose backend port
EXPOSE 3000

# Start NestJS application
CMD ["node", "dist/main"]
