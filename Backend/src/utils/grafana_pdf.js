"use strict";

const puppeteer = require("puppeteer");
const fetch = require("node-fetch");
const fs = require("fs");
const path = require("path");
const { logToDatabase } = require('./logger');

// Ensure outfile has a default value if process.argv[4] is undefined
const url = process.argv[2];
const auth_string = process.argv[3];
let outfile = process.argv[4] || "./output/default_dashboard.pdf"; // Fallback if undefined

// Ensure the output directory exists
const outputDir = path.dirname(outfile || "./output/default_dashboard.pdf");

const width_px = parseInt(process.env.PDF_WIDTH_PX, 10) || 1200;
const height_px = parseInt(process.env.PDF_HEIGHT_PX, 10) || 400; // Initial viewport height

const auth_header = "Basic " + Buffer.from(auth_string).toString("base64");

(async () => {
  try {
    // Ensure the output directory exists
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
      await logToDatabase('SYSTEM', 'INFO', `Created output directory: ${outputDir}`);
    }
    
    // Validate input arguments
    if (!url || !auth_string) {
      throw new Error("URL and auth_string are required arguments.");
    }

    await logToDatabase('SYSTEM', 'INFO', 'Starting PDF generation process', null, null, {
      url,
      outputDir,
      width_px,
      height_px
    });

    await logToDatabase('SYSTEM', 'INFO', 'Checking URL accessibility...');
    const response = await fetch(url, {
      method: "GET",
      headers: { Authorization: auth_header },
    });

    if (!response.ok) {
      throw new Error(`Unable to access URL. HTTP status: ${response.status}`);
    }

    const contentType = response.headers.get("content-type");
    if (!contentType || !contentType.includes("text/html")) {
      throw new Error("The URL provided is not a valid Grafana instance.");
    }

    let finalUrl = url;
    if (process.env.FORCE_KIOSK_MODE === "true") {
      await logToDatabase('SYSTEM', 'INFO', 'Checking if kiosk mode is enabled.');
      const urlObj = new URL(finalUrl);
      if (!urlObj.searchParams.get("kiosk")) {
        await logToDatabase('SYSTEM', 'INFO', 'Kiosk mode not enabled. Enabling it.');
        urlObj.searchParams.set("kiosk", "true");
        finalUrl = urlObj.toString();
      }
    }

    await logToDatabase('SYSTEM', 'INFO', 'Starting browser...');
    const browser = await puppeteer.launch({
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH,
      headless: true,
      ignoreHTTPSErrors: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-gpu",
        "--ignore-certificate-errors",
        "--ignore-certificate-errors-spki-list",
        "--proxy-server='direct://'",
        "--proxy-bypass-list=*"
      ],
    });

    const page = await browser.newPage();
    await logToDatabase('SYSTEM', 'INFO', 'Browser started successfully');

    await page.setExtraHTTPHeaders({ Authorization: auth_header });
    await page.setDefaultNavigationTimeout(
      process.env.PUPPETEER_NAVIGATION_TIMEOUT || 120000
    );

    await page.setViewport({
      width: width_px,
      height: height_px,
      deviceScaleFactor: 2,
      isMobile: false,
    });

    await logToDatabase('SYSTEM', 'INFO', 'Navigating to URL...');
    await page.goto(finalUrl, { waitUntil: "networkidle0" });
    await logToDatabase('SYSTEM', 'INFO', 'Page loaded successfully');
    
    // Wait extra time for any transient notifications/alerts to disappear
    await logToDatabase('SYSTEM', 'INFO', 'Waiting for dashboard to stabilize...');
    await new Promise(resolve => setTimeout(resolve, 3000));

    // Extract dashboard ID from URL first
    const urlObj = new URL(url);
    const pathParts = urlObj.pathname.split('/');
    let dashboardId = 'unknown';
    
    if (pathParts.length >= 3 && pathParts[1] === 'd') {
      const potentialId = pathParts[2];
      if (potentialId && !isNaN(potentialId) && potentialId.length > 0) {
        dashboardId = potentialId;
      }
      else if (potentialId && potentialId.length > 10 && /^[a-zA-Z0-9]+$/.test(potentialId)) {
        dashboardId = potentialId;
      }
    }
    
    await logToDatabase('SYSTEM', 'INFO', 'Extracted dashboard ID from URL', null, null, { dashboardId });

    // Try to get the actual dashboard title from the page, but fallback to dashboard ID
    const dashboardTitle = await page.evaluate(() => {
      // First try document title which often has the dashboard name
      const docTitle = document.title;
      if (docTitle && !docTitle.toLowerCase().includes('grafana')) {
        return docTitle.split(' - ')[0].trim();
      }
      
      // Try standard selectors
      const titleSelectors = [
        'h1[data-testid="page-toolbar-title"]',
        '.page-toolbar h1.dashboard-title',
        '.dashboard-header h1',
        '.page-toolbar-title',
        '.dashboard-title',
        'div[data-testid="page-toolbar-title"]',
        '.css-1m68e44',
        '.css-1mh2kox'
      ];
      
      for (const selector of titleSelectors) {
        const element = document.querySelector(selector);
        if (element?.textContent?.trim()) {
          return element.textContent.trim();
        }
      }
      
      // Try to find any element with data-testid containing "Test"
      const testElements = document.querySelectorAll('[data-testid*="Test"]');
      for (const el of testElements) {
        const testId = el.getAttribute('data-testid');
        if (testId && testId.includes('Test')) {
          // Extract the text after "Test" in the data-testid
          const match = testId.match(/Test\s+([A-Za-z0-9\s]+)/);
          if (match && match[1]) {
            return match[1].trim();
          }
          // If no match but element has text, use that
          if (el.textContent?.trim()) {
            return el.textContent.trim();
          }
        }
      }
      
      // Try breadcrumb
      const breadcrumb = document.querySelector('.breadcrumb-item-text');
      if (breadcrumb?.textContent?.trim()) {
        return breadcrumb.textContent.trim();
      }
      
      // Last resort: Try to extract title from the URL
      try {
        const urlPath = window.location.pathname;
        const parts = urlPath.split('/');
        if (parts.length > 3 && parts[1] === 'd') {
          const slug = parts[3];
          if (slug && slug !== 'edit' && slug.length > 1) {
            return slug.replace(/-/g, ' ').replace(/^\w/, c => c.toUpperCase());
          }
        }
      } catch (e) {
        // Ignore URL parsing errors
      }
      
      return null; // Return null if no title found
    });

    // Use dashboard title if found, otherwise use dashboard ID
    const finalDashboardTitle = dashboardTitle && dashboardTitle !== 'Untitled Dashboard' 
      ? dashboardTitle
      : `Dashboard ${dashboardId}`;

    await logToDatabase('SYSTEM', 'INFO', 'Final dashboard title determined', null, null, { 
      finalDashboardTitle,
      originalTitle: dashboardTitle 
    });

    // Then capture the time range text
    const timeRangeText = await page.evaluate(() => {
      const timeRangeButton = document.querySelector('.css-wmojnn > .button-group:not(:last-child) > button, .css-wmojnn > button:not(:last-child)');
      const fullText = timeRangeButton?.textContent?.trim() || '';
      return fullText.replace(/(CET|CEST|UTC|GMT).*$/, '').trim();
    });

    await logToDatabase('SYSTEM', 'INFO', 'Captured time range text', null, null, { timeRangeText });

    // Read the logo file before any evaluate calls
    const logoPath = path.join(
      __dirname,
      "..",
      "public",
      "images",
      "Reporting_A1_logo.png"
    );
    const logoBase64 = fs.readFileSync(logoPath, { encoding: "base64" });

    // Now hide elements and create PDF
    await page.evaluate((logoBase64, url, finalDashboardTitle, timeRangeText, timezone) => {
      const hideSelectors = [
        ".css-1r4g60",
        ".css-wmojnn",
        ".css-8qah51",
        ".css-1bavtc9",
        ".navbar",
        ".sidemenu",
        ".dashboard-settings",
        ".submenu-controls",
        ".gf-form-inline",
        ".alert-rule-item__icon",
        ".page-toolbar",
        ".footer",
        // Hide Grafana alerts and notifications
        ".alert-warning",
        ".alert-error",
        ".alert-info",
        ".grafana-alert",
        '[role="alert"]',
        ".alert-container",
        ".toast-notification",
        '[data-testid="alert"]',
        '[class*="Alert"]',
        '[class*="alert"]',
        '[class*="notification"]',
        '[class*="toast"]',
        // Hide any elements containing "connection" or "lost" text
        '[class*="connection"]',
        ".page-alert-list",
        ".alert-rule-list",
      ];

      hideSelectors.forEach((selector) => {
        document.querySelectorAll(selector).forEach((el) => {
          el.style.display = "none";
        });
      });
      
      // Additional cleanup: Find and hide any elements with connection-related text
      const connectionSelectors = [
        '[aria-label*="Connection"][aria-label*="lost"]',
        '[data-testid*="connection"][data-testid*="lost"]',
        '[class*="connection-lost"]',
        '[class*="lost-connection"]',
        '[data-testid="alert-notification"]'
      ];

      connectionSelectors.forEach(selector => {
        document.querySelectorAll(selector).forEach(el => {
          el.style.display = 'none';
        });
      });

      const connectionKeywords = [
        'connection lost',
        'lost connection',
        'server connection lost',
        'connection to server was lost'
      ];

      document.querySelectorAll('*').forEach(el => {
        const text = el.textContent?.toLowerCase().trim();
        if (!text) return;
        const hasKeyword = connectionKeywords.some(keyword => text.includes(keyword));
        if (!hasKeyword) return;

        const alertContainer = el.closest('[role="alert"], .alert-warning, .alert-error, .alert-info, .grafana-alert, .alert-container, .toast-notification, [data-testid="alert"], [class*="Alert"], [class*="alert"], [class*="notification"], [class*="toast"], [class*="connection"], .page-alert-list');
        const isLeafNode = el.children.length === 0;

        if (alertContainer) {
          alertContainer.style.display = 'none';
        } else if (isLeafNode && el.offsetHeight < 300 && el.offsetWidth < innerWidth) {
          el.style.display = 'none';
        }
      });

      const header = document.createElement("div");
      header.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 80px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 0 40px;
        z-index: 1000;
      `;

      const infoContainer = document.createElement("div");
      infoContainer.style.cssText = `
        display: flex;
        align-items: center;
        gap: 32px;
      `;

      const titleDiv = document.createElement("div");
      titleDiv.style.cssText = `
        font-size: 32px;
        font-weight: 600;
        color: #6c757d;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
        margin-right: 24px;
      `;
      titleDiv.textContent = finalDashboardTitle;

      const timeRangeDiv = document.createElement("div");
      timeRangeDiv.style.cssText = `
        font-size: 20px;
        font-weight: 500;
        color: #adb5bd;
        padding: 8px 16px;
        border-radius: 4px;
        display: inline-block;
      `;
      timeRangeDiv.textContent = timeRangeText;

      const reportDateDiv = document.createElement("div");
      reportDateDiv.style.cssText = `
        font-size: 18px;
        color: #ced4da;
        font-weight: 400;
      `;
      const today = new Date().toLocaleString('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: timezone || 'UTC'
      });
      reportDateDiv.textContent = `Generated: ${today}`;

      infoContainer.appendChild(titleDiv);
      infoContainer.appendChild(timeRangeDiv);
      infoContainer.appendChild(reportDateDiv);

      const logo = document.createElement("img");
      logo.src = `data:image/png;base64,${logoBase64}`;
      logo.style.cssText = `
        height: 45px;
        width: auto;
      `;

      header.appendChild(infoContainer);
      header.appendChild(logo);
      document.body.prepend(header);

      // Add padding to dashboard container
      const dashboardContainer = document.querySelector('.dashboard-container');
      if (dashboardContainer) {
        dashboardContainer.style.marginTop = '0';
        dashboardContainer.style.paddingTop = '0';
      }

      const style = document.createElement("style");
      style.textContent = `
        /* Hide all alerts and notifications */
        [role="alert"],
        .alert-warning,
        .alert-error,
        .alert-info,
        .grafana-alert,
        .alert-container,
        .toast-notification,
        [data-testid="alert"],
        [class*="Alert"],
        [class*="alert"],
        [class*="notification"],
        [class*="toast"],
        [class*="connection"],
        .page-alert-list {
          display: none !important;
          visibility: hidden !important;
          opacity: 0 !important;
          position: absolute !important;
          left: -9999px !important;
        }
        
        @media print {
          html, body {
            margin: 0 !important;
            padding-top: 50px !important;
            padding-left: 0 !important;
            padding-right: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            overflow-x: hidden !important;
          }
          * {
            box-sizing: border-box !important;
          }
          .panel-container {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
          }
          .dashboard-container {
            padding: 0 !important;
            margin-top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            overflow-x: hidden !important;
          }
          .grafana-app, .main-view, .scroll-canvas {
            padding: 0 !important;
            margin: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            overflow-x: hidden !important;
          }
          .header {
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            right: 0 !important;
            height: 70px !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          /* Hide alerts in print mode too */
          [role="alert"],
          .alert-warning,
          .alert-error,
          [class*="alert"],
          [class*="notification"] {
            display: none !important;
          }
        }
        html, body {
          margin: 0 !important;
          padding: 50px 0 0 0 !important;
          width: 100% !important;
          max-width: 100% !important;
          overflow-x: hidden !important;
        }
        * {
          box-sizing: border-box !important;
        }
      `;
      document.head.appendChild(style);
      
      // Optimize layout for PDF
      document.documentElement.style.width = "100%";
      document.documentElement.style.margin = "0";
      document.documentElement.style.padding = "0";
      document.documentElement.style.overflow = "hidden";
      
      document.body.style.width = "100%";
      document.body.style.margin = "0";
      document.body.style.padding = "50px 0 0 0";
      document.body.style.overflow = "visible";
      document.body.style.overflowX = "hidden";

      const pageStyle = document.createElement("style");
      pageStyle.textContent = `
        @page {
          size: ${document.body.scrollWidth}px ${document.body.scrollHeight}px;
          margin: 0;
          padding: 0;
        }
      `;
      document.head.appendChild(pageStyle);

      // Target all possible containers
      const containers = document.querySelectorAll(".dashboard-container, .grafana-app, .main-view, .scroll-canvas, .view");
      containers.forEach(container => {
        if (container) {
          container.style.width = "100%";
          container.style.maxWidth = "100%";
          container.style.padding = "0";
          container.style.margin = "0";
          container.style.boxSizing = "border-box";
          container.style.overflowX = "hidden";
        }
      });

      const dashboard = document.querySelector(".dashboard-container");
      if (dashboard) {
        dashboard.style.width = "100%";
        dashboard.style.padding = "0";
        dashboard.style.margin = "0";
        dashboard.style.boxSizing = "border-box";
        dashboard.style.position = "relative";
        dashboard.style.overflowX = "hidden";
      }

      const panels = document.querySelectorAll(".panel-container");
      panels.forEach((panel) => {
        panel.style.width = "100%";
        panel.style.maxWidth = "100%";
        panel.style.margin = "0";
        panel.style.padding = "0";
        panel.style.boxSizing = "border-box";

        const content = panel.querySelector(".panel-content");
        if (content) {
          content.style.width = "100%";
          content.style.height = "auto";
          content.style.padding = "0";
          content.style.margin = "0";
        }
        
        // Ensure all visualizations and charts are full width
        const visualizations = panel.querySelectorAll(".panel-visualization, .panel-content > div, svg, canvas");
        visualizations.forEach(viz => {
          viz.style.width = "100%";
          viz.style.maxWidth = "100%";
          viz.style.padding = "0";
          viz.style.margin = "0";
        });
      });
      
      // Remove any grid layout margins
      const gridLayout = document.querySelector(".react-grid-layout");
      if (gridLayout) {
        gridLayout.style.width = "100%";
        gridLayout.style.margin = "0";
        gridLayout.style.padding = "0";
      }
      
      // Target grid items to ensure no margins
      const gridItems = document.querySelectorAll(".react-grid-item");
      gridItems.forEach(item => {
        item.style.margin = "0";
        item.style.padding = "0";
      });
    }, logoBase64, url, finalDashboardTitle, timeRangeText, process.env.TIMEZONE || 'UTC');

    // Calculate dimensions with proper height calculation
    const dimensions = await page.evaluate(() => {
      // Debug: Log all available panel-related classes
      const allElements = document.querySelectorAll('*');
      const panelRelatedElements = Array.from(allElements).filter(el => 
        el.className && typeof el.className === 'string' && 
        (el.className.includes('panel') || el.className.includes('react-grid-item'))
      );
      
      // Try multiple selectors for panels
      const panelSelectors = [
        ".panel-container",
        ".react-grid-item",
        "[data-panelid]",
        ".dashboard-panel",
        ".panel",
        ".grafana-panel",
        ".grid-item"
      ];

      let panels = [];
      for (const selector of panelSelectors) {
        const found = document.querySelectorAll(selector);
        if (found.length > 0) {
          panels = Array.from(found);
          break;
        }
      }

      if (!panels.length) {
        // Return default dimensions instead of null
        return {
          width: window.innerWidth,
          height: Math.max(document.body.scrollHeight, 1000)
        };
      }

      // Find the furthest bottom edge of all panels
      let maxBottom = 0;
      panels.forEach(panel => {
        const rect = panel.getBoundingClientRect();
        const bottom = rect.bottom + window.pageYOffset;
        maxBottom = Math.max(maxBottom, bottom);
      });

      // Also check visualization elements
      const vizSelectors = ['.panel-content', '.visualization-container', 'canvas', 'svg', '.graph-panel'];
      vizSelectors.forEach(selector => {
        const elements = document.querySelectorAll(selector);
        elements.forEach(el => {
          const rect = el.getBoundingClientRect();
          const bottom = rect.bottom + window.pageYOffset;
          maxBottom = Math.max(maxBottom, bottom);
        });
      });

      // Get the dashboard container
      const dashContainer = document.querySelector('.dashboard-container, .react-grid-layout');
      if (dashContainer) {
        dashContainer.style.height = 'auto';
        dashContainer.style.minHeight = `${maxBottom + 500}px`;
      }

      // Set body and html to full height
      document.body.style.height = 'auto';
      document.body.style.minHeight = `${maxBottom + 500}px`;
      document.documentElement.style.height = 'auto';
      document.documentElement.style.minHeight = `${maxBottom + 500}px`;

      // Add extra padding for safety
      const finalHeight = maxBottom + 600;

      return {
        width: Math.ceil(window.innerWidth),
        height: Math.ceil(finalHeight)
      };
    });

    // Log dimensions for debugging
    await logToDatabase('SYSTEM', 'INFO', 'Calculated PDF dimensions', null, null, dimensions);

    // Set viewport with calculated dimensions
    await page.setViewport({
      width: Math.ceil(dimensions.width),
      height: Math.ceil(dimensions.height),
      deviceScaleFactor: 2,
      isMobile: false
    });

    // Wait for any dynamic content to load
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Scroll to bottom to ensure all content is loaded
    await page.evaluate(() => {
      window.scrollTo(0, document.body.scrollHeight);
    });

    // Wait a bit more after scrolling
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Create dynamic filename using dashboard title
    if (!outfile || outfile.includes('default_dashboard.pdf')) {
      const sanitizedTimeRange = timeRangeText.replace(/[^a-zA-Z0-9]/g, '_');
      
      // Use dashboard title if available, otherwise use dashboard ID
      if (dashboardTitle && dashboardTitle !== 'Untitled Dashboard') {
        const sanitizedTitle = dashboardTitle.replace(/[^a-zA-Z0-9\s]/g, '_').replace(/\s+/g, '_');
        outfile = path.join(outputDir, `${sanitizedTitle}_${sanitizedTimeRange}.pdf`);
      } else {
        outfile = path.join(outputDir, `Dashboard_${dashboardId}_${sanitizedTimeRange}.pdf`);
      }
      
      await logToDatabase('SYSTEM', 'INFO', 'Generated dynamic filename', null, null, { 
        outfile,
        dashboardTitle,
        dashboardId 
      });
    }

    // Generate PDF with full height
    await page.pdf({
      path: outfile,
      width: `${dimensions.width}px`,
      height: `${dimensions.height}px`,
      printBackground: true,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
      preferCSSPageSize: true,
      scale: 1.0,
      pageRanges: '1'
    });
    
    await logToDatabase('SYSTEM', 'INFO', 'PDF generated successfully', null, null, { 
      outfile,
      fileSize: fs.statSync(outfile).size,
      dimensions
    });

    await browser.close();
    await logToDatabase('SYSTEM', 'INFO', 'Browser closed successfully');

    // Ensure outfile is a string before sending
    if (typeof outfile !== "string") {
      throw new Error("Output file path is not a string.");
    }
    process.send({ 
      success: true, 
      path: outfile,
      dashboardTitle: finalDashboardTitle,
      dashboardId: dashboardId
    });
  } catch (error) {
    await logToDatabase('SYSTEM', 'ERROR', 'Error during PDF generation', null, null, {
      error: error.message,
      stack: error.stack,
      url
    });
    process.send({ success: false, error: error.message });
    process.exit(1);
  }
})();