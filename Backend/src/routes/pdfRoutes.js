const express = require('express');
const router = express.Router();
const pdfController = require('../controllers/pdfController');
const pdfScheduler = require('../controllers/pdfScheduler');

// Health check endpoint
router.get('/check-status', (req, res) => {
    res.send('Server is running');
});

// Schedule dashboard endpoint
router.post('/schedule', pdfScheduler.scheduleDashboard);

// PDF generation endpoint
router.post('/generate-pdf', pdfController.generatePdf);


module.exports = router; 