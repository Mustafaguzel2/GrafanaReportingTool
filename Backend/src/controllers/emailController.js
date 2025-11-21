const nodemailer = require('nodemailer');
const fs = require('fs');
const path = require('path');
const config = require('../config/config');
const EmailTemplate = require('../utils/emailTemplate');
const { logToDatabase } = require('../utils/logger');

/**
 * Email Controller
 * Handles email sending functionality for job completion notifications
 */
class EmailController {
  constructor() {
    this.transporter = null;
    this.maxRetries = 3;
    this.retryDelay = 10000; // 5 seconds
  }

  /**
   * Initialize email transporter
   * @returns {Promise<void>}
   */
  async initializeTransporter() {
    try {
      // Validate email configuration
      this.validateEmailConfig();

      // Create transporter configuration
      const transporterConfig = {
        host: config.smtp.host,
        port: config.smtp.port,
        secure: config.smtp.port === 465, // true for 465, false for other ports
        // Additional options for better compatibility
        tls: {
          rejectUnauthorized: false // Allow self-signed certificates
        },
        // Connection pool settings
        pool: true,
        maxConnections: 1,
        maxMessages: 10
      };

      // Only add auth if both user and pass are provided and not empty
      if (config.smtp.user && config.smtp.pass && config.smtp.user.trim() !== '' && config.smtp.pass.trim() !== '') {
        transporterConfig.auth = {
          user: config.smtp.user,
          pass: config.smtp.pass
        };
      }

      this.transporter = nodemailer.createTransport(transporterConfig);

      // Verify connection
      await this.transporter.verify();
      await logToDatabase('SYSTEM', 'INFO', 'Email transporter initialized successfully', null, null, {
        host: config.smtp.host,
        port: config.smtp.port,
        user: config.smtp.user || 'No authentication',
        auth: config.smtp.user && config.smtp.pass ? 'Enabled' : 'Disabled'
      });

    } catch (error) {
      await logToDatabase('SYSTEM', 'ERROR', `Failed to initialize email transporter: ${error.message}`, null, null, {
        stack: error.stack
      });
      throw error;
    }
  }

  /**
   * Validate email configuration
   * @throws {Error} If configuration is invalid
   */
  validateEmailConfig() {
    const requiredFields = ['host', 'port', 'from'];
    
    for (const field of requiredFields) {
      if (!config.smtp[field]) {
        throw new Error(`Missing required email configuration: ${field}`);
      }
    }

    // Validate port number
    if (isNaN(config.smtp.port) || config.smtp.port < 1 || config.smtp.port > 65535) {
      throw new Error(`Invalid SMTP port: ${config.smtp.port}`);
    }

    // Warn if no authentication is configured
    if (!config.smtp.user || !config.smtp.pass || config.smtp.user.trim() === '' || config.smtp.pass.trim() === '') {
      console.warn('SMTP authentication not configured. Using unauthenticated connection.');
    }
  }

  /**
   * Send job completion email with PDF or CSV attachment
   * @param {Object} emailConfig - Email configuration from database
   * @param {string} filePath - Path to the attachment file
   * @param {Object} jobDetails - Job details for template variables
   * @returns {Promise<Object>} Email sending result
   */
  async sendJobCompletionEmail(emailConfig, filePath, jobDetails) {
    try {
      // Ensure transporter is initialized
      if (!this.transporter) {
        await this.initializeTransporter();
      }

      // Validate file exists
      if (!fs.existsSync(filePath)) {
        throw new Error(`Report file not found: ${filePath}`);
      }

      // Determine content type based on file extension or report mode
      const isCSV = jobDetails.reportMode === 'CSV' || filePath.toLowerCase().endsWith('.csv');
      const contentType = isCSV ? 'text/csv' : 'application/pdf';
      const fileType = isCSV ? 'CSV' : 'PDF';

      // Read logo file for embedding in email
      const logoPath = path.join(__dirname, '..', 'public', 'images', 'Reporting_A1_logo.png');
      let logoBase64 = '';
      if (fs.existsSync(logoPath)) {
        logoBase64 = fs.readFileSync(logoPath, { encoding: 'base64' });
      }

      // Parse multiple recipients from the recipient field (comma-separated)
      const recipients = this.parseMultipleRecipients(emailConfig.recipient);

      // Generate email content
      const htmlContent = EmailTemplate.generateJobCompletionEmail(emailConfig, jobDetails, logoBase64);
      const plainTextContent = EmailTemplate.generatePlainText(htmlContent);

      // Prepare email options
      const mailOptions = {
        from: config.smtp.from,
        to: recipients, // Nodemailer accepts array or comma-separated string
        subject: emailConfig.subject,
        text: plainTextContent,
        html: htmlContent,
        attachments: [{
          filename: this.generateAttachmentFilename(jobDetails),
          path: filePath,
          contentType: contentType
        }]
      };

      // Send email with retry logic
      const result = await this.sendEmailWithRetry(mailOptions, jobDetails.jobId);

      await logToDatabase(jobDetails.jobId, 'INFO', `${fileType} email sent successfully to multiple recipients`, null, null, {
        recipients: recipients.join(', '),
        recipientCount: recipients.length,
        subject: emailConfig.subject,
        filePath: filePath,
        messageId: result.messageId,
        reportMode: jobDetails.reportMode,
        fileType: fileType
      });

      return {
        success: true,
        messageId: result.messageId,
        recipients: recipients.join(', '),
        recipientCount: recipients.length
      };

    } catch (error) {
      await logToDatabase(jobDetails.jobId, 'ERROR', `Failed to send email: ${error.message}`, null, null, {
        recipient: emailConfig.recipient,
        filePath: filePath,
        reportMode: jobDetails.reportMode,
        stack: error.stack
      });
      throw error;
    }
  }

