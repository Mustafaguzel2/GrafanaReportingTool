const fs = require('fs');
const path = require('path');

/**
 * Converts Grafana transformed data to CSV format
 * @param {Object} transformedData - The transformed Grafana response data
 * @param {Object} options - Configuration options for CSV generation
 * @returns {string} CSV formatted string
 */
const grafana_csv = (transformedData, options = {}) => {
  const {
    delimiter = ',',
    includeHeaders = true,
    dateFormat = 'ISO', // 'ISO', 'timestamp', 'locale'
    escapeQuotes = true,
    addMetadata = true,
    addBOM = true,
    dashboard = null,
    panel = null,
    timeRange = null
  } = options;

  if (!transformedData || !transformedData.data || !Array.isArray(transformedData.data)) {
    throw new Error('Invalid transformed data structure');
  }

  let csvContent = '';
  
  // Add UTF-8 BOM for Excel compatibility
  if (addBOM) {
    csvContent += '\ufeff'; // UTF-8 BOM
  }
  
  // Add Excel separator directive if using semicolon delimiter
  // This tells Excel to use semicolon as delimiter when opening the file
  if (delimiter === ';') {
    csvContent += 'sep=;\n';
  }
  
  // Add metadata as comments if requested
  if (addMetadata) {
    csvContent += `# Generated: ${getCurrentTimestamp()}\n`;
    
    if (dashboard && dashboard.title) {
      csvContent += `# Dashboard: ${dashboard.title}\n`;
    }
    
    if (panel && panel.title) {
      csvContent += `# Panel: ${panel.title}\n`;
    }
    
    if (timeRange && timeRange.from && timeRange.to) {
      csvContent += `# Time Range: ${timeRange.from} to ${timeRange.to}\n`;
    }
    
    csvContent += `#\n`;
  }

  // Process each data frame
  transformedData.data.forEach((frame, frameIndex) => {
    if (frameIndex > 0) {
      csvContent += '\n'; // Add separator between frames
    }

    if (addMetadata && frameIndex > 0) {
      csvContent += `# Frame ${frameIndex + 1} (RefId: ${frame.refId || 'Unknown'})\n`;
    }

    // Extract column information
    const columns = frame.columns || [];
    const rows = frame.rows || [];

    if (columns.length === 0) {
      csvContent += '# No columns found in this frame\n';
      return;
    }

    // Generate headers
    if (includeHeaders) {
      const headers = columns.map(col => {
        let header = col.name || 'Unknown';
        
        // Add Excel-friendly prefix for time fields to help Excel recognize them
        if (isTimeField(col)) {
          header = `[Date] ${header}`;
        }
        
        if (escapeQuotes) {
          header = escapeValue(header, delimiter);
        }
        return header;
      });
      csvContent += headers.join(delimiter) + '\n';
    }

    // Generate rows
    rows.forEach(row => {
      const values = columns.map(col => {
        let value = row[col.name];
        
        // Handle different data types
        if (value === null || value === undefined) {
          return '';
        }
        
        // Handle time/date fields with improved detection
        if (isTimeField(col)) {
          value = formatDate(value, dateFormat, col);
        }
        
        // Handle numbers
        if (typeof value === 'number') {
          // Check for special float values
          if (isNaN(value)) return 'NaN';
          if (!isFinite(value)) return value > 0 ? 'Infinity' : '-Infinity';
          value = value.toString();
        }
        
        // Handle booleans
        if (typeof value === 'boolean') {
          value = value.toString();
        }
        
        // Handle objects/arrays
        if (typeof value === 'object') {
          value = JSON.stringify(value);
        }
        
        // Ensure value is string and escape if needed
        value = String(value);
        if (escapeQuotes) {
          value = escapeValue(value, delimiter);
        }
        
        return value;
      });
      
      csvContent += values.join(delimiter) + '\n';
    });
  });

  return csvContent;
};

/**
 * Saves CSV content to a file in the output directory
 * @param {string} csvContent - The CSV content to save
 * @param {string} filename - The filename (without extension)
 * @param {string} outputDir - The output directory path
 * @param {string} delimiter - The delimiter used (for filename suffix)
 * @returns {string} The full path to the saved file
 */
const saveCsvFile = (csvContent, filename, outputDir = null, delimiter = ',') => {
  // Default output directory
  const defaultOutputDir = path.join(__dirname, '../../output');
  const finalOutputDir = outputDir || defaultOutputDir;
  
  // Ensure output directory exists
  if (!fs.existsSync(finalOutputDir)) {
    fs.mkdirSync(finalOutputDir, { recursive: true });
  }
  
  // Sanitize filename
  const sanitizedFilename = filename.replace(/[^a-zA-Z0-9_-]/g, '_');
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  
  // Add delimiter info to filename for clarity
  const delimiterSuffix = delimiter === ';' ? '_excel' : '';
  const fullFilename = `${sanitizedFilename}${delimiterSuffix}_${timestamp}.csv`;
  const filePath = path.join(finalOutputDir, fullFilename);
  
  // Write file with explicit UTF-8 encoding
  fs.writeFileSync(filePath, csvContent, { encoding: 'utf8' });
  
  return filePath;
};

