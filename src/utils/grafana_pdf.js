'use strict';

const puppeteer = require('puppeteer');
const fetch = require('node-fetch');
const fs = require('fs');
const path = require('path');

console.log("Script grafana_pdf.js started...");

const url = process.argv[2];
const auth_string = process.argv[3];
let outfile = process.argv[4];

const width_px = parseInt(process.env.PDF_WIDTH_PX, 10) || 1200;
console.log("PDF width set to:", width_px);
const height_px = parseInt(process.env.PDF_HEIGHT_PX, 10) || 800;
console.log("PDF height set to:", height_px);

const auth_header = 'Basic ' + Buffer.from(auth_string).toString('base64');

(async () => {
    try {
        console.log("URL provided:", url);
        console.log("Checking URL accessibility...");
        const response = await fetch(url, {
            method: 'GET',
            headers: {'Authorization': auth_header}
        });

        if (!response.ok) {
            throw new Error(`Unable to access URL. HTTP status: ${response.status}`);
        }

        const contentType = response.headers.get('content-type');
        if (!contentType || !contentType.includes('text/html')) {
            throw new Error("The URL provided is not a valid Grafana instance.");
        }

        let finalUrl = url;
        if(process.env.FORCE_KIOSK_MODE === 'true') {
            console.log("Checking if kiosk mode is enabled.")
            const urlObj = new URL(finalUrl);
            const kioskParam = urlObj.searchParams.get('kiosk');
            
            if (!kioskParam || kioskParam === '') {
                console.log("Kiosk mode not enabled or empty. Enabling it.")
                urlObj.searchParams.set('kiosk', 'true');
                finalUrl = urlObj.toString();
            }
            console.log("Kiosk mode enabled.")
        }


        console.log("Starting browser...");
        const browser = await puppeteer.launch({
            executablePath: process.env.PUPPETEER_EXECUTABLE_PATH,
            headless: true,
            ignoreHTTPSErrors: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu']
        });

        const page = await browser.newPage();
        console.log("Browser started...");

        await page.setExtraHTTPHeaders({'Authorization': auth_header});
        await page.setDefaultNavigationTimeout(process.env.PUPPETEER_NAVIGATION_TIMEOUT || 120000);

        await page.setViewport({
            width: width_px,
            height: height_px,
            deviceScaleFactor: 2,
            isMobile: false
        });

        console.log("Navigating to URL...");
        await page.goto(finalUrl, {waitUntil: 'networkidle0'});
        console.log("Page loaded...");
        
        // First, get a count of all panels to make sure we capture everything
        const panelCount = await page.evaluate(() => {
            return document.querySelectorAll('.panel-container').length;
        });
        console.log(`Detected ${panelCount} panels in the dashboard`);
        
        // Pre-scroll the page to make all panels load before any modifications
        await page.evaluate(async () => {
            const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
            const scrollTargets = ['.scrollbar-view', '.dashboard-container', '.main-view', 'body'];
            
            // Try each possible scrollable container
            for (const target of scrollTargets) {
                const scrollable = document.querySelector(target);
                if (scrollable) {
                    // Get document height to ensure we scroll all the way down
                    const fullHeight = Math.max(
                        document.body.scrollHeight, 
                        document.documentElement.scrollHeight,
                        scrollable.scrollHeight
                    );
                    
                    console.log(`Scrolling through ${fullHeight}px in ${target}`);
                    
                    // Scroll down in smaller increments with pauses
                    for (let i = 0; i < fullHeight; i += 200) {
                        scrollable.scrollTo(0, i);
                        await sleep(100);
                    }
                    
                    // Make sure we hit the very bottom
                    scrollable.scrollTo(0, fullHeight);
                    await sleep(500);
                    
                    // Scroll back to top
                    scrollable.scrollTo(0, 0);
                    await sleep(500);
                    break;
                }
            }
        });
        
        // Add header with logo and date to the document
        const logoPath = path.join(__dirname, '..', 'public', 'images', 'Reporting_A1_logo.png');
        const logoBase64 = fs.readFileSync(logoPath, { encoding: 'base64' });
        
        await page.evaluate((logoBase64, url) => {
            // Hide unwanted CSS elements first
            const hideSelectors = [
                '.css-1r4g60',
                '.css-wmojnn',
                '.css-8qah51',
                '.css-1bavtc9',
                '.navbar',
                '.sidemenu',
                '.dashboard-settings',
                '.submenu-controls',
                '.gf-form-inline',
                '.alert-rule-item__icon',
                '.page-toolbar',
                '.footer'
            ];
            
            hideSelectors.forEach(selector => {
                const elements = document.querySelectorAll(selector);
                elements.forEach(el => {
                    if (el) {
                        el.style.display = 'none';
                        el.style.visibility = 'hidden';
                    }
                });
            });

            // Create a header container
            const headerContainer = document.createElement('div');
            headerContainer.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                width: 100%;
                height: 100px;
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 20px 40px;
                z-index: 1000;
                margin-bottom: 20px;
            `;
            
            // Add date container to the left
            const dateContainer = document.createElement('div');
            dateContainer.style.cssText = `
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, 'Open Sans', 'Helvetica Neue', sans-serif;
                font-size: 18px;
                font-weight: 500;
                color: #464646;
            `;
            
            // Extract from and to parameters from URL
            const urlParams = new URL(url).searchParams;
            const from = urlParams.get('from');
            const to = urlParams.get('to');
            
            // Format date with time range
            let dateText = '';
            if (from && to) {
                const fromTimestamp = from.startsWith('now') ? Date.now() - (parseInt(from.match(/-(\d+)h/)?.[1] || 0) * 3600000) : parseInt(from);
                const toTimestamp = to.startsWith('now') ? Date.now() : parseInt(to);
                
                const fromDate = new Date(fromTimestamp).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                });
                
                const toDate = new Date(toTimestamp).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                });
                
                dateText = `${fromDate} to ${toDate}`;
            } else {
                dateText = new Date().toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                });
            }
            
            dateContainer.textContent = dateText;
            
            // Add logo container to the right
            const logoContainer = document.createElement('div');
            logoContainer.style.cssText = `
                width: 120px;
                height: 60px;
                display: flex;
                align-items: center;
                justify-content: center;
            `;
            
            const logo = document.createElement('img');
            logo.src = `data:image/png;base64,${logoBase64}`;
            logo.style.cssText = `
                max-width: 100%;
                max-height: 100%;
                object-fit: contain;
                object-position: center;
            `;
            
            // Assemble the header
            logoContainer.appendChild(logo);
            headerContainer.appendChild(dateContainer);
            headerContainer.appendChild(logoContainer);
            
            // Add the header to the document
            document.body.insertBefore(headerContainer, document.body.firstChild);

            // Add page break styles
            const style = document.createElement('style');
            style.textContent = `
                @media print {
                    body {
                        margin-top: 80px !important;
                    }
                    .panel-container {
                        page-break-inside: avoid !important;
                        break-inside: avoid !important;
                        margin-top: 20px !important;
                        margin-bottom: 40px !important;
                    }
                    .dashboard-container {
                        padding-top: 120px !important;
                        margin-top: 20px !important;
                    }
                    .header-container {
                        position: fixed;
                        top: 0;
                        left: 0;
                        right: 0;
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                    }
                }
            `;
            document.head.appendChild(style);
        }, logoBase64, url);

        // First, adjust the body and main container styles
        await page.evaluate(() => {
            document.body.style.margin = '10px 10px 10px 10px';
            document.body.style.padding = '0';
            document.body.style.width = '100%';
            document.body.style.maxWidth = '100%';
            document.body.style.overflow = 'hidden';

            // Adjust any main wrapper if present
            const mainWrapper = document.querySelector('.main-view');
            if (mainWrapper) {
                mainWrapper.style.margin = '0';
                mainWrapper.style.padding = '0';
                mainWrapper.style.width = '100%';
                mainWrapper.style.maxWidth = '100%';
            }

            const dashContainer = document.querySelector('.dashboard-container');
            if (dashContainer) {
                dashContainer.style.width = '100%';
                dashContainer.style.maxWidth = '100%';
                dashContainer.style.margin = '0';
                dashContainer.style.padding = '160px 40px 60px 40px'; // Increased top padding for header
                dashContainer.style.display = 'flex';
                dashContainer.style.flexDirection = 'column';
                dashContainer.style.alignItems = 'center';
                dashContainer.style.gap = '40px'; // Increased gap between panels
                dashContainer.style.boxSizing = 'border-box';
                dashContainer.style.position = 'relative';
            }

            // Improve panel container styling
            const panels = document.querySelectorAll('.panel-container');
            panels.forEach(panel => {
                if (panel) {
                    panel.style.width = '100%';
                    panel.style.maxWidth = '1800px';
                    panel.style.marginTop = '20px';
                    panel.style.marginBottom = '40px';
                    panel.style.padding = '25px';
                    panel.style.pageBreakInside = 'avoid';
                    panel.style.breakInside = 'avoid';
                    panel.style.position = 'relative';
                    panel.style.zIndex = '1';
                    
                    // Ensure panel content is properly sized
                    const panelContent = panel.querySelector('.panel-content');
                    if (panelContent) {
                        panelContent.style.width = '100%';
                        panelContent.style.height = 'auto';
                        panelContent.style.minHeight = '200px';
                        panelContent.style.display = 'flex';
                        panelContent.style.justifyContent = 'center';
                        panelContent.style.alignItems = 'center';
                        panelContent.style.margin = '20px 0';
                    }

                    // Improve visualization containers
                    const visualizations = panel.querySelectorAll('.panel-visualization, .graph-panel');
                    visualizations.forEach(viz => {
                        if (viz) {
                            viz.style.width = '100%';
                            viz.style.height = 'auto';
                            viz.style.minHeight = '300px';
                            viz.style.margin = '15px 0';
                            viz.style.padding = '15px';
                        }
                    });
                }
            });
        });


        let dashboardName = '';
        let date = new Date().toISOString().split('T')[0];

        // Parse URL first so we can use it throughout the code
        const urlParts = new URL(url);
        
        // Extract dashboard name from the page content
        const dashboardTitle = await page.evaluate(() => {
            // Try to find the dashboard title in various possible elements
            const titleSelectors = [
                'div[data-testid="data-testid Panel Header"] h6', // Panel title
                'div[data-testid="dashboard-title"]', // Dashboard title
                'a[class*="dashboard-title"]', // Dashboard title link
                'div[class*="dashboard-title"]', // Dashboard title div
                'h1[data-testid="page-title"]', // Page title
            ];

            for (const selector of titleSelectors) {
                const element = document.querySelector(selector);
                if (element && element.textContent.trim()) {
                    return element.textContent.trim();
                }
            }
            return null;
        });

        if (dashboardTitle) {
            dashboardName = dashboardTitle;
            console.log("Dashboard name from page:", dashboardName);
        } else {
            // Fallback to URL path if title not found
            const pathSegments = urlParts.pathname.split('/');
            const dashboardIndex = pathSegments.findIndex(segment => segment === 'd');
            if (dashboardIndex !== -1 && pathSegments[dashboardIndex + 2]) {
                // Use the title part of the URL (after the UID)
                dashboardName = decodeURIComponent(pathSegments[dashboardIndex + 2]);
                console.log("Dashboard name from URL path:", dashboardName);
            }
        }

        // Extract time range from URL
        const from = urlParts.searchParams.get('from');
        const to = urlParts.searchParams.get('to');
        if (from && to) {
            date = `${from}_to_${to}`.replace(/[^\w\s-]/g, '_');
        }

        console.log("Time range:", date);

        // Clean up the dashboard name and create the filename
        dashboardName = dashboardName
            .replace(/[^\w\s-]/g, '_') // Replace special chars with underscore
            .replace(/\s+/g, '_') // Replace spaces with underscore
            .toLowerCase(); // Convert to lowercase

        outfile = `./output/${dashboardName}_${date}.pdf`;

        const loginPageDetected = await page.evaluate(() => {
            const resetPasswordButton = document.querySelector('a[href*="reset-email"]');
            return !!resetPasswordButton;
        })

        if (loginPageDetected) {
            throw new Error("Login page detected. Check your credentials.");
        }

        if(process.env.DEBUG_MODE === 'true') {
            const documentHTML = await page.evaluate(() => {
                return document.querySelector("*").outerHTML;
            });
            if (!fs.existsSync('./debug')) {
                fs.mkdirSync('./debug');
            }
            const filename = `./debug/debug_${dashboardName}_${date}${'_' + Math.random().toString(36).substring(7)}.html`;
            fs.writeFileSync(filename, documentHTML);
            console.log("Debug HTML file saved at:", filename);

        }

        // Improved height calculation that ensures ALL panels are captured
        let totalHeight = await page.evaluate(() => {
            // Get document height using multiple methods
            const docHeight = Math.max(
                document.body.scrollHeight,
                document.documentElement.scrollHeight,
                document.body.offsetHeight,
                document.documentElement.offsetHeight,
                document.body.clientHeight,
                document.documentElement.clientHeight
            );
            
            // Calculate total height by looking at all panels, including those initially off-screen
            const panels = document.querySelectorAll('.panel-container');
            let maxBottom = 0;
            
            panels.forEach(panel => {
                // Get panel position
                const rect = panel.getBoundingClientRect();
                const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
                const absoluteTop = rect.top + scrollTop;
                const panelBottom = absoluteTop + rect.height;
                
                if (panelBottom > maxBottom) {
                    maxBottom = panelBottom;
                }
            });
            
            // Add generous padding for safety
            maxBottom += 100;
            
            // Return the greater of calculated panel height or document height
            console.log(`Document height: ${docHeight}, Max panel bottom: ${maxBottom}`);
            return Math.max(docHeight, maxBottom, 1200);
        });
        
        console.log("Total calculated height:", totalHeight);
        
        // Calculate maximum width that can fit on a single page
        const maxPageWidth = width_px - 40; // Leave some margin
        console.log("Maximum page width:", maxPageWidth);

        // Adjust panel widths and create page breaks
        await page.evaluate((maxPageWidth) => {
            const panels = document.querySelectorAll('.panel-container');
            let currentPageWidth = 0;
            let currentPage = 1;

            panels.forEach((panel, index) => {
                if (panel) {
                    const panelWidth = panel.offsetWidth;
                    
                    // Check if panel would exceed page width
                    if (currentPageWidth + panelWidth > maxPageWidth) {
                        // Create a page break
                        const pageBreak = document.createElement('div');
                        pageBreak.style.cssText = `
                            page-break-before: always;
                            break-before: page;
                            width: 100%;
                            height: 1px;
                            clear: both;
                        `;
                        panel.parentNode.insertBefore(pageBreak, panel);
                        
                        // Reset current page width
                        currentPageWidth = panelWidth;
                        currentPage++;
                    } else {
                        currentPageWidth += panelWidth;
                    }

                    // Adjust panel width to fit within page
                    panel.style.width = `${Math.min(panelWidth, maxPageWidth)}px`;
                    panel.style.maxWidth = `${maxPageWidth}px`;
                    panel.style.float = 'left';
                    panel.style.marginRight = '20px';
                    panel.style.marginBottom = '20px';
                }
            });
        }, maxPageWidth);

        // Force all content to fill width
        await page.evaluate(() => {
            document.body.style.width = '100vw';
            document.body.style.margin = '0';
            document.body.style.padding = '0';
            document.body.style.overflow = 'hidden';

            // Force all major containers to full width
            const containers = document.querySelectorAll('.dashboard-container, .main-view, .scrollbar-view, .dashboard-scroll');
            containers.forEach(container => {
                if (container) {
                    container.style.width = '100vw';
                    container.style.maxWidth = '100vw';
                    container.style.margin = '0';
                    container.style.padding = '0';
                    container.style.left = '0';
                    container.style.right = '0';
                    container.style.position = 'relative';
                    container.style.transform = 'none';
                }
            });

            // Adjust all panels
            const panels = document.querySelectorAll('.panel-container');
            panels.forEach(panel => {
                if (panel) {
                    panel.style.width = '100%';
                    panel.style.maxWidth = 'none';
                    panel.style.margin = '10px 0';
                    panel.style.padding = '10px';
                    panel.style.boxSizing = 'border-box';
                    
                    // Force all visualizations to full width
                    const visualizations = panel.querySelectorAll('.panel-visualization, .graph-panel, .panel-content');
                    visualizations.forEach(viz => {
                        if (viz) {
                            viz.style.width = '100%';
                            viz.style.maxWidth = 'none';
                        }
                    });
                }
            });
        });

        console.log("Generating PDF...");
        await page.pdf({
            path: outfile,
            width: width_px + 'px',
            height: totalHeight + 'px',
            printBackground: true,
            scale: 1.0,
            preferCSSPageSize: true,
            displayHeaderFooter: false,
            margin: {
                top: 0,
                right: 0,
                bottom: 0,
                left: 0
            }
        });
        console.log(`PDF generated: ${outfile}`);

        await browser.close();
        console.log("Browser closed.");

        process.send({ success: true, path: outfile });
    } catch (error) {
        console.error("Error during PDF generation:", error.message);
        process.send({ success: false, error: error.message });
        process.exit(1);
    }
})();