  /**
   * Send error notification email
   * @param {Object} emailConfig - Email configuration
   * @param {Object} jobDetails - Job details
   * @param {string} errorMessage - Error message
   * @returns {Promise<Object>} Email sending result
   */
  async sendErrorNotificationEmail(emailConfig, jobDetails, errorMessage) {
    try {
      // Ensure transporter is initialized
      if (!this.transporter) {
        await this.initializeTransporter();
      }

      // Read logo file for embedding in email
      const logoPath = path.join(__dirname, '..', 'public', 'images', 'Reporting_A1_logo.png');
      let logoBase64 = '';
      if (fs.existsSync(logoPath)) {
        logoBase64 = fs.readFileSync(logoPath, { encoding: 'base64' });
      }

      // Parse multiple recipients from the recipient field (comma-separated)
      const recipients = this.parseMultipleRecipients(emailConfig.recipient);

      // Generate error email content
      const htmlContent = EmailTemplate.generateErrorEmail(emailConfig, jobDetails, errorMessage, logoBase64);
      const plainTextContent = EmailTemplate.generatePlainText(htmlContent);

      // Prepare email options
      const mailOptions = {
        from: config.smtp.from,
        to: recipients, // Nodemailer accepts array or comma-separated string
        subject: 'Report Generation Failed - ' + emailConfig.subject,
        text: plainTextContent,
        html: htmlContent
      };

      // Send email with retry logic
      const result = await this.sendEmailWithRetry(mailOptions, jobDetails.jobId);

      await logToDatabase(jobDetails.jobId, 'INFO', 'Error notification email sent to multiple recipients', null, null, {
        recipients: recipients.join(', '),
        recipientCount: recipients.length,
        messageId: result.messageId
      });

      return {
        success: true,
        messageId: result.messageId,
        recipients: recipients.join(', '),
        recipientCount: recipients.length
      };

    } catch (error) {
      await logToDatabase(jobDetails.jobId, 'ERROR', `Failed to send error notification email: ${error.message}`, null, null, {
        recipient: emailConfig.recipient,
        stack: error.stack
      });
      throw error;
    }
  }

