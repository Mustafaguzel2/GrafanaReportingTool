const { convertTimeRangeLabel } = require("../utils/timeRangeConverter");
const fetch = require("node-fetch");
const grafanaConfig = require("../config/config");
const { generateCsvExport } = require("../utils/grafana_csv");

const makeBase64 = (username, password) => {
  return Buffer.from(`${username}:${password}`).toString("base64");
};

const transformGrafanaResponse = (grafanaResponse) => {
  const results = [];

  Object.keys(grafanaResponse.results).forEach((resultKey) => {
    const result = grafanaResponse.results[resultKey];

    if (result.frames && result.frames.length > 0) {
      result.frames.forEach((frame) => {
        const { schema, data } = frame;
        const { fields } = schema;
        const { values } = data;

        const columns = fields.map((field) => ({
          name: field.name,
          type: field.type,
          typeInfo: field.typeInfo,
        }));

        const rows = [];
        if (values && values.length > 0 && values[0].length > 0) {
          const rowCount = values[0].length;

          for (let i = 0; i < rowCount; i++) {
            const row = {};
            columns.forEach((column, columnIndex) => {
              row[column.name] = values[columnIndex]
                ? values[columnIndex][i]
                : null;
            });
            rows.push(row);
          }
        }

        results.push({
          refId: schema.refId,
          columns: columns,
          rows: rows,
          meta: schema.meta,
        });
      });
    }
  });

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

    // Fetch dashboard information from Grafana
    console.log(`Fetching dashboard from: ${grafanaConfig.grafana.url}/api/dashboards/uid/${dashboardId}`);
    const dashboardResponse = await fetch(
      `${grafanaConfig.grafana.url}/api/dashboards/uid/${dashboardId}`,
      {
        headers: {
          Authorization: `Basic ${makeBase64(
            grafanaConfig.grafana.user,
            grafanaConfig.grafana.password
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

      return {
        ...target,
        datasource: datasource,
      };
    });

    const query = {
      queries: queries,
      range: {
        from: from,
        to: to,
      },
    };

    // Execute the query
    console.log('Executing query:', JSON.stringify(query, null, 2));
    const queryResponse = await fetch(
      `${grafanaConfig.grafana.url}/api/ds/query`,
      {
        method: "POST",
        body: JSON.stringify(query),
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${makeBase64(
            grafanaConfig.grafana.user,
            grafanaConfig.grafana.password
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
    const transformedData = transformGrafanaResponse(responseData);

    // Generate CSV export with dynamic filename
    const dashboardName =
      response.dashboard.title || `Dashboard_${dashboardId}`;
    const panelTitle = panel.title || `Panel_${panelId}`;
    const sanitizedDashboard = dashboardName.replace(/[^a-zA-Z0-9_-]/g, "_");
    const sanitizedPanel = panelTitle.replace(/[^a-zA-Z0-9_-]/g, "_");
    const baseFilename = `${sanitizedDashboard}_${sanitizedPanel}_${from}_${to}`;

    // CSV generation options - Using semicolon for better Excel compatibility
    const csvOptions = {
      delimiter: ";", // Semicolon is more Excel-friendly in many locales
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
