const fetch = require('node-fetch');
const { logToDatabase } = require('./logger');
const config = require('../config/config');

/**
 * Grafana Discovery Service
 * Automatically discovers which Grafana instance contains a specific dashboard
 */
class GrafanaDiscovery {
  constructor() {
    this.grafanaInstances = [];
    this.initializeInstances();
  }

  /**
   * Initialize available Grafana instances
   */
  initializeInstances() {
    // Add primary Grafana instance
    this.grafanaInstances.push({
      name: 'Primary',
      url: config.grafana.url,
      user: config.grafana.user,
      password: config.grafana.password,
    });

    // Add secondary instance if configured
    if (config.grafana2.url) {
      this.grafanaInstances.push({
        name: 'Secondary',
        url: config.grafana2.url,
        user: config.grafana2.user,
        password: config.grafana2.password,
      });
      console.log(`Grafana Discovery initialized with ${this.grafanaInstances.length} instances`);
    } else {
      console.log('Grafana Discovery initialized with primary instance only');
    }
  }

  /**
   * Find which Grafana instance contains the dashboard
   * @param {string} dashboardUid - Dashboard UID to search for
   * @param {string} jobId - Optional job ID for logging
   * @returns {Promise<Object>} - Grafana instance info and dashboard URL
   */
  async findDashboard(dashboardUid, jobId = 'SYSTEM') {
    await logToDatabase(jobId, 'INFO', `Starting dashboard discovery for UID: ${dashboardUid}`, null, null, {
      dashboardUid: dashboardUid,
      instanceCount: this.grafanaInstances.length
    });

    for (const instance of this.grafanaInstances) {
      try {
        await logToDatabase(jobId, 'INFO', `Checking dashboard in ${instance.name} Grafana`, null, null, {
          instance: instance.name,
          url: instance.url,
          dashboardUid: dashboardUid
        });

        const dashboardExists = await this.checkDashboardExists(instance, dashboardUid);
        
        if (dashboardExists) {
          await logToDatabase(jobId, 'INFO', `✅ Dashboard found in ${instance.name} Grafana`, null, null, {
            instance: instance.name,
            url: instance.url,
            dashboardUid: dashboardUid
          });

          return {
            instance: instance,
            dashboardUrl: `${instance.url}/d/${dashboardUid}`,
            found: true
          };
        } else {
          await logToDatabase(jobId, 'INFO', `❌ Dashboard not found in ${instance.name} Grafana`, null, null, {
            instance: instance.name,
            dashboardUid: dashboardUid
          });
        }
      } catch (error) {
        await logToDatabase(jobId, 'WARNING', `Failed to check dashboard in ${instance.name} Grafana: ${error.message}`, null, null, {
          instance: instance.name,
          url: instance.url,
          dashboardUid: dashboardUid,
          error: error.message
        });
        // Continue to next instance
      }
    }

    // Dashboard not found in any instance
    await logToDatabase(jobId, 'ERROR', `Dashboard ${dashboardUid} not found in any Grafana instance`, null, null, {
      dashboardUid: dashboardUid,
      checkedInstances: this.grafanaInstances.map(i => i.name).join(', ')
    });

    return {
      found: false,
      error: `Dashboard ${dashboardUid} not found in any configured Grafana instance (checked: ${this.grafanaInstances.map(i => i.name).join(', ')})`
    };
  }

  /**
   * Check if dashboard exists in a specific Grafana instance
   * @param {Object} instance - Grafana instance configuration
   * @param {string} dashboardUid - Dashboard UID to check
   * @returns {Promise<boolean>} - True if dashboard exists
   */
  async checkDashboardExists(instance, dashboardUid) {
    const authHeader = 'Basic ' + Buffer.from(`${instance.user}:${instance.password}`).toString('base64');
    
    try {
      // Try to access the dashboard via API (more reliable)
      const apiUrl = `${instance.url}/api/dashboards/uid/${dashboardUid}`;
      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: {
          'Authorization': authHeader,
          'Accept': 'application/json'
        },
        timeout: 10000 // 10 second timeout
      });

      // If we get a 200 response, the dashboard exists
      if (response.ok) {
        return true;
      }

      // If we get a 404, dashboard doesn't exist in this instance
      if (response.status === 404) {
        return false;
      }

      // For other status codes (401, 403, 500, etc.), try the direct URL approach
      return await this.checkDashboardViaDirectUrl(instance, dashboardUid, authHeader);

    } catch (error) {
      // If API fails, try direct URL approach as fallback
      try {
        return await this.checkDashboardViaDirectUrl(instance, dashboardUid, authHeader);
      } catch (fallbackError) {
        // Both methods failed, assume dashboard doesn't exist
        return false;
      }
    }
  }

  /**
   * Check dashboard existence via direct URL
   * @param {Object} instance - Grafana instance configuration
   * @param {string} dashboardUid - Dashboard UID to check
   * @param {string} authHeader - Authorization header
   * @returns {Promise<boolean>} - True if dashboard exists
   */
  async checkDashboardViaDirectUrl(instance, dashboardUid, authHeader) {
    try {
      const dashboardUrl = `${instance.url}/d/${dashboardUid}`;
      const response = await fetch(dashboardUrl, {
        method: 'GET',
        headers: {
          'Authorization': authHeader,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
        },
        timeout: 10000,
        redirect: 'manual' // Don't follow redirects automatically
      });

      // If we get a 200 or 302 (redirect to full dashboard URL), the dashboard exists
      if (response.ok || response.status === 302) {
        const contentType = response.headers.get('content-type');
        if (contentType && (contentType.includes('text/html') || response.status === 302)) {
          return true;
        }
      }

      return false;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get all configured Grafana instances
   * @returns {Array} - Array of Grafana instances
   */
  getInstances() {
    return this.grafanaInstances.map(instance => ({
      name: instance.name,
      url: instance.url,
      user: instance.user
      // Don't expose passwords
    }));
  }

  /**
   * Get instance count
   * @returns {number} - Number of configured instances
   */
  getInstanceCount() {
    return this.grafanaInstances.length;
  }
}

// Export singleton instance
module.exports = new GrafanaDiscovery();