  /**
   * Send email with retry logic
   * @param {Object} mailOptions - Nodemailer mail options
   * @param {string} jobId - Job ID for logging
   * @returns {Promise<Object>} Email sending result
   */
  async sendEmailWithRetry(mailOptions, jobId) {
    let lastError;

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        await logToDatabase(jobId, 'INFO', `Sending email attempt ${attempt}/${this.maxRetries}`, null, null, {
          recipient: mailOptions.to,
          subject: mailOptions.subject
        });

        const result = await this.transporter.sendMail(mailOptions);
        
        await logToDatabase(jobId, 'INFO', `Email sent successfully on attempt ${attempt}`, null, null, {
          messageId: result.messageId
        });

        return result;

      } catch (error) {
        lastError = error;
        
        await logToDatabase(jobId, 'WARNING', `Email attempt ${attempt} failed: ${error.message}`, null, null, {
          attempt,
          maxRetries: this.maxRetries,
          willRetry: attempt < this.maxRetries
        });

        // Wait before retry (except on last attempt)
        if (attempt < this.maxRetries) {
          await this.sleep(this.retryDelay * attempt); // Exponential backoff
        }
      }
    }

    // All retries failed
    throw new Error(`Email sending failed after ${this.maxRetries} attempts. Last error: ${lastError.message}`);
  }

  /**
   * Generate attachment filename
   * @param {Object} jobDetails - Job details
   * @returns {string} Generated filename
   */
  generateAttachmentFilename(jobDetails) {
    const { companyName, dashboardId, dashboardTitle, dateRange, fileName, reportMode } = jobDetails;
    const date = new Date().toISOString().split('T')[0];
    const sanitizedCompany = companyName.replace(/[^a-zA-Z0-9]/g, '_');
    const sanitizedRange = dateRange.replace(/[^a-zA-Z0-9]/g, '_');
    
    // Determine file extension based on report mode
    const fileExtension = reportMode === 'CSV' ? '.csv' : '.pdf';
    
    // If we already have a fileName, use it
    if (fileName && fileName.includes('.')) {
      return fileName;
    }
    
    // Use dashboard title if available
    if (dashboardTitle) {
      const sanitizedTitle = dashboardTitle.replace(/[^a-zA-Z0-9\s]/g, '_').replace(/\s+/g, '_');
      return `${sanitizedTitle}_${sanitizedCompany}_${sanitizedRange}_${date}${fileExtension}`;
    }
    
    // If we have a fileName that contains the dashboard title, use it
    if (fileName && !fileName.includes('Dashboard_') && !fileName.includes('default_dashboard')) {
      // Extract dashboard title from the filename (remove extension and time range)
      const baseFileName = fileName.replace(/\.(pdf|csv)$/, '');
      const parts = baseFileName.split('_');
      if (parts.length > 1) {
        // Remove the last part (time range) and use the rest as dashboard title
        const dashboardTitleFromFile = parts.slice(0, -1).join('_');
        return `${dashboardTitleFromFile}_${sanitizedCompany}_${sanitizedRange}_${date}${fileExtension}`;
      }
    }
    
    // Fallback to original format
    return `report_${sanitizedCompany}_${dashboardId}_${sanitizedRange}_${date}${fileExtension}`;
  }

  /**
   * Sleep utility function
   * @param {number} ms - Milliseconds to sleep
   * @returns {Promise<void>}
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Test email configuration
   * @param {string} testRecipient - Test recipient email
   * @returns {Promise<Object>} Test result
   */
  async testEmailConfiguration(testRecipient) {
    try {
      await this.initializeTransporter();

      const testMailOptions = {
        from: config.smtp.from,
        to: testRecipient,
        subject: 'Grafana PDF Exporter - Test Email',
        text: 'This is a test email from the Grafana PDF Exporter system.',
        html: `
          <h2>Test Email</h2>
          <p>This is a test email from the <strong>Grafana PDF Exporter</strong> system.</p>
          <p>If you received this email, your email configuration is working correctly.</p>
          <p>Sent at: ${new Date().toLocaleString()}</p>
        `
      };

      const result = await this.transporter.sendMail(testMailOptions);

      await logToDatabase('SYSTEM', 'INFO', 'Email configuration test successful', null, null, {
        testRecipient,
        messageId: result.messageId
      });

      return {
        success: true,
        messageId: result.messageId,
        message: 'Test email sent successfully'
      };

    } catch (error) {
      await logToDatabase('SYSTEM', 'ERROR', `Email configuration test failed: ${error.message}`, null, null, {
        testRecipient,
        stack: error.stack
      });

      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Get email configuration status
   * @returns {Object} Configuration status
   */
  getConfigurationStatus() {
    const status = {
      configured: false,
      missingFields: [],
      smtpHost: config.smtp.host || null,
      smtpPort: config.smtp.port || null,
      smtpUser: config.smtp.user ? '***' : null,
      fromEmail: config.smtp.from || null
    };

    const requiredFields = ['host', 'port', 'user', 'pass', 'from'];
    
    for (const field of requiredFields) {
      if (!config.smtp[field]) {
        status.missingFields.push(field);
      }
    }

    status.configured = status.missingFields.length === 0;
    return status;
  }

  /**
   * Parse multiple recipients from a comma-separated string
   * @param {string} recipientString - String containing recipient emails (e.g., "email1@domain.com, email2@domain.com")
   * @returns {Array} Always returns array of valid email addresses
   */
  parseMultipleRecipients(recipientString) {
    if (!recipientString || typeof recipientString !== 'string') {
      throw new Error('Recipient string is required and must be a string');
    }

    let emails = [];

    // Check if string contains comma (multiple recipients)
    if (recipientString.includes(',')) {
      // Split by comma and clean up
      emails = recipientString
        .split(',')
        .map(email => email.trim())
        .filter(email => email.length > 0)
        .filter(email => this.isValidEmail(email));
    } else {
      // Single recipient - validate and add to array
      const email = recipientString.trim();
      if (this.isValidEmail(email)) {
        emails = [email];
      }
    }

    // Always ensure we have at least one valid email
    if (emails.length === 0) {
      throw new Error(`No valid email addresses found in: ${recipientString}`);
    }

    return emails;
  }

  /**
   * Validate email address format
   * @param {string} email - Email address to validate
   * @returns {boolean} True if email is valid
   */
  isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * Close email transporter
   * @returns {Promise<void>}
   */
  async closeTransporter() {
    if (this.transporter) {
      await this.transporter.close();
      this.transporter = null;
      await logToDatabase('SYSTEM', 'INFO', 'Email transporter closed', null, null, null);
    }
  }
}

module.exports = EmailController;



