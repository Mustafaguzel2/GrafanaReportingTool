const { handleError } = require('./logger');

const validateJobData = (data) => {
  const errors = [];

  if (!data.dashboardId) errors.push("dashboardId is required");
  if (!data.companyName) errors.push("companyName is required");
  if (!data.dateRange) errors.push("dateRange is required");
  if (!data.cron) errors.push("cron is required");
  if (!data.deliveryMethod) errors.push("deliveryMethod is required");

  if (data.deliveryMethod && !["EMAIL", "SFTP"].includes(data.deliveryMethod)) {
    errors.push("deliveryMethod must be either EMAIL or SFTP");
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

  if (data.port && (isNaN(data.port) || data.port < 1 || data.port > 65535)) {
    errors.push("port must be a valid port number (1-65535)");
  }

  return errors;
};

module.exports = {
  handleError,
  validateJobData,
  validateEmailConfig,
  validateSftpConfig,
};
