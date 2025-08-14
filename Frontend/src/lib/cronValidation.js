/**
 * Validates a cron expression
 * @param {string} cronExpression - The cron expression to validate
 * @returns {object} - Validation result with isValid and error properties
 */
export function validateCron(cronExpression) {
  if (!cronExpression || typeof cronExpression !== 'string') {
    return {
      isValid: false,
      error: 'Cron expression is required'
    };
  }

  // Trim whitespace
  const trimmed = cronExpression.trim();
  
  if (trimmed === '') {
    return {
      isValid: false,
      error: 'Cron expression cannot be empty'
    };
  }

  // Split by spaces
  const parts = trimmed.split(/\s+/);
  
  if (parts.length !== 5) {
    return {
      isValid: false,
      error: `Cron expression must have exactly 5 fields (minute hour day month day-of-week), got ${parts.length}`
    };
  }

  const fieldNames = ['minute', 'hour', 'day', 'month', 'day of week'];
  const fieldLimits = [
    { min: 0, max: 59 },   // minute
    { min: 0, max: 23 },   // hour
    { min: 1, max: 31 },   // day
    { min: 1, max: 12 },   // month
    { min: 0, max: 6 }     // day of week
  ];

  // Validate each field
  for (let i = 0; i < parts.length; i++) {
    const field = parts[i];
    const fieldName = fieldNames[i];
    const limits = fieldLimits[i];

    const fieldValidation = validateField(field, limits, fieldName);
    if (!fieldValidation.isValid) {
      return fieldValidation;
    }
  }

  return {
    isValid: true,
    error: null
  };
}

/**
 * Validates a specific cron field
 * @param {string} field - The field value to validate
 * @param {object} limits - The min/max limits for this field
 * @param {string} fieldName - The name of the field for error messages
 * @returns {object} - Validation result
 */
function validateField(field, limits, fieldName) {
  if (field === '*') {
    return { isValid: true, error: null };
  }

  // Handle lists (comma-separated values)
  const parts = field.split(',');
  
  for (const part of parts) {
    const rangeValidation = validateRange(part, limits, fieldName);
    if (!rangeValidation.isValid) {
      return rangeValidation;
    }
  }

  return { isValid: true, error: null };
}

/**
 * Validates a range expression (e.g., "1-5", "1/2", "1-10/2")
 * @param {string} range - The range expression
 * @param {object} limits - The min/max limits for this field
 * @param {string} fieldName - The name of the field for error messages
 * @returns {object} - Validation result
 */
function validateRange(range, limits, fieldName) {
  // Handle step values (e.g., "*/2", "1-10/2")
  const stepParts = range.split('/');
  if (stepParts.length > 2) {
    return {
      isValid: false,
      error: `Invalid ${fieldName} field: "${range}". Too many step separators.`
    };
  }

  const value = stepParts[0];
  const step = stepParts[1];

  // Validate step if present
  if (step !== undefined) {
    const stepNum = parseInt(step);
    if (isNaN(stepNum) || stepNum <= 0) {
      return {
        isValid: false,
        error: `Invalid step value in ${fieldName}: "${step}". Must be a positive integer.`
      };
    }
  }

  // Handle wildcard with step (e.g., "*/2")
  if (value === '*') {
    return { isValid: true, error: null };
  }

  // Handle single value
  if (!value.includes('-')) {
    const num = parseInt(value);
    if (isNaN(num)) {
      return {
        isValid: false,
        error: `Invalid ${fieldName} value: "${value}". Must be a number.`
      };
    }
    
    if (num < limits.min || num > limits.max) {
      return {
        isValid: false,
        error: `${fieldName} value ${num} is out of range. Must be between ${limits.min} and ${limits.max}.`
      };
    }
    
    return { isValid: true, error: null };
  }

  // Handle range (e.g., "1-5")
  const rangeParts = value.split('-');
  if (rangeParts.length !== 2) {
    return {
      isValid: false,
      error: `Invalid ${fieldName} range: "${value}". Must be in format "start-end".`
    };
  }

  const startNum = parseInt(rangeParts[0]);
  const endNum = parseInt(rangeParts[1]);
  
  if (isNaN(startNum) || isNaN(endNum)) {
    return {
      isValid: false,
      error: `Invalid ${fieldName} range: "${value}". Start and end must be numbers.`
    };
  }
  
  if (startNum >= endNum) {
    return {
      isValid: false,
      error: `Invalid ${fieldName} range: "${value}". Start value must be less than end value.`
    };
  }
  
  if (startNum < limits.min || endNum > limits.max) {
    return {
      isValid: false,
      error: `${fieldName} range ${startNum}-${endNum} is out of bounds. Must be between ${limits.min} and ${limits.max}.`
    };
  }
  
  return { isValid: true, error: null };
}

/**
 * Provides a human-readable description of a cron expression
 * @param {string} cronExpression - The cron expression
 * @returns {string} - Human-readable description
 */
export function describeCron(cronExpression) {
  const validation = validateCron(cronExpression);
  if (!validation.isValid) {
    return 'Invalid cron expression';
  }

  const parts = cronExpression.trim().split(/\s+/);
  const [minute, hour, day, month, dayOfWeek] = parts;

  let description = '';

  // Minute
  if (minute === '*') {
    description += 'Every minute';
  } else if (minute.includes('/')) {
    const step = minute.split('/')[1];
    description += `Every ${step} minute${step > 1 ? 's' : ''}`;
  } else if (minute !== '0') {
    description += `At minute ${minute}`;
  }

  // Hour
  if (hour === '*') {
    if (minute === '0') description += 'Every hour';
  } else if (hour.includes('-')) {
    const [start, end] = hour.split('-');
    description += ` from ${start}:00 to ${end}:00`;
  } else if (hour !== '0') {
    description += ` at ${hour}:00`;
  }

  // Day
  if (day !== '*') {
    if (day.includes('-')) {
      const [start, end] = day.split('-');
      description += ` from day ${start} to ${end}`;
    } else {
      description += ` on day ${day}`;
    }
  }

  // Month
  if (month !== '*') {
    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    if (month.includes('-')) {
      const [start, end] = month.split('-');
      description += ` from ${monthNames[start-1]} to ${monthNames[end-1]}`;
    } else {
      description += ` in ${monthNames[month-1]}`;
    }
  }

  // Day of week
  if (dayOfWeek !== '*') {
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    if (dayOfWeek.includes('-')) {
      const [start, end] = dayOfWeek.split('-');
      description += ` from ${dayNames[start]} to ${dayNames[end]}`;
    } else {
      description += ` on ${dayNames[dayOfWeek]}`;
    }
  }

  return description || 'Invalid cron expression';
}
