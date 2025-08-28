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

  // Basic email validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (data.recipient && !emailRegex.test(data.recipient)) {
    errors.push("recipient must be a valid email address");
  }

  return errors;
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
};
