const { convertTimeRangeLabel, convertGrafanaTimeToUnixTimestamp } = require("../utils/timeRangeConverter");
const fetch = require("node-fetch");
const grafanaConfig = require("../config/config");
const { generateCsvExport } = require("../utils/grafana_csv");
const grafanaDiscovery = require("../utils/grafanaDiscovery");

const makeBase64 = (username, password) => {
  return Buffer.from(`${username}:${password}`).toString("base64");
};

/**
 * Pre-process SQL query to replace Grafana time macros with actual Unix timestamps
 * @param {string} sqlQuery - SQL query string that may contain $__timeFrom() and $__timeTo() macros
 * @param {string} fromTime - Grafana time string for start time (e.g., "now-1h")
 * @param {string} toTime - Grafana time string for end time (e.g., "now")
 * @returns {string} SQL query with macros replaced by Unix timestamps
 */
function preprocessSqlQuery(sqlQuery, fromTime, toTime) {
  if (!sqlQuery || typeof sqlQuery !== 'string') {
    return sqlQuery;
  }

  // Check if query contains any time macros - if not, return as-is
  const hasTimeMacros = /\$__time(From|To)(\(\)|\b)/.test(sqlQuery);
  if (!hasTimeMacros) {
    // No macros found, return query unchanged
    return sqlQuery;
  }

  // Convert Grafana time strings to Unix timestamps
  const fromTimestamp = convertGrafanaTimeToUnixTimestamp(fromTime);
  const toTimestamp = convertGrafanaTimeToUnixTimestamp(toTime);

  let processedQuery = sqlQuery;

  // First, handle macros wrapped in UNIX_TIMESTAMP() function
  // Pattern: UNIX_TIMESTAMP($__timeFrom()) or UNIX_TIMESTAMP($__timeTo())
  // Replace the entire expression with just the Unix timestamp (no wrapper needed)
  // \s matches any whitespace including \r\n, tabs, spaces, etc.
  
  // Pattern 1: UNIX_TIMESTAMP($__timeFrom()) - most common case
  const pattern1From = /UNIX_TIMESTAMP\s*\(\s*\$__timeFrom\s*\(\s*\)\s*\)/gi;
  const pattern1To = /UNIX_TIMESTAMP\s*\(\s*\$__timeTo\s*\(\s*\)\s*\)/gi;
  
  // Pattern 2: UNIX_TIMESTAMP($__timeFrom) - without inner parentheses
  const pattern2From = /UNIX_TIMESTAMP\s*\(\s*\$__timeFrom\b\s*\)/gi;
  const pattern2To = /UNIX_TIMESTAMP\s*\(\s*\$__timeTo\b\s*\)/gi;
  
  // Apply replacements
  const beforeReplace = processedQuery;
  processedQuery = processedQuery.replace(pattern1From, fromTimestamp.toString());
  processedQuery = processedQuery.replace(pattern1To, toTimestamp.toString());
  processedQuery = processedQuery.replace(pattern2From, fromTimestamp.toString());
  processedQuery = processedQuery.replace(pattern2To, toTimestamp.toString());
  
  // Debug: Log if replacement occurred
  if (beforeReplace !== processedQuery) {
    console.log('=== Macro Replacement Debug ===');
    console.log('Replacement occurred!');
    const matchesFrom = beforeReplace.match(pattern1From) || beforeReplace.match(pattern2From);
    const matchesTo = beforeReplace.match(pattern1To) || beforeReplace.match(pattern2To);
    if (matchesFrom) console.log('Found $__timeFrom() patterns:', matchesFrom.length);
    if (matchesTo) console.log('Found $__timeTo() patterns:', matchesTo.length);
  }

  // Then handle unwrapped macros (if any remain)
  // Pattern: $__timeFrom() or $__timeFrom
  processedQuery = processedQuery.replace(/\$__timeFrom\(\)/g, fromTimestamp.toString());
  processedQuery = processedQuery.replace(/\$__timeFrom\b/g, fromTimestamp.toString());

  // Pattern: $__timeTo() or $__timeTo
  processedQuery = processedQuery.replace(/\$__timeTo\(\)/g, toTimestamp.toString());
  processedQuery = processedQuery.replace(/\$__timeTo\b/g, toTimestamp.toString());

  return processedQuery;
}

