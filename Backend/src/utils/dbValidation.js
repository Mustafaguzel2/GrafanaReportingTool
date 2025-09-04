const { handleError } = require("./logger");

const validateJobData = (data, isUpdate = false) => {
  const errors = [];

  // For updates, only validate fields that are provided
  if (!isUpdate) {
    if (!data.dashboardId) errors.push("dashboardId is required");
    if (!data.companyName) errors.push("companyName is required");
    if (!data.dateRange) errors.push("dateRange is required");
    if (!data.cron) errors.push("cron is required");
    if (!data.deliveryMethod) errors.push("deliveryMethod is required");
    if (!data.reportMode) errors.push("reportMode is required");
    if (data.reportMode === "CSV" && !data.panelId)
      errors.push("panelId is required");
    if (data.deliveryMethod === "EMAIL" && !data.emailConfig)
      errors.push("emailConfig is required");
    if (data.deliveryMethod === "SFTP" && !data.sftpConfig)
      errors.push("sftpConfig is required");
  } else {
    // For updates, only validate if the field is provided
    if (data.dashboardId !== undefined && !data.dashboardId)
      errors.push("dashboardId cannot be empty");
    if (data.companyName !== undefined && !data.companyName)
      errors.push("companyName cannot be empty");
    if (data.dateRange !== undefined && !data.dateRange)
      errors.push("dateRange cannot be empty");
    if (data.cron !== undefined && !data.cron)
      errors.push("cron cannot be empty");
    if (data.deliveryMethod !== undefined && !data.deliveryMethod)
      errors.push("deliveryMethod cannot be empty");

    // Fix: Check for uppercase values and validate configs properly
    if (data.deliveryMethod === "EMAIL" && data.emailConfig) {
      // Only validate if emailConfig has meaningful data
      const hasEmailData = Object.values(data.emailConfig).some(
        (val) => val && val.trim() !== ""
      );
      if (hasEmailData) {
        const emailErrors = validateEmailConfig(data.emailConfig);
        errors.push(...emailErrors);
      }
    }
    if (data.deliveryMethod === "SFTP" && data.sftpConfig) {
      // Only validate if sftpConfig has meaningful data
      const hasSftpData = Object.values(data.sftpConfig).some(
        (val) => val && val.toString().trim() !== ""
      );
      if (hasSftpData) {
        const sftpErrors = validateSftpConfig(data.sftpConfig);
        errors.push(...sftpErrors);
      }
    }
  }

  // Handle both uppercase and lowercase deliveryMethod values
  if (data.deliveryMethod) {
    const normalizedDeliveryMethod = data.deliveryMethod.toUpperCase();
    if (!["EMAIL", "SFTP"].includes(normalizedDeliveryMethod)) {
      errors.push("deliveryMethod must be either EMAIL or SFTP");
    }
  }

  if (data.reportMode) {
    const normalizedReportMode = data.reportMode.toUpperCase();
    if (!["PDF", "CSV"].includes(normalizedReportMode)) {
      errors.push("reportMode must be either PDF or CSV");
    }
  }

  return errors;
};

const validateEmailConfig = (data) => {
  const errors = [];

  if (!data.recipient) errors.push("recipient is required");
  if (!data.subject) errors.push("subject is required");
  if (!data.body) errors.push("body is required");

  // Validate email recipient(s) - supports both single and multiple emails
  if (data.recipient) {
    const result = validateMultipleEmailsFormat(data.recipient);
    if (result !== true) {
      errors.push(result);
    }
  }

  return errors;
};

/**
 * Validate email recipient format (single or multiple comma-separated emails)
 * @param {string} recipientString - Email string to validate
 * @returns {boolean|string} True if valid, error message if invalid
 */
const validateMultipleEmailsFormat = (recipientString) => {
  if (!recipientString || typeof recipientString !== 'string') {
    return "recipient must be a string";
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  
  // Check if it contains comma (multiple emails)
  if (recipientString.includes(',')) {
    const emails = recipientString.split(',').map(email => email.trim()).filter(email => email.length > 0);
    
    // Check for empty emails after splitting
    if (emails.length === 0) {
      return "Please provide at least one valid email address";
    }
    
    // Validate each email
    for (const email of emails) {
      if (!emailRegex.test(email)) {
        return `Invalid email address: ${email}`;
      }
    }
    return true;
  } else {
    // Single email validation
    const email = recipientString.trim();
    return emailRegex.test(email) || "recipient must be a valid email address";
  }
};

const validateSftpConfig = (data) => {
  const errors = [];

  if (!data.host) errors.push("host is required");
  if (!data.port) errors.push("port is required");
  if (!data.username) errors.push("username is required");
  if (!data.password) errors.push("password is required");
  if (!data.path) errors.push("path is required");

  if (data.port) {
    const portNum = parseInt(data.port);
    if (isNaN(portNum) || portNum < 1 || portNum > 65535) {
      errors.push("port must be a valid port number (1-65535)");
    }
  }

  return errors;
};

module.exports = {
  handleError,
  validateJobData,
  validateEmailConfig,
  validateSftpConfig,
  validateMultipleEmailsFormat,
};
