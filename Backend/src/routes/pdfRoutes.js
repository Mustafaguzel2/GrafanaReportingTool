const express = require("express");
const router = express.Router();
const pdfController = require("../controllers/pdfController");
const dbController = require("../controllers/dbController");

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
      message: "Cron scheduler not initialized" 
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
      uptime: Math.floor(health.uptime / 60) + " minutes"
    });
  } else {
    res.status(503).json({ 
      status: "ERROR", 
      message: "Cron scheduler not initialized" 
    });
  }
});

// ===== JOB ROUTES =====
router.post("/jobs", dbController.createJob);
router.get("/jobs/search/:searchTerm", dbController.getJobs);
router.get("/jobs/:id", dbController.getJob);
router.put("/jobs/:id", dbController.updateJob);
router.delete("/jobs/:id", dbController.deleteJob);
router.put("/jobs/:id/toggle", dbController.toggleJobStatus);

// ===== CONFIG ROUTES =====
router.put("/jobs/:jobId/email-config", dbController.updateEmailConfig);
router.put("/jobs/:jobId/sftp-config", dbController.updateSftpConfig);

// PDF generation endpoint
router.post("/generate-pdf", pdfController.generatePdf);

module.exports = router;
