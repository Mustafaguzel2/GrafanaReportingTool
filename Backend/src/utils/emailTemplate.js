/**
 * Email Template Utility
 * Provides HTML templates for job completion notifications
 */

const { timezone } = require("../config/config");

class EmailTemplate {
  /**
   * Generate HTML email template for job completion
   * @param {Object} emailConfig - Email configuration from database
   * @param {Object} jobDetails - Job details for template variables
   * @param {string} logoBase64 - Base64 encoded logo (optional)
   * @returns {string} HTML email content
   */
  static generateJobCompletionEmail(emailConfig, jobDetails, logoBase64 = '') {
    const {
      companyName,
      dashboardId,
      dateRange,
      completionTime,
      fileSize,
      fileName,
      reportMode,
      rows,
      columns,
    } = jobDetails;

    const htmlBody = emailConfig.body || this.getDefaultBody();

    // Determine file type for template variables
    const isCSV = reportMode === 'CSV';
    const defaultFileName = isCSV ? "report.csv" : "report.pdf";
    const reportType = isCSV ? "CSV Report" : "PDF Report";

    // Replace template variables
    const processedBody = this.replaceTemplateVariables(htmlBody, {
      companyName,
      dashboardId,
      dateRange,
      completionTime: completionTime || new Date().toLocaleString(),
      fileSize: this.formatFileSize(fileSize),
      fileName: fileName || defaultFileName,
      reportMode: reportMode || 'PDF',
      reportType: reportType,
      rows: rows || 'N/A',
      columns: columns || 'N/A',
      dataInfo: isCSV && rows && columns ? `(${rows} rows, ${columns} columns)` : '',
    });

    return this.wrapInEmailTemplate(processedBody, emailConfig.subject, logoBase64);
  }

  /**
   * Get default email body template
   * @returns {string} Default email body
   */
  static getDefaultBody() {
    return `
      <p>Hello,</p>
      <p>Your scheduled {{reportType}} for <strong>{{companyName}}</strong> has been generated successfully.</p>
      <p><strong>Report Details:</strong></p>
      <ul>
        <li><strong>Dashboard ID:</strong> {{dashboardId}}</li>
        <li><strong>Date Range:</strong> {{dateRange}}</li>
        <li><strong>Report Type:</strong> {{reportMode}}</li>
        <li><strong>Generated:</strong> {{completionTime}}</li>
        <li><strong>File Size:</strong> {{fileSize}}</li>
        <li><strong>Data Summary:</strong> {{dataInfo}}</li>
      </ul>
      <p>The {{reportMode}} report is attached to this email.</p>
    `;
  }

  /**
   * Replace template variables in the email body
   * @param {string} body - Email body with template variables
   * @param {Object} variables - Variables to replace
   * @returns {string} Processed email body
   */
  static replaceTemplateVariables(body, variables) {
    let processedBody = body;
    
    // Add dashboard title to available variables
    const allVariables = {
      ...variables,
      dashboardTitle: variables.dashboardTitle || variables.dashboardId || 'Dashboard'
    };
    
    // Replace all template variables
    Object.entries(allVariables).forEach(([key, value]) => {
      const placeholder = `{{${key}}}`;
      processedBody = processedBody.replace(
        new RegExp(placeholder, "g"),
        value || ""
      );
    });

    return processedBody;
  }

