require('dotenv').config();

const config = {
    grafana: {
        user: process.env.GRAFANA_USER,
        password: process.env.GRAFANA_PASSWORD,
        url: process.env.GRAFANA_URL || 'http://host.docker.internal:3000'
    },
    database: {
        databaseUrl: process.env.DATABASE_URL,
    },
    server: {
        port: process.env.EXPORT_SERVER_PORT || 3001
    },
    timezone: process.env.TIMEZONE || 'UTC'
};

// Validate required configuration
if (!config.grafana.user || !config.grafana.password) {
    console.error('.env file does not seem to be found or missing required fields. Please check README.md for more information.');
    process.exit(1);
}

module.exports = config; 