/**
 * Generates a comprehensive CSV export from Grafana data and saves it to file
 * @param {Object} transformedData - The transformed Grafana response data
 * @param {string} filename - Base filename for the CSV file
 * @param {Object} options - Configuration options
 * @returns {Object} Result object with file path and metadata
 */
const generateCsvExport = (transformedData, filename = 'grafana_export', options = {}) => {
  try {
    const csvContent = grafana_csv(transformedData, options);
    const filePath = saveCsvFile(csvContent, filename, options.outputDir, options.delimiter);
    
    const stats = fs.statSync(filePath);
    
    return {
      success: true,
      filePath: filePath,
      filename: path.basename(filePath),
      size: stats.size,
      rows: transformedData.data ? transformedData.data.reduce((total, frame) => total + (frame.rows ? frame.rows.length : 0), 0) : 0,
      columns: transformedData.data && transformedData.data.length > 0 ? transformedData.data[0].columns?.length || 0 : 0,
      frames: transformedData.totalFrames || 0,
      generatedAt: getCurrentTimestamp()
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
};

/**
 * Helper function to escape CSV values
 * @param {string} value - The value to escape
 * @param {string} delimiter - The CSV delimiter
 * @returns {string} Escaped value
 */
const escapeValue = (value, delimiter) => {
  // Convert to string if not already
  const stringValue = String(value);
  
  // Check if value needs to be quoted
  const needsQuoting = stringValue.includes(delimiter) || 
                      stringValue.includes('\n') || 
                      stringValue.includes('\r') || 
                      stringValue.includes('"') ||
                      stringValue.includes(',') ||
                      stringValue.includes(';');
  
  if (needsQuoting) {
    return '"' + stringValue.replace(/"/g, '""') + '"';
  }
  return stringValue;
};

/**
 * Helper function to get current timestamp in the configured timezone
 * @returns {string} Formatted timestamp with timezone
 */
const getCurrentTimestamp = () => {
  const timezone = process.env.TIMEZONE || 'UTC';
  const formattedDate = new Date().toLocaleString('en-US', { 
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
  return `${formattedDate} (${timezone})`;
};

/**
 * Helper function to detect if a column is a time/date field
 * @param {Object} col - Column object with name, type, and typeInfo
 * @returns {boolean} True if the column is a time/date field
 */
const isTimeField = (col) => {
  // Check Grafana field type
  if (col.type === 'time') {
    return true;
  }
  
  // Check typeInfo for more specific time types
  if (col.typeInfo && col.typeInfo.frame) {
    const frameType = col.typeInfo.frame;
    if (frameType === 'time' || frameType === 'Time') {
      return true;
    }
  }
  
  // Check for common time field names
  const timeFieldNames = ['time', 'timestamp', 'date', 'datetime', 'created_at', 'updated_at', 'start_time', 'end_time'];
  const fieldName = col.name.toLowerCase();
  
  return timeFieldNames.some(timeName => fieldName.includes(timeName));
};

/**
 * Helper function to format dates with more options
 * @param {*} value - The date value to format
 * @param {string} format - The format type
 * @param {Object} col - Column information for context
 * @returns {string} Formatted date
 */
const formatDate = (value, format, col = null) => {
  let date;
  
  // Handle timestamp (milliseconds)
  if (typeof value === 'number') {
    // Check if it's already in seconds (Unix timestamp)
    if (value < 10000000000) { // Less than year 2286 in milliseconds
      date = new Date(value * 1000);
    } else {
      date = new Date(value);
    }
  } else if (typeof value === 'string') {
    date = new Date(value);
  } else {
    return String(value);
  }
  
  if (isNaN(date.getTime())) {
    return String(value);
  }
  
  switch (format) {
    case 'timestamp':
      return date.getTime().toString();
    case 'unix':
      return Math.floor(date.getTime() / 1000).toString();
    case 'locale':
      return date.toLocaleString();
    case 'date':
      return date.toLocaleDateString();
    case 'datetime':
      return date.toLocaleString();
    case 'excel':
      // Excel-friendly format: YYYY-MM-DD HH:MM:SS
      return date.toISOString().replace('T', ' ').replace(/\.\d{3}Z$/, '');
    case 'excel_date':
      // Excel-friendly date only: YYYY-MM-DD
      return date.toISOString().split('T')[0];
    case 'excel_time':
      // Excel-friendly time only: HH:MM:SS
      return date.toISOString().split('T')[1].replace(/\.\d{3}Z$/, '');
    case 'excel_serial':
      // Excel serial number format (days since 1900-01-01)
      const excelEpoch = new Date(1900, 0, 1);
      const daysDiff = (date.getTime() - excelEpoch.getTime()) / (1000 * 60 * 60 * 24);
      return daysDiff.toString();
    case 'ISO':
    default:
      return date.toISOString();
  }
};

module.exports = {
  grafana_csv,
  saveCsvFile,
  generateCsvExport,
  escapeValue,
  formatDate,
  isTimeField,
  getCurrentTimestamp
};