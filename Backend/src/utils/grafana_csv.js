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
    addMetadata = true
  } = options;

  if (!transformedData || !transformedData.data || !Array.isArray(transformedData.data)) {
    throw new Error('Invalid transformed data structure');
  }

  let csvContent = '';
  
  // Add metadata as comments if requested
  if (addMetadata) {
    csvContent += `# Generated: ${new Date().toISOString()}\n`;
    csvContent += `# Total Frames: ${transformedData.totalFrames}\n`;
    csvContent += `# Success: ${transformedData.success}\n`;
    csvContent += `#\n`;
  }

  // Process each data frame
  transformedData.data.forEach((frame, frameIndex) => {
    if (frameIndex > 0) {
      csvContent += '\n'; // Add separator between frames
    }

    // Add frame metadata
    if (addMetadata && transformedData.totalFrames > 1) {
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
        
        // Handle time/date fields
        if (col.type === 'time' || col.name.toLowerCase().includes('time') || col.name.toLowerCase().includes('date')) {
          value = formatDate(value, dateFormat);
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
 * @returns {string} The full path to the saved file
 */
const saveCsvFile = (csvContent, filename, outputDir = null) => {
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
  const fullFilename = `${sanitizedFilename}_${timestamp}.csv`;
  const filePath = path.join(finalOutputDir, fullFilename);
  
  // Write file
  fs.writeFileSync(filePath, csvContent, 'utf8');
  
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
    const filePath = saveCsvFile(csvContent, filename, options.outputDir);
    
    const stats = fs.statSync(filePath);
    
    return {
      success: true,
      filePath: filePath,
      filename: path.basename(filePath),
      size: stats.size,
      rows: transformedData.data ? transformedData.data.reduce((total, frame) => total + (frame.rows ? frame.rows.length : 0), 0) : 0,
      columns: transformedData.data && transformedData.data.length > 0 ? transformedData.data[0].columns?.length || 0 : 0,
      frames: transformedData.totalFrames || 0,
      generatedAt: new Date().toISOString()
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
  // If value contains delimiter, newlines, or quotes, wrap in quotes and escape internal quotes
  if (value.includes(delimiter) || value.includes('\n') || value.includes('\r') || value.includes('"')) {
    return '"' + value.replace(/"/g, '""') + '"';
  }
  return value;
};

/**
 * Helper function to format dates
 * @param {*} value - The date value to format
 * @param {string} format - The format type
 * @returns {string} Formatted date
 */
const formatDate = (value, format) => {
  let date;
  
  // Handle timestamp (milliseconds)
  if (typeof value === 'number') {
    date = new Date(value);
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
    case 'locale':
      return date.toLocaleString();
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
  formatDate
};