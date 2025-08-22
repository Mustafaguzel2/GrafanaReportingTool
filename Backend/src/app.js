const express = require("express");
const cors = require("cors");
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
  console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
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

// Serve static files from output and public directories
app.use("/output", express.static(path.join(__dirname, "../output")));
app.use("/public", express.static(path.join(__dirname, "public")));

// Routes
app.use("/", pdfRoutes);
app.use("/users", userRoutes);

module.exports = app;