const transformGrafanaResponse = (grafanaResponse) => {
  const results = [];

  console.log('=== transformGrafanaResponse Debug ===');
  console.log('Input response has results:', !!grafanaResponse.results);
  console.log('Results keys:', grafanaResponse.results ? Object.keys(grafanaResponse.results) : 'none');

  if (!grafanaResponse.results) {
    console.warn('No results object in Grafana response');
    return {
      success: true,
      data: results,
      totalFrames: 0,
    };
  }

  Object.keys(grafanaResponse.results).forEach((resultKey) => {
    const result = grafanaResponse.results[resultKey];
    console.log(`Processing result key: ${resultKey}`);
    console.log(`  Has frames: ${!!result.frames}`);
    console.log(`  Frames count: ${result.frames ? result.frames.length : 0}`);
    console.log(`  Error: ${result.error || 'none'}`);

    if (result.frames && result.frames.length > 0) {
      result.frames.forEach((frame, frameIdx) => {
        console.log(`  Frame ${frameIdx} structure:`, {
          hasSchema: !!frame.schema,
          hasData: !!frame.data,
          schemaKeys: frame.schema ? Object.keys(frame.schema) : [],
          dataKeys: frame.data ? Object.keys(frame.data) : []
        });

        const { schema, data } = frame;
        
        if (!schema) {
          console.warn(`  Frame ${frameIdx}: No schema found`);
          return;
        }
        
        if (!data) {
          console.warn(`  Frame ${frameIdx}: No data found`);
          return;
        }

        const { fields } = schema;
        const { values } = data;

        console.log(`  Frame ${frameIdx} details:`, {
          fieldsCount: fields ? fields.length : 0,
          hasValues: !!values,
          valuesType: Array.isArray(values) ? 'array' : typeof values,
          valuesLength: Array.isArray(values) ? values.length : 'N/A',
          firstValueLength: Array.isArray(values) && values[0] ? values[0].length : 'N/A'
        });

        if (!fields || !Array.isArray(fields)) {
          console.warn(`  Frame ${frameIdx}: No fields array in schema`);
          return;
        }

        const columns = fields.map((field) => ({
          name: field.name,
          type: field.type,
          typeInfo: field.typeInfo,
        }));

        console.log(`  Frame ${frameIdx} columns:`, columns.map(c => c.name));

        const rows = [];
        if (values && Array.isArray(values) && values.length > 0 && values[0] && values[0].length > 0) {
          const rowCount = values[0].length;
          console.log(`  Frame ${frameIdx}: Extracting ${rowCount} rows`);

          for (let i = 0; i < rowCount; i++) {
            const row = {};
            columns.forEach((column, columnIndex) => {
              row[column.name] = values[columnIndex]
                ? values[columnIndex][i]
                : null;
            });
            rows.push(row);
          }
        } else {
          console.warn(`  Frame ${frameIdx}: No valid values array. Values structure:`, {
            hasValues: !!values,
            isArray: Array.isArray(values),
            length: Array.isArray(values) ? values.length : 'N/A',
            firstElementLength: Array.isArray(values) && values[0] ? values[0].length : 'N/A'
          });
        }

        console.log(`  Frame ${frameIdx} result: ${rows.length} rows extracted`);

        results.push({
          refId: schema.refId,
          columns: columns,
          rows: rows,
          meta: schema.meta,
        });
      });
    } else {
      console.warn(`  Result ${resultKey}: No frames found`);
    }
  });

  console.log(`=== Transformation complete: ${results.length} frames ===`);

  return {
    success: true,
    data: results,
    totalFrames: results.length,
  };
};

