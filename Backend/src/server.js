const app = require('./app');
const config = require('./config/config');
const CronController = require('./controllers/cronController');
const { logToDatabase } = require('./utils/logger');

const port = config.server.port;
const host = process.env.HOST || '0.0.0.0'; // Listen on all network interfaces

async function startServer() {
  try {
    // Initialize cron scheduler
    await logToDatabase('SYSTEM', 'INFO', 'Starting server with cron scheduler...', null, null);
    const cronController = new CronController();
    await cronController.initializeScheduler();
    
    // Make cron controller globally available
    global.cronController = cronController;
    
    // Start the server on all network interfaces
    const server = app.listen(port, host, async () => {
      await logToDatabase('SYSTEM', 'INFO', `Server is running on ${host}:${port}`, null, null);
      await logToDatabase('SYSTEM', 'INFO', `Cron scheduler is active with ${cronController.activeJobs.size} jobs`, null, null);
    });

    // Graceful shutdown
    process.on('SIGTERM', async () => {
      await logToDatabase('SYSTEM', 'INFO', 'Received SIGTERM, shutting down gracefully...', null, null);
      server.close(async () => {
        await cronController.shutdown();
        process.exit(0);
      });
    });

    process.on('SIGINT', async () => {
      await logToDatabase('SYSTEM', 'INFO', 'Received SIGINT, shutting down gracefully...', null, null);
      server.close(async () => {
        await cronController.shutdown();
        process.exit(0);
      });
    });

  } catch (error) {
    await logToDatabase('SYSTEM', 'ERROR', `Failed to start server: ${error.message}`, null, null, {
      stack: error.stack
    });
    process.exit(1);
  }
}

startServer();