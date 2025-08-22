const { logToDatabase } = require('./logger');

// Time range label to value mapping with from/to pairs
const timeRangeMapping = {
  // Quick ranges (simple from/to)
  "Last 5 minutes": { from: "now-5m", to: "now" },
  "Last 15 minutes": { from: "now-15m", to: "now" },
  "Last 30 minutes": { from: "now-30m", to: "now" },
  "Last 1 hour": { from: "now-1h", to: "now" },
  "Last 3 hours": { from: "now-3h", to: "now" },
  "Last 6 hours": { from: "now-6h", to: "now" },
  "Last 12 hours": { from: "now-12h", to: "now" },
  "Last 24 hours": { from: "now-24h", to: "now" },
  "Last 2 days": { from: "now-2d", to: "now" },
  "Last 7 days": { from: "now-7d", to: "now" },
  "Last 30 days": { from: "now-30d", to: "now" },
  "Last 90 days": { from: "now-90d", to: "now" },
  "Last 6 months": { from: "now-6M", to: "now" },
  "Last 1 year": { from: "now-1y", to: "now" },
  "Last 2 years": { from: "now-2y", to: "now" },
  "Last 5 years": { from: "now-5y", to: "now" },
  
  // Relative ranges (exact Grafana format)
  "Yesterday": { from: "now-1d/d", to: "now-1d/d" },
  "Day before yesterday": { from: "now-2d/d", to: "now-2d/d" },
  "This day last week": { from: "now-7d/d", to: "now-7d/d" },
  "Previous week": { from: "now-1w/w", to: "now-1w" },
  "Previous month": { from: "now-1M/M", to: "now-1M/M" },
  "Previous fiscal quarter": { from: "now-1Q/fQ", to: "now-1Q/fQ" },
  "Previous year": { from: "now-1y/y", to: "now-1y/y" },
  "Previous fiscal year": { from: "now-1y/fy", to: "now-1y/fy" },
  
  // Current ranges (exact Grafana format)
  "Today": { from: "now/d", to: "now/d" },
  "Today so far": { from: "now/d", to: "now" },
  "This week": { from: "now/w", to: "now/w" },
  "This week so far": { from: "now/w", to: "now" },
  "This month": { from: "now/M", to: "now/M" },
  "This month so far": { from: "now/M", to: "now" },
  "This year": { from: "now/y", to: "now/y" },
  "This year so far": { from: "now/y", to: "now" },
  "This fiscal quarter": { from: "now/fQ", to: "now/fQ" },
  "This fiscal quarter so far": { from: "now/fQ", to: "now" },
  "This fiscal year": { from: "now/fy", to: "now/fy" },
  "This fiscal year so far": { from: "now/fy", to: "now" }
};

/**
 * Convert time range label or value to Grafana-compatible from/to values
 * @param {string} timeRange - The time range label (e.g., "Last 6 hours") or value (e.g., "6h")
 * @returns {object} - Object with from and to properties (e.g., { from: "now-6h", to: "now" })
 */
async function convertTimeRangeLabel(timeRange) {
  if (!timeRange) {
    await logToDatabase('SYSTEM', 'WARNING', 'No time range provided, using default fallback', null, null, {
      defaultRange: { from: "now-6h", to: "now" }
    });
    return { from: "now-6h", to: "now" }; // Default fallback
  }
  
  // Check if it's already a Grafana-compatible value
  if (timeRange.startsWith('now') || timeRange.includes(' to ')) {
    // If it's already in the correct format, return as is
    if (timeRange.includes(' to ')) {
      const [from, to] = timeRange.split(' to ');
      return { from, to };
    } else {
      // Single value, assume it's the 'from' value and 'to' is 'now'
      return { from: timeRange, to: "now" };
    }
  }
  
  // Convert label to from/to pair
  const value = timeRangeMapping[timeRange];
  if (value) {
    return value;
  }
  
  // Handle special Grafana patterns for simple values
  if (timeRange === "yesterday") {
    return { from: "now-1d/d", to: "now-1d/d" };
  }
  if (timeRange === "day_before_yesterday") {
    return { from: "now-2d/d", to: "now-2d/d" };
  }
  if (timeRange === "previous_week") {
    return { from: "now-1w/w", to: "now-1w" };
  }
  if (timeRange === "previous_month") {
    return { from: "now-1M/M", to: "now-1M/M" };
  }
  if (timeRange === "previous_fiscal_quarter") {
    return { from: "now-1Q/fQ", to: "now-1Q/fQ" };
  }
  if (timeRange === "previous_year") {
    return { from: "now-1y/y", to: "now-1y/y" };
  }
  if (timeRange === "previous_fiscal_year") {
    return { from: "now-1y/fy", to: "now-1y/fy" };
  }
  
  // If it's a simple value like "6h", "1d", etc., convert to "now-6h", "now-1d"
  if (/^\d+[mhdwMy]$/.test(timeRange)) {
    return { from: `now-${timeRange}`, to: "now" };
  }
  
  // If not found, return default
  await logToDatabase('SYSTEM', 'WARNING', `Unknown time range: ${timeRange}, using default`, null, null, {
    unknownRange: timeRange,
    defaultRange: { from: "now-6h", to: "now" }
  });
  return { from: "now-6h", to: "now" };
}

module.exports = {
  convertTimeRangeLabel,
  timeRangeMapping
};