const dataExtractor = async (dashboardId, panelId, from, to) => {
  try {
    console.log('DataExtractor called with:', { dashboardId, panelId, from, to });
    
    // Validate required parameters
    if (!dashboardId || !panelId || !from || !to) {
      throw new Error("Missing required parameters");
    }

    // Convert panelId to number if it's a string
    const numericPanelId = parseInt(panelId);
    if (isNaN(numericPanelId)) {
      throw new Error(`Invalid panel ID: ${panelId}. Panel ID must be a number.`);
    }

    // Use discovery service to find which Grafana instance contains this dashboard
    const discoveryResult = await grafanaDiscovery.findDashboard(dashboardId);
    
    if (!discoveryResult.found) {
      throw new Error(discoveryResult.error);
    }

    const { instance } = discoveryResult;
    console.log(`Dashboard found in ${instance.name} Grafana: ${instance.url}`);

    // Fetch dashboard information from the discovered Grafana instance
    console.log(`Fetching dashboard from: ${instance.url}/api/dashboards/uid/${dashboardId}`);
    const dashboardResponse = await fetch(
      `${instance.url}/api/dashboards/uid/${dashboardId}`,
      {
        headers: {
          Authorization: `Basic ${makeBase64(
            instance.user,
            instance.password
          )}`,
        },
      }
    );

    if (!dashboardResponse.ok) {
      const errorText = await dashboardResponse.text();
      console.error(`Dashboard fetch failed. Status: ${dashboardResponse.status}, Response: ${errorText}`);
      throw new Error(
        `Failed to fetch dashboard: ${dashboardResponse.statusText} (${dashboardResponse.status})`
      );
    }

    const response = await dashboardResponse.json();

    // Check if response has the expected structure
    if (!response || !response.dashboard) {
      throw new Error("Dashboard not found or invalid response structure");
    }

    // Check if dashboard has panels array
    if (
      !response.dashboard.panels ||
      !Array.isArray(response.dashboard.panels)
    ) {
      throw new Error("Dashboard panels not found or invalid structure");
    }

    const panel = response.dashboard.panels.find(
      (panel) => panel.id === numericPanelId
    );
    if (!panel) {
      console.error(`Panel not found. Dashboard panels:`, response.dashboard.panels.map(p => ({ id: p.id, title: p.title })));
      throw new Error(`Panel with ID ${numericPanelId} not found. Available panels: ${response.dashboard.panels.map(p => p.id).join(', ')}`);
    }

    // Handle panel targets - it's an array of query targets
    const targets = panel.targets;

    if (!targets || !Array.isArray(targets) || targets.length === 0) {
      throw new Error("Panel has no valid targets/queries");
    }

    // Build queries array from all targets
    const queries = targets.map((target) => {
      // Use the target's datasource if available, otherwise fall back to panel datasource
      const datasource = target.datasource || panel.datasource;

      // Pre-process SQL query to replace time macros if rawSql exists
      let processedTarget = { ...target, datasource: datasource };
      
      if (target.rawSql && typeof target.rawSql === 'string') {
        const originalSql = target.rawSql;
        const processedSql = preprocessSqlQuery(originalSql, from, to);
        
        // Log the preprocessing for debugging
        if (originalSql !== processedSql) {
          console.log('=== SQL Query Preprocessing ===');
          console.log('From time:', from, '-> Unix timestamp:', convertGrafanaTimeToUnixTimestamp(from));
          console.log('To time:', to, '-> Unix timestamp:', convertGrafanaTimeToUnixTimestamp(to));
          
          // Extract WHERE clause for better visibility
          const whereMatchOriginal = originalSql.match(/WHERE[\s\S]*?(?=GROUP BY|ORDER BY|LIMIT|$)/i);
          const whereMatchProcessed = processedSql.match(/WHERE[\s\S]*?(?=GROUP BY|ORDER BY|LIMIT|$)/i);
          
          if (whereMatchOriginal) {
            console.log('Original WHERE clause:', whereMatchOriginal[0].substring(0, 300));
          }
          if (whereMatchProcessed) {
            console.log('Processed WHERE clause:', whereMatchProcessed[0].substring(0, 300));
          }
        } else {
          console.log('=== SQL Query Preprocessing ===');
          console.log('No changes detected - query may not contain time macros or macros already replaced');
        }
        
        processedTarget.rawSql = processedSql;
      }

      return processedTarget;
    });

    const query = {
      queries: queries,
      range: {
        from: from,
        to: to,
      },
    };

    // Execute the query using the discovered instance
    console.log('Executing query:', JSON.stringify(query, null, 2));
    const queryResponse = await fetch(
      `${instance.url}/api/ds/query`,
      {
        method: "POST",
        body: JSON.stringify(query),
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${makeBase64(
            instance.user,
            instance.password
          )}`,
        },
      }
    );

    if (!queryResponse.ok) {
      const errorText = await queryResponse.text();
      console.error(`Query execution failed. Status: ${queryResponse.status}, Response: ${errorText}`);
      throw new Error(`Failed to execute query: ${queryResponse.statusText} (${queryResponse.status})`);
    }

    const responseData = await queryResponse.json();
    
    // Debug: Log raw Grafana API response structure
    console.log('=== Grafana Query Response Debug ===');
    console.log('Response keys:', Object.keys(responseData));
    console.log('Response structure:', JSON.stringify(responseData, null, 2).substring(0, 2000)); // First 2000 chars
    if (responseData.results) {
      console.log('Results keys:', Object.keys(responseData.results));
      Object.keys(responseData.results).forEach(key => {
        const result = responseData.results[key];
        console.log(`Result ${key}:`, {
          hasFrames: !!result.frames,
          framesCount: result.frames ? result.frames.length : 0,
          error: result.error || 'none'
        });
      });
    }
    
    const transformedData = transformGrafanaResponse(responseData);
    
    // Debug: Log transformed data structure
    console.log('=== Transformed Data Debug ===');
    console.log('Total frames:', transformedData.totalFrames);
    console.log('Data array length:', transformedData.data ? transformedData.data.length : 0);
    if (transformedData.data && transformedData.data.length > 0) {
      transformedData.data.forEach((frame, idx) => {
        console.log(`Frame ${idx}:`, {
          refId: frame.refId,
          columnsCount: frame.columns ? frame.columns.length : 0,
          rowsCount: frame.rows ? frame.rows.length : 0,
          columnNames: frame.columns ? frame.columns.map(c => c.name) : []
        });
      });
    }

    // Generate CSV export with dynamic filename
    const dashboardName =
      response.dashboard.title || `Dashboard_${dashboardId}`;
    const panelTitle = panel.title || `Panel_${panelId}`;
    const sanitizedDashboard = dashboardName.replace(/[^a-zA-Z0-9_-]/g, "_");
    const sanitizedPanel = panelTitle.replace(/[^a-zA-Z0-9_-]/g, "_");
    const baseFilename = `${sanitizedDashboard}_${sanitizedPanel}_${from}_${to}`;

    // CSV generation options - Using semicolon for Excel compatibility
    const csvOptions = {
      delimiter: ";", // Semicolon delimiter with sep= directive for Excel
      includeHeaders: true,
      dateFormat: "excel", // Options: 'ISO', 'timestamp', 'unix', 'locale', 'date', 'datetime', 'excel', 'excel_date', 'excel_time', 'excel_serial'
      escapeQuotes: true,
      addMetadata: true,
      addBOM: true,
      dashboard: {
        title: dashboardName,
        id: dashboardId,
      },
      panel: {
        title: panelTitle,
        id: panelId,
      },
      timeRange: {
        from: from,
        to: to,
      },
    };

    const csvResult = generateCsvExport(
      transformedData,
      baseFilename,
      csvOptions
    );

    if (!csvResult.success) {
      throw new Error("Failed to generate CSV");
    }

    // Remove debug logging
    console.log("CSV generated successfully:", csvResult.filename);

    // Return both the data and CSV file information
    return {
      success: true,
      data: transformedData.data,
      totalFrames: transformedData.totalFrames,
      csv: {
        filename: csvResult.filename,
        filePath: csvResult.filePath,
        downloadUrl: `/output/${csvResult.filename}`,
        size: csvResult.size,
        rows: csvResult.rows,
        columns: csvResult.columns,
        generatedAt: csvResult.generatedAt,
      },
      dashboard: {
        title: dashboardName,
        id: dashboardId,
      },
      panel: {
        title: panelTitle,
        id: panelId,
      },
      timeRange: {
        from: from,
        to: to,
      },
      grafanaInstance: {
        name: instance.name,
        url: instance.url,
      },
    };
  } catch (error) {
    console.error("Error in dataExtractor:", {
      message: error.message,
      stack: error.stack,
      dashboardId,
      panelId,
      from,
      to
    });
    throw error; // Re-throw the original error instead of a generic one
  }
};

module.exports = {
  dataExtractor,
};
