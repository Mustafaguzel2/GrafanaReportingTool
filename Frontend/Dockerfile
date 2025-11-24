# Build stage
FROM node:18-alpine AS build

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install all dependencies
RUN npm ci

# Copy source code
COPY . .

# Build the application with environment variables
ARG VITE_BACKEND_URL
ENV VITE_BACKEND_URL=${VITE_BACKEND_URL}
RUN npm run build

# Production stage
FROM node:18-alpine AS production

WORKDIR /app

# Install serve globally
RUN npm install -g serve

# Copy built assets from build stage
COPY --from=build /app/dist ./dist

# Expose port 8080 (internal only, accessed via nginx)
EXPOSE 8080

# Start serve on port 8080, listen on all interfaces (0.0.0.0)
CMD ["serve", "-s", "dist", "-l", "tcp://0.0.0.0:8080", "--no-port-switching"]
