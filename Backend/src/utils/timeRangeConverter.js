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
  "Yesterday": { from: "now-1d/d", to: "now/d" },
  "Day before yesterday": { from: "now-2d/d", to: "now-1d/d" },
  "This day last week": { from: "now-7d/d", to: "now-6d/d" },
  "Previous week": { from: "now-1w/w", to: "now/w" },
  "Previous month": { from: "now-1M/M", to: "now/M" },
  "Previous fiscal quarter": { from: "now-1Q/fQ", to: "now/fQ" },
  "Previous year": { from: "now-1y/y", to: "now/y" },
  "Previous fiscal year": { from: "now-1y/fy", to: "now/fy" },
  
  // Current ranges (exact Grafana format)
  "Today": { from: "now/d", to: "now" },
  "Today so far": { from: "now/d", to: "now" },
  "This week": { from: "now/w", to: "now" },
  "This week so far": { from: "now/w", to: "now" },
  "This month": { from: "now/M", to: "now" },
  "This month so far": { from: "now/M", to: "now" },
  "This year": { from: "now/y", to: "now" },
  "This year so far": { from: "now/y", to: "now" },
  "This fiscal quarter": { from: "now/fQ", to: "now" },
  "This fiscal quarter so far": { from: "now/fQ", to: "now" },
  "This fiscal year": { from: "now/fy", to: "now" },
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
    return { from: "now-1d/d", to: "now/d" };
  }
  if (timeRange === "day_before_yesterday") {
    return { from: "now-2d/d", to: "now-1d/d" };
  }
  if (timeRange === "previous_week") {
    return { from: "now-1w/w", to: "now/w" };
  }
  if (timeRange === "previous_month") {
    return { from: "now-1M/M", to: "now/M" };
  }
  if (timeRange === "previous_fiscal_quarter") {
    return { from: "now-1Q/fQ", to: "now/fQ" };
  }
  if (timeRange === "previous_year") {
    return { from: "now-1y/y", to: "now/y" };
  }
  if (timeRange === "previous_fiscal_year") {
    return { from: "now-1y/fy", to: "now/fy" };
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

/**
 * Convert Grafana time string to Unix timestamp (seconds)
 * Handles formats like: now, now-1h, now-2d/d, now/d, now-1w/w, etc.
 * @param {string} grafanaTime - Grafana time string (e.g., "now-1h", "now-2d/d")
 * @returns {number} Unix timestamp in seconds
 */
function convertGrafanaTimeToUnixTimestamp(grafanaTime) {
  if (!grafanaTime || typeof grafanaTime !== 'string') {
    return Math.floor(Date.now() / 1000); // Default to now
  }

  const now = new Date();
  let targetDate = new Date(now);

  // Handle "now" - current time
  if (grafanaTime === 'now') {
    return Math.floor(now.getTime() / 1000);
  }

  // Parse relative time patterns
  // Pattern: now[-offset][/round]
  // Examples: now-1h, now-2d/d, now/d, now-1w/w

  let timeStr = grafanaTime;
  let roundTo = null;

  // Extract rounding suffix (e.g., /d, /w, /M, /y)
  const roundMatch = timeStr.match(/\/([dwMyfQ]+)$/);
  if (roundMatch) {
    roundTo = roundMatch[1];
    timeStr = timeStr.replace(/\/([dwMyfQ]+)$/, '');
  }

  // Parse offset (e.g., -1h, -2d, -1w)
  if (timeStr.startsWith('now')) {
    const offsetMatch = timeStr.match(/^now(-[\d]+[mhdwMy])?$/);
    if (offsetMatch) {
      const offset = offsetMatch[1]; // e.g., "-1h", "-2d"
      
      if (offset) {
        // Parse offset value and unit
        const offsetMatch = offset.match(/-(\d+)([mhdwMy])/);
        if (offsetMatch) {
          const value = parseInt(offsetMatch[1]);
          const unit = offsetMatch[2];

          // Apply offset
          switch (unit) {
            case 'm': // minutes
              targetDate.setMinutes(targetDate.getMinutes() - value);
              break;
            case 'h': // hours
              targetDate.setHours(targetDate.getHours() - value);
              break;
            case 'd': // days
              targetDate.setDate(targetDate.getDate() - value);
              break;
            case 'w': // weeks
              targetDate.setDate(targetDate.getDate() - (value * 7));
              break;
            case 'M': // months
              targetDate.setMonth(targetDate.getMonth() - value);
              break;
            case 'y': // years
              targetDate.setFullYear(targetDate.getFullYear() - value);
              break;
          }
        }
      }
    }
  }

  // Apply rounding if specified
  if (roundTo) {
    switch (roundTo) {
      case 'd': // Day - start of day (00:00:00)
        targetDate.setHours(0, 0, 0, 0);
        break;
      case 'w': // Week - start of week (Monday 00:00:00)
        const day = targetDate.getDay();
        const diff = targetDate.getDate() - day + (day === 0 ? -6 : 1); // Adjust to Monday
        targetDate.setDate(diff);
        targetDate.setHours(0, 0, 0, 0);
        break;
      case 'M': // Month - start of month
        targetDate.setDate(1);
        targetDate.setHours(0, 0, 0, 0);
        break;
      case 'y': // Year - start of year
        targetDate.setMonth(0, 1);
        targetDate.setHours(0, 0, 0, 0);
        break;
      case 'fQ': // Fiscal quarter - simplified to calendar quarter
        const month = targetDate.getMonth();
        const quarterStartMonth = Math.floor(month / 3) * 3;
        targetDate.setMonth(quarterStartMonth, 1);
        targetDate.setHours(0, 0, 0, 0);
        break;
      case 'fy': // Fiscal year - simplified to calendar year
        targetDate.setMonth(0, 1);
        targetDate.setHours(0, 0, 0, 0);
        break;
    }
  }

  return Math.floor(targetDate.getTime() / 1000);
}

module.exports = {
  convertTimeRangeLabel,
  timeRangeMapping,
  convertGrafanaTimeToUnixTimestamp
};
