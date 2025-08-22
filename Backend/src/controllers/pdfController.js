const { fork } = require('child_process');
const path = require('path');
const config = require('../config/config');
const { logToDatabase } = require('../utils/logger');

const generatePdf = async (req, res) => {
    let { url: requestUrl, from, to } = req.body;

    if (!requestUrl) {
        await logToDatabase('SYSTEM', 'WARNING', 'PDF generation request missing URL');
        return res.status(400).send('URL is required');
    }

    try {
        await logToDatabase('SYSTEM', 'INFO', 'Processing PDF generation request', null, null, {
            url: requestUrl,
            from,
            to,
            timestamp: new Date().toISOString()
        });

        const urlObj = new URL(requestUrl);
        
        // Fix URL if Grafana is on localhost - Docker can't access host's localhost directly
        if (urlObj.hostname === 'localhost' || urlObj.hostname === '127.0.0.1') {
            await logToDatabase('SYSTEM', 'INFO', 'Transforming localhost URL for Docker compatibility', null, null, {
                originalHostname: urlObj.hostname,
                newHostname: 'host.docker.internal',
                port: urlObj.port
            });
            urlObj.hostname = 'host.docker.internal';
        }

        if (from && !urlObj.searchParams.has('from')) {
            urlObj.searchParams.append('from', from);
        }
        if (to && !urlObj.searchParams.has('to')) {
            urlObj.searchParams.append('to', to);
        }

        const finalUrl = urlObj.toString();
        await logToDatabase('SYSTEM', 'INFO', 'Final URL prepared for PDF generation', null, null, { 
            finalUrl,
            hasFromParam: !!from,
            hasToParam: !!to
        });

        // Use the correct path for grafana_pdf.js
        const scriptPath = path.join(__dirname, '..', 'utils', 'grafana_pdf.js');
        // Pass admin credentials from config
        const script = fork(scriptPath, [finalUrl, `${config.grafana.user}:${config.grafana.password}`]);

        script.on('message', async (message) => {
            if (message.success) {
                const pdfPath = message.path;
                const dashboardTitle = message.dashboardTitle;
                const dashboardId = message.dashboardId;
                const pdfUrl = `${req.protocol}://${req.get('host')}/output/${path.basename(pdfPath)}`;
                
                await logToDatabase('SYSTEM', 'INFO', 'PDF generated successfully', null, null, {
                    pdfPath,
                    pdfUrl,
                    dashboardTitle,
                    dashboardId,
                    fileSize: message.fileSize || 0,
                    generationTime: new Date().toISOString()
                });
                
                res.json({ 
                    pdfUrl,
                    dashboardTitle,
                    dashboardId
                });
            } else {
                await logToDatabase('SYSTEM', 'ERROR', `PDF generation failed: ${message.error}`, null, null, {
                    originalUrl: requestUrl,
                    finalUrl
                });
                res.status(500).send(`Error generating PDF: ${message.error}`);
            }
        });

        script.on('error', async (error) => {
            await logToDatabase('SYSTEM', 'ERROR', 'PDF generation script error', null, null, {
                error: error.message,
                stack: error.stack,
                originalUrl: requestUrl
            });
            res.status(500).send(`Error generating PDF: ${error.message}`);
        });
    } catch (error) {
        await logToDatabase('SYSTEM', 'ERROR', 'Error processing PDF generation request', null, null, {
            error: error.message,
            stack: error.stack,
            originalUrl: requestUrl
        });
        res.status(500).send(`Error processing request: ${error.message}`);
    }
};

module.exports = {
    generatePdf,
}; 