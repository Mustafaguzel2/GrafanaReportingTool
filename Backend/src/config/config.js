require("dotenv").config();

const config = {
  // Primary Grafana instance
  grafana: {
    user: process.env.GRAFANA_USER,
    password: process.env.GRAFANA_PASSWORD,
    url: process.env.GRAFANA_URL || "http://host.docker.internal:3000",
  },
  // Secondary Grafana instance (optional)
  grafana2: {
    user: process.env.GRAFANA2_USER || process.env.GRAFANA_USER, // Fallback to primary if not set
    password: process.env.GRAFANA2_PASSWORD || process.env.GRAFANA_PASSWORD,
    url: process.env.GRAFANA2_URL,
  },
  database: {
    databaseUrl: process.env.DATABASE_URL,
  },
  server: {
    port: process.env.EXPORT_SERVER_PORT || 3001,
  },
  smtp: {
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.FROM_EMAIL,
  },
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: "1w",
  },
  auth: {
    secureCookie:
      typeof process.env.COOKIE_SECURE === "string"
        ? process.env.COOKIE_SECURE.toLowerCase() !== "false"
        : true,
  },
  timezone: process.env.TIMEZONE || "UTC",
};

// Validate required configuration
if (!config.grafana.user || !config.grafana.password) {
  console.error(
    ".env file does not seem to be found or missing required fields. Please check README.md for more information."
  );
  process.exit(1);
}

// Warn if secondary Grafana is not configured
if (!config.grafana2.url) {
  console.warn("GRAFANA2_URL not set. Only primary Grafana instance will be used.");
} else {
  console.log("Multi-Grafana mode enabled: Primary and Secondary Grafana instances configured.");
}

// Warn if JWT secret is not set
if (!process.env.JWT_SECRET) {
  console.warn("JWT_SECRET not set in environment, using default secret. This is not secure for production.");
}

module.exports = config;
