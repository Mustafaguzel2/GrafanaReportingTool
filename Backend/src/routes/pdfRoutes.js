const express = require("express");
const router = express.Router();
const pdfController = require("../controllers/pdfController");
const pdfScheduler = require("../controllers/pdfScheduler");
const fs = require("fs");
const path = require("path");

// Health check endpoint
router.get("/health", (req, res) => {
  res.json({ status: "OK", timestamp: new Date().toISOString() });
});

// Schedule dashboard endpoint
router.post('/schedule', pdfScheduler.scheduleDashboard);

// PDF generation endpoint
router.post('/generate-pdf', pdfController.generatePdf);


module.exports = router; 