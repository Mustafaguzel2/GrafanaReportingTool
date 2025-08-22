const express = require("express");
const cors = require("cors");
const path = require("path");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const pdfRoutes = require("./routes/pdfRoutes");
const { logToDatabase } = require("./utils/logger");
const userRoutes = require("./routes/userRoutes");

const app = express();

// Reject WebSocket upgrade requests
app.use((req, res, next) => {
  if (req.headers.upgrade === 'websocket') {
    return res.status(400).send('WebSocket connections are not supported');
  }
  next();
});

// Debug middleware to log all requests (excluding WebSocket upgrade requests)
app.use(async (req, res, next) => {
  // Skip logging WebSocket upgrade requests
  if (req.headers.upgrade === 'websocket') {
    return next();
  }
  
  await logToDatabase('SYSTEM', 'INFO', 'Incoming request', null, null, {
    method: req.method,
    url: req.url,
    path: req.path,
    userAgent: req.headers['user-agent'],
    ip: req.ip,
    timestamp: new Date().toISOString()
  });
  next();
});

// Main CORS configuration
app.use(
  cors({
    origin: [
      "http://zabbixreporting.a1.mk:8080",
      "https://zabbixreporting.a1.mk",
      "http://localhost:3000",
      "http://localhost:5173",
    ],
    credentials: true,
    methods: ["GET", "POST", "OPTIONS", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Cookie", "Accept"],
  })
);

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

// Debug middleware for static file requests
app.use(async (req, res, next) => {
  if (req.url.includes("/public/") || req.url.includes("/output/")) {
    await logToDatabase('SYSTEM', 'INFO', 'Static file request', null, null, {
      url: req.url,
      resolvedPath: path.resolve(__dirname, "." + req.url),
      timestamp: new Date().toISOString()
    });
  }
  next();
});

// Serve static files from output and public directories
app.use("/output", express.static(path.join(__dirname, "../output")));
app.use("/public", express.static(path.join(__dirname, "public")));

// Routes
app.use("/", pdfRoutes);
app.use("/user", userRoutes);

module.exports = app;