  /**
   * Wrap email body in a complete HTML template
   * @param {string} body - Email body content
   * @param {string} subject - Email subject
   * @param {string} logoBase64 - Base64 encoded logo (optional)
   * @returns {string} Complete HTML email
   */
  static wrapInEmailTemplate(body, subject, logoBase64 = '') {
    return `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${subject}</title>
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
            background-color: #f8f9fa;
          }
          .email-container {
            background-color: #ffffff;
            border-radius: 8px;
            padding: 30px;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
          }
          .header {
            border-bottom: 2px solid #ff0000;
            align-items: center;
            justify-content: center;
            padding-bottom: 20px;
            margin-bottom: 30px;
            text-align: center;
          }
          .content {
            margin-bottom: 30px;
          }
          .footer {
            border-top: 1px solid #e9ecef;
            padding-top: 20px;
            color: #6c757d;
            font-size: 14px;
          }
          .success-badge {
            display: inline-block;
            background-color: #28a745;
            color: white;
            padding: 4px 12px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: 600;
            margin-bottom: 20px;
          }
          .details-box {
            background-color: #f8f9fa;
            border: 1px solid #e9ecef;
            border-radius: 6px;
            padding: 20px;
            margin: 20px 0;
          }
          .details-box ul {
            margin: 0;
            padding-left: 20px;
          }
          .details-box li {
            margin-bottom: 8px;
          }
          .attachment-info {
            background-color: #e3f2fd;
            border: 1px solid #bbdefb;
            border-radius: 6px;
            padding: 15px;
            margin: 20px 0;
          }
          .attachment-info strong {
            color: #1976d2;
          }
        </style>
      </head>
      <body>
        <div class="email-container">
          <div class="header">
            ${logoBase64 ? `<img src="data:image/png;base64,${logoBase64}" alt="Company Logo" style="max-width: 150px; height: auto; margin-bottom: 20px;">` : ''}
          </div>
          
          <div class="content">
            ${body}
          </div>
          
          <div class="attachment-info">
            <strong>📎 Attachment:</strong> report has been attached to this email.
          </div>
          
          <div class="footer">
            <p>Generated on: ${new Date().toLocaleString(undefined, {
              timeZone: timezone,
            })}</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * Generate error notification email
   * @param {Object} emailConfig - Email configuration
   * @param {Object} jobDetails - Job details
   * @param {string} errorMessage - Error message
   * @param {string} logoBase64 - Base64 encoded logo (optional)
   * @returns {string} HTML email content
   */
  static generateErrorEmail(emailConfig, jobDetails, errorMessage, logoBase64 = '') {
    const { companyName, dashboardId, dateRange, errorTime } = jobDetails;

    const errorBody = `
      <p>Hello,</p>
      <p>Unfortunately, there was an error generating your scheduled report for <strong>${companyName}</strong>.</p>
      
      <div class="details-box">
        <strong>Job Details:</strong>
        <ul>
          <li><strong>Dashboard ID:</strong> ${dashboardId}</li>
          <li><strong>Date Range:</strong> ${dateRange}</li>
          <li><strong>Error Time:</strong> ${
            errorTime || new Date().toLocaleString()
          }</li>
        </ul>
      </div>
      
      <div class="details-box">
        <strong>Error Details:</strong>
        <p style="color: #dc3545; background-color: #f8d7da; padding: 10px; border-radius: 4px; border: 1px solid #f5c6cb;">
          ${errorMessage}
        </p>
      </div>
      
      <p>The system will automatically retry this job according to the configured retry policy.</p>
      <p>If this issue persists, please contact your system administrator.</p>
      <p>Best regards,<br>Grafana PDF Exporter</p>
    `;

    return this.wrapInEmailTemplate(errorBody, "Report Generation Failed", logoBase64);
  }

  /**
   * Format file size in human readable format
   * @param {number} bytes - File size in bytes
   * @returns {string} Formatted file size
   */
  static formatFileSize(bytes) {
    if (!bytes) return "Unknown";

    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return Math.round((bytes / Math.pow(1024, i)) * 100) / 100 + " " + sizes[i];
  }

  /**
   * Generate plain text version of email
   * @param {string} htmlContent - HTML email content
   * @returns {string} Plain text version
   */
  static generatePlainText(htmlContent) {
    // Simple HTML to text conversion
    return htmlContent
      .replace(/<[^>]*>/g, "") // Remove HTML tags
      .replace(/&nbsp;/g, " ") // Replace &nbsp; with space
      .replace(/&amp;/g, "&") // Replace &amp; with &
      .replace(/&lt;/g, "<") // Replace &lt; with <
      .replace(/&gt;/g, ">") // Replace &gt; with >
      .replace(/\s+/g, " ") // Replace multiple spaces with single space
      .trim();
  }
}

module.exports = EmailTemplate;
