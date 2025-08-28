const express = require("express");
const router = express.Router();
const pdfController = require("../controllers/pdfController");
const dbController = require("../controllers/dbController");
const checkAuthMiddleware = require("../middlewares/checkAuth");
const { dataExtractor } = require("../controllers/csvController");

// Health check endpoint
router.get("/health", (req, res) => {
  res.json({ status: "OK", timestamp: new Date().toISOString() });
});

// ===== CRON SCHEDULER ENDPOINTS =====
router.get("/cron/health", (req, res) => {
  if (global.cronController) {
    res.json(global.cronController.getHealth());
  } else {
    res.status(503).json({
      status: "ERROR",
      message: "Cron scheduler not initialized",
    });
  }
});

router.get("/cron/status", (req, res) => {
  if (global.cronController) {
    const health = global.cronController.getHealth();
    res.json({
      scheduler: health.status,
      activeJobs: health.activeJobs,
      runningJobs: health.runningJobs,
      maxConcurrentJobs: health.maxConcurrentJobs,
      uptime: Math.floor(health.uptime / 60) + " minutes",
    });
  } else {
    res.status(503).json({
      status: "ERROR",
      message: "Cron scheduler not initialized",
    });
  }
});

// ===== JOB ROUTES =====
router.post("/jobs", checkAuthMiddleware, dbController.createJob);
router.get(
  "/jobs/search/:searchTerm",
  checkAuthMiddleware,
  dbController.getJobs
);
router.get("/jobs/:id", checkAuthMiddleware, dbController.getJob);
router.put("/jobs/:id", checkAuthMiddleware, dbController.updateJob);
router.delete("/jobs/:id", checkAuthMiddleware, dbController.deleteJob);
router.put(
  "/jobs/:id/toggle",
  checkAuthMiddleware,
  dbController.toggleJobStatus
);

// ===== CONFIG ROUTES =====
router.put(
  "/jobs/:jobId/email-config",
  checkAuthMiddleware,
  dbController.updateEmailConfig
);
router.put(
  "/jobs/:jobId/sftp-config",
  checkAuthMiddleware,
  dbController.updateSftpConfig
);

// ===== CSV ROUTES =====
router.post("/csv/data-extractor", dataExtractor);

// PDF generation endpoint
router.post("/generate-pdf", pdfController.generatePdf);

module.exports = router;
