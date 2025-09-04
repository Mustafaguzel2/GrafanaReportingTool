/**
 * Email validation utilities for multiple recipient support
 */

/**
 * Validates single email address format
 * @param {string} email - Email address to validate
 * @returns {boolean} True if email is valid
 */
export const isValidEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

/**
 * Custom validation function for multiple emails
 * Supports both single email and comma-separated multiple emails
 * @param {string} value - Email string to validate
 * @returns {boolean|string} True if valid, error message if invalid
 */
export const validateMultipleEmails = (value) => {
  if (!value || value.trim() === "") {
    return true; // Let required validation handle empty values
  }

  // Check if it contains comma (multiple emails)
  if (value.includes(',')) {
    const emails = value.split(',').map(email => email.trim()).filter(email => email.length > 0);
    
    // Check for empty emails after splitting
    if (emails.length === 0) {
      return "Please enter at least one email address";
    }
    
    // Validate each email
    for (const email of emails) {
      if (!isValidEmail(email)) {
        return `Invalid email address: ${email}`;
      }
    }
    return true;
  } else {
    // Single email validation
    return isValidEmail(value.trim()) || "Invalid email address";
  }
};

/**
 * Parse and clean multiple email addresses from a string
 * @param {string} emailString - Comma-separated email string
 * @returns {Array} Array of clean email addresses
 */
export const parseMultipleEmails = (emailString) => {
  if (!emailString || typeof emailString !== 'string') {
    return [];
  }

  if (emailString.includes(',')) {
    return emailString
      .split(',')
      .map(email => email.trim())
      .filter(email => email.length > 0 && isValidEmail(email));
  } else {
    const email = emailString.trim();
    return isValidEmail(email) ? [email] : [];
  }
};

/**
 * Count the number of valid email addresses in a string
 * @param {string} emailString - Email string to count
 * @returns {number} Number of valid emails
 */
export const countValidEmails = (emailString) => {
  return parseMultipleEmails(emailString).length;
};
