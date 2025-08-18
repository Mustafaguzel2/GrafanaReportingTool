const app = require('./app');
const config = require('./config/config');
const CronController = require('./controllers/cronController');

const port = config.server.port;

async function startServer() {
  try {
    // Initialize cron scheduler
    console.log('🚀 Starting server with cron scheduler...');
    const cronController = new CronController();
    await cronController.initializeScheduler();
    
    // Make cron controller globally available
    global.cronController = cronController;
    
    // Start the server
    const server = app.listen(port, () => {
      console.log(`✅ Server is running on port ${port}`);
      console.log(`⏰ Cron scheduler is active with ${cronController.activeJobs.size} jobs`);
    });

    // Graceful shutdown
    process.on('SIGTERM', async () => {
      console.log('🛑 Received SIGTERM, shutting down gracefully...');
      server.close(async () => {
        await cronController.shutdown();
        process.exit(0);
      });
    });

    process.on('SIGINT', async () => {
      console.log('🛑 Received SIGINT, shutting down gracefully...');
      server.close(async () => {
        await cronController.shutdown();
        process.exit(0);
      });
    });

  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

startServer();