const express = require("express");
const path = require("path");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const pdfRoutes = require("./routes/pdfRoutes");
const userRoutes = require("./routes/userRoutes");

const app = express();

// Reject WebSocket upgrade requests
app.use((req, res, next) => {
  if (req.headers.upgrade === 'websocket') {
    return res.status(400).send('WebSocket connections are not supported');
  }
  next();
});

// Simple request logging middleware
app.use((req, res, next) => {
  // Skip logging for health check endpoints
  if (!req.url.includes('/health') && !req.url.includes('/cron/health')) {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
  }
  next();
});

app.use(express.json());
app.use(cookieParser());

// Disable certain helmet middleware that might interfere with cookie handling
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    crossOriginOpenerPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);

// Serve static files from output and public directories
app.use("/output", express.static(path.join(__dirname, "../output")));
app.use("/public", express.static(path.join(__dirname, "public")));

// Health check endpoint
app.get("/health", (req, res) => {
  res.status(200).json({ 
    status: "ok", 
    timestamp: new Date().toISOString(),
    message: "Server is running" 
  });
});

// Routes
app.use("/", pdfRoutes);
app.use("/users", userRoutes);

module.exports = app;
