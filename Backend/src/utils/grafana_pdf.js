"use strict";

const puppeteer = require("puppeteer");
const fetch = require("node-fetch");
const fs = require("fs");
const path = require("path");

console.log("Script grafana_pdf.js started...");

// Ensure outfile has a default value if process.argv[4] is undefined
const url = process.argv[2];
const auth_string = process.argv[3];
let outfile = process.argv[4] || "./output/default_dashboard.pdf"; // Fallback if undefined

// Ensure the output directory exists
const outputDir = path.dirname(outfile || "./output/default_dashboard.pdf");
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
  console.log(`Created output directory: ${outputDir}`);
}

const width_px = parseInt(process.env.PDF_WIDTH_PX, 10) || 1200;
console.log("PDF width set to:", width_px);
const height_px = parseInt(process.env.PDF_HEIGHT_PX, 10) || 400; // Initial viewport height

const auth_header = "Basic " + Buffer.from(auth_string).toString("base64");

(async () => {
  try {
    // Validate input arguments
    if (!url || !auth_string) {
      throw new Error("URL and auth_string are required arguments.");
    }

    console.log("URL provided:", url);
    console.log("Checking URL accessibility...");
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
      console.log("Checking if kiosk mode is enabled.");
      const urlObj = new URL(finalUrl);
      if (!urlObj.searchParams.get("kiosk")) {
        console.log("Kiosk mode not enabled. Enabling it.");
        urlObj.searchParams.set("kiosk", "true");
        finalUrl = urlObj.toString();
      }
    }

    console.log("Starting browser...");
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
    console.log("Browser started...");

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

    console.log("Navigating to URL...");
    await page.goto(finalUrl, { waitUntil: "networkidle0" });
    console.log("Page loaded...");

    // First capture the dashboard title - FIXED SELECTOR
    const dashboardTitle = await page.evaluate(() => {
      // Try multiple selectors for the dashboard title
      const titleSelectors = [
        'h1[data-testid="page-toolbar-title"]',
        '.page-toolbar h1.dashboard-title',
        '.dashboard-header h1',
        '.page-toolbar-title',
        '.dashboard-title',
        'div[data-testid="page-toolbar-title"]',
        '.css-1m68e44', // Common Grafana class for dashboard title
        '.css-1mh2kox'  // Another common Grafana class for dashboard title
      ];

      for (const selector of titleSelectors) {
        const element = document.querySelector(selector);
        if (element?.textContent?.trim()) {
          return element.textContent.trim();
        }
      }

      // If still not found, try to get from breadcrumb or URL
      const breadcrumb = document.querySelector('.breadcrumb-item-text');
      if (breadcrumb?.textContent?.trim()) {
        return breadcrumb.textContent.trim();
      }

      // If no title found, try to get from document title
      const docTitle = document.title;
      if (docTitle && !docTitle.toLowerCase().includes('grafana')) {
        return docTitle.split(' - ')[0].trim();
      }

      return 'Untitled Dashboard';
    });

    console.log("Found dashboard title:", dashboardTitle);

    // Then capture the time range text
    const timeRangeText = await page.evaluate(() => {
      const timeRangeButton = document.querySelector('.css-wmojnn > .button-group:not(:last-child) > button, .css-wmojnn > button:not(:last-child)');
      const fullText = timeRangeButton?.textContent?.trim() || '';
      return fullText.replace(/(CET|CEST|UTC|GMT).*$/, '').trim();
    });

    console.log("Captured time range text:", timeRangeText);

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
    await page.evaluate((logoBase64, url, dashboardTitle, timeRangeText) => {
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
      ];

      hideSelectors.forEach((selector) => {
        document.querySelectorAll(selector).forEach((el) => {
          el.style.display = "none";
        });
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
        color:rgb(0, 0, 0);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
        margin-right: 24px;
      `;
      titleDiv.textContent = dashboardTitle || 'Untitled Dashboard';

      const timeRangeDiv = document.createElement("div");
      timeRangeDiv.style.cssText = `
        font-size: 20px;
        font-weight: 500;
        color:rgb(28, 39, 50);
        padding: 8px 16px;
        border-radius: 4px;
        display: inline-block;
      `;
      timeRangeDiv.textContent = timeRangeText;

      const reportDateDiv = document.createElement("div");
      reportDateDiv.style.cssText = `
        font-size: 18px;
        color: #666;
        font-weight: 400;
      `;
      const today = new Date().toLocaleString('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Europe/Skopje'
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
    }, logoBase64, url, dashboardTitle, timeRangeText);

    // Calculate dimensions with proper height calculation
    const dimensions = await page.evaluate(() => {
      // Debug: Log all available panel-related classes
      const allElements = document.querySelectorAll('*');
      const panelRelatedElements = Array.from(allElements).filter(el => 
        el.className && typeof el.className === 'string' && 
        (el.className.includes('panel') || el.className.includes('react-grid-item'))
      );
      
      console.log('Found elements with panel-related classes:', 
        panelRelatedElements.map(el => el.className).join(', '));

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
          console.log(`Found ${found.length} panels with selector: ${selector}`);
          panels = Array.from(found);
          break;
        }
      }

      if (!panels.length) {
        console.log('No panels found with standard selectors, trying to find grid container...');
        const gridContainer = document.querySelector('.react-grid-layout, .dashboard-container');
        if (gridContainer) {
          console.log('Found grid container, getting its children...');
          panels = Array.from(gridContainer.children);
        }
      }

      if (!panels.length) {
        console.error('Could not find any panels!');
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
        console.log(`Panel bottom: ${bottom}, Current maxBottom: ${maxBottom}`);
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
      console.log(`Final calculated height: ${finalHeight}`);

      return {
        width: Math.ceil(window.innerWidth),
        height: Math.ceil(finalHeight)
      };
    });

    // Log dimensions for debugging
    console.log("Calculated dimensions:", dimensions);

    // Set viewport with calculated dimensions
    await page.setViewport({
      width: Math.ceil(dimensions.width),
      height: Math.ceil(dimensions.height),
      deviceScaleFactor: 2,
      isMobile: false
    });

    // Wait for any dynamic content to load
    await page.waitForTimeout(2000);

    // Scroll to bottom to ensure all content is loaded
    await page.evaluate(() => {
      window.scrollTo(0, document.body.scrollHeight);
    });

    // Wait a bit more after scrolling
    await page.waitForTimeout(1000);

    // Create dynamic filename using dashboard ID from URL
    if (!outfile || outfile.includes('default_dashboard.pdf')) {
      // Extract dashboard ID from URL
      const urlObj = new URL(url);
      const pathParts = urlObj.pathname.split('/');
      
      console.log("URL pathname:", urlObj.pathname);
      console.log("Path parts:", pathParts);
      
      // Look for dashboard ID in different positions
      let dashboardId = 'unknown';
      
      // Grafana URL format: /d/{dashboardId}/{dashboardSlug}
      // The dashboard ID should be the second part after splitting by '/'
      if (pathParts.length >= 3 && pathParts[1] === 'd') {
        const potentialId = pathParts[2];
        console.log(`Potential dashboard ID from URL: "${potentialId}"`);
        
        // Check if it's a numeric dashboard ID
        if (potentialId && !isNaN(potentialId) && potentialId.length > 0) {
          dashboardId = potentialId;
          console.log(`Found numeric dashboard ID: ${dashboardId}`);
        }
        // Check if it's a dashboard UID (alphanumeric, usually longer)
        else if (potentialId && potentialId.length > 10 && /^[a-zA-Z0-9]+$/.test(potentialId)) {
          dashboardId = potentialId;
          console.log(`Found dashboard UID: ${dashboardId}`);
        }
        else {
          console.log(`Could not identify dashboard ID from: "${potentialId}"`);
        }
      } else {
        console.log(`URL format not recognized. Expected /d/{dashboardId}/{slug} but got: ${urlObj.pathname}`);
      }
      
      console.log(`Final dashboard ID: ${dashboardId}`);
      
      const sanitizedTimeRange = timeRangeText.replace(/[^a-zA-Z0-9]/g, '_');
      outfile = path.join(outputDir, `Dashboard_${dashboardId}_${sanitizedTimeRange}.pdf`);
      console.log("Generated dynamic filename:", outfile);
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
    console.log(`PDF generated: ${outfile}`);

    await browser.close();
    console.log("Browser closed.");

    // Ensure outfile is a string before sending
    if (typeof outfile !== "string") {
      throw new Error("Output file path is not a string.");
    }
    process.send({ success: true, path: outfile });
  } catch (error) {
    console.error("Error during PDF generation:", error.message);
    process.send({ success: false, error: error.message });
    process.exit(1);
  }
})();