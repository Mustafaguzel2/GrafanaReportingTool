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
        
        // Add logo to the bottom right corner
        const logoPath = path.join(__dirname, '..', 'public', 'images', 'Reporting_A1_logo.png');
        const logoBase64 = fs.readFileSync(logoPath, { encoding: 'base64' });
        
        await page.evaluate((logoBase64) => {
            const logoContainer = document.createElement('div');
            logoContainer.style.cssText = `
                position: fixed;
                bottom: 15px;
                right: 15px;
                z-index: 9999;
                width: 100px;
                height: auto;
            `;
            
            const logo = document.createElement('img');
            logo.src = `data:image/png;base64,${logoBase64}`;
            logo.style.cssText = `
                width: 100%;
                height: auto;
                object-fit: contain;
            `;
            
            logoContainer.appendChild(logo);
            document.body.appendChild(logoContainer);

            // Add date container to bottom left
            const dateContainer = document.createElement('div');
            dateContainer.style.cssText = `
                position: fixed;
                bottom: 15px;
                left: 15px;
                z-index: 9999;
                width: 200px;
                text-align: center;
                font-family: Arial, sans-serif;
                font-size: 24px;
                color: #666;
                padding: 10px;
                border-radius: 4px;
            `;
            
            const currentDate = new Date().toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
            
            dateContainer.textContent = currentDate;
            document.body.appendChild(dateContainer);
        }, logoBase64);
        

        // Hide unnecessary UI elements but preserve important dashboard components
        await page.evaluate(() => {
            // Hide info corners, resize handles and any other UI clutter
            let infoCorners = document.getElementsByClassName('panel-info-corner');
            for (let el of infoCorners) {
                el.hidden = true;
            }
            let resizeHandles = document.getElementsByClassName('react-resizable-handle');
            for (let el of resizeHandles) {
                el.hidden = true;
            }
            
            // Hide only non-essential UI elements
            const hideSelectors = [
                '.navbar', '.sidemenu', '.dashboard-settings', '.submenu-controls',
                '.gf-form-inline', '.alert-rule-item__icon',
                '.page-toolbar', '.footer',
                '.css-1bavtc9',
                '.css-1r4g60'
            ];
            
            hideSelectors.forEach(selector => {
                const elements = document.querySelectorAll(selector);
                elements.forEach(el => {
                    if (el) el.style.display = 'none';
                });
            });
            
            // Preserve layout but make it more compact
            const panels = document.querySelectorAll('.panel-container');
            panels.forEach(panel => {
                if (panel) {
                    // Preserve the aspect ratio of panels and align with adjacent panels
                    panel.style.marginBottom = '5px';
                    panel.style.overflow = 'visible'; // Ensure axes labels are visible
                    panel.style.display = 'flex';
                    panel.style.justifyContent = 'center'; // Center horizontally
                    panel.style.alignItems = 'stretch'; // Stretch to match height
                    panel.style.width = '100%'; // Full width
                    
                    // Make sure gauge and chart content is visible
                    const gaugeContent = panel.querySelectorAll('.gauge-value-container, .gauge-value');
                    gaugeContent.forEach(el => {
                        if (el) {
                            el.style.visibility = 'visible';
                            el.style.opacity = '1';
                        }
                    });
                    
                    // Ensure axis labels are visible
                    const axisLabels = panel.querySelectorAll('.axis-labels, .flot-x-axis, .flot-y-axis');
                    axisLabels.forEach(el => {
                        if (el) {
                            el.style.visibility = 'visible';
                            el.style.opacity = '1';
                        }
                    });
                }
            });
            
            // Make sure the dashboard container maintains proper aspect ratio
            const dashContainer = document.querySelector('.dashboard-container');
            if (dashContainer) {
                dashContainer.style.maxWidth = '100%';
                dashContainer.style.margin = '0 auto';
                dashContainer.style.padding = '20px';
                dashContainer.style.display = 'grid';
                dashContainer.style.gridTemplateColumns = 'repeat(auto-fit, minmax(300px, 1fr))';
                dashContainer.style.gap = '20px';
                dashContainer.style.alignItems = 'center';
                dashContainer.style.justifyContent = 'center';
                dashContainer.style.position = 'relative';
                dashContainer.style.left = '50%';
                dashContainer.style.transform = 'translateX(-50%)';
            }
            
            // Ensure graph data is visible
            const graphContent = document.querySelectorAll('.graph-panel, .flot-base, .flot-text, .graph-legend');
            graphContent.forEach(el => {
                if (el) {
                    el.style.visibility = 'visible';
                    el.style.opacity = '1';
                }
            });
        });

        let dashboardName = 'output_grafana';
        let date = new Date().toISOString().split('T')[0];
        let addRandomStr = false;

        if (process.env.EXTRACT_DATE_AND_DASHBOARD_NAME_FROM_HTML_PANEL_ELEMENTS === 'true') {
            console.log("Extracting dashboard name and date from the HTML page...");
            let scrapedDashboardName = await page.evaluate(() => {
                const dashboardElement = document.getElementById('display_actual_dashboard_title');
                return dashboardElement ? dashboardElement.innerText.trim() : null;
            });

            let scrapedDate = await page.evaluate(() => {
                const dateElement = document.getElementById('display_actual_date');
                return dateElement ? dateElement.innerText.trim() : null;
            });

            let scrapedPanelName = await page.evaluate(() => {
                const scrapedPanelName = document.querySelectorAll('h6');
                if (scrapedPanelName.length > 1) { // Multiple panels detected
                    console.log("Multiple panels detected. Unable to fetch a unique panel name. Using default value.")
                    return null;
                }
                if (scrapedPanelName[0] && scrapedPanelName[0].innerText.trim() === '') {
                    console.log("Empty panel name detected. Using default value.")
                    return null;
                }
                return scrapedPanelName[0] ? scrapedPanelName[0].innerText.trim() : null;
            });

            if (scrapedPanelName && !scrapedDashboardName) {
                console.log("Panel name fetched:", scrapedPanelName);
                dashboardName = scrapedPanelName;
                addRandomStr = false;
            } else if (!scrapedDashboardName) {
                console.log("Dashboard name not found. Using default value.");
                addRandomStr = true;
            } else {
                console.log("Dashboard name fetched:", scrapedDashboardName);
                dashboardName = scrapedDashboardName;
            }

            if (scrapedPanelName && !scrapedDate) {
                const urlParts = new URL(url);
                const from = urlParts.searchParams.get('from');
                const to = urlParts.searchParams.get('to');
                if (from && to) {
                    const fromDate = isNaN(from) ? from.replace(/[^\w\s-]/g, '_') : new Date(parseInt(from)).toISOString().split('T')[0];
                    const toDate = isNaN(to) ? to.replace(/[^\w\s-]/g, '_') : new Date(parseInt(to)).toISOString().split('T')[0];
                    date = `${fromDate}_to_${toDate}`;
                } else {
                    // using date in URL
                    date = new Date().toISOString().split('T')[0];
                }
            } else if (!scrapedDate) {
                console.log("Date not found. Using default value.");
            } else {
                console.log("Date fetched:", date);
                date = scrapedDate;
            }
        } else {
            console.log("Extracting dashboard name and date from the URL...");
            const urlParts = new URL(url);
            const pathSegments = urlParts.pathname.split('/');
            dashboardName = pathSegments[pathSegments.length - 1] || dashboardName;
            const from = urlParts.searchParams.get('from');
            const to = urlParts.searchParams.get('to');
            if (from && to) {
                const fromDate = isNaN(from) ? from.replace(/[^\w\s-]/g, '_') : new Date(parseInt(from)).toISOString().split('T')[0];
                const toDate = isNaN(to) ? to.replace(/[^\w\s-]/g, '_') : new Date(parseInt(to)).toISOString().split('T')[0];
                date = `${fromDate}_to_${toDate}`;
            } else {
                date = new Date().toISOString().split('T')[0];
            }
            console.log("Dashboard name fetched from URL:", dashboardName);
            console.log("Trying to fetch the panel name from the page...")
            let scrapedPanelName = await page.evaluate(() => {
                const scrapedPanelName = document.querySelectorAll('h6');
                console.log(scrapedPanelName)
                if (scrapedPanelName.length > 1) { // Multiple panels detected
                    console.log("Multiple panels detected. Unable to fetch a unique panel name. Using default value.")
                    return null;
                }
                if (scrapedPanelName[0] && scrapedPanelName[0].innerText.trim() === '') {
                    console.log("Empty panel name detected. Using default value.")
                    return null;
                }
                return scrapedPanelName[0] ? scrapedPanelName[0].innerText.trim() : null;
            });

            if (scrapedPanelName) {
                console.log("Panel name fetched:", scrapedPanelName);
                dashboardName = scrapedPanelName;
                addRandomStr = false;
            }

            console.log("Date fetched from URL:", date);
        }

        outfile = `./output/${dashboardName.replace(/\s+/g, '_')}_${date.replace(/\s+/g, '_')}${addRandomStr ? '_' + Math.random().toString(36).substring(7) : ''}.pdf`;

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
            const filename = `./debug/debug_${dashboardName.replace(/\s+/g, '_')}_${date.replace(/\s+/g, '_')}${'_' + Math.random().toString(36).substring(7)}.html`;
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
        
        // Set viewport higher than needed first to make sure all content loads
        await page.setViewport({
            width: width_px,
            height: totalHeight,
            deviceScaleFactor: 2,
            isMobile: false
        });
        
        // Another scroll to ensure all content is loaded with new viewport
        await page.evaluate(async () => {
            const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
            
            // Force all charts to render by triggering resize events
            window.dispatchEvent(new Event('resize'));
            // Scroll through the page again more slowly
            const fullHeight = document.documentElement.scrollHeight;
            const scrollStep = 100;
            for (let i = 0; i < fullHeight; i += scrollStep) {
                window.scrollTo(0, i);
                await sleep(50);
            }
            
            // Back to top
            window.scrollTo(0, 0);
        });

        console.log("Generating PDF...");
        await page.pdf({
            path: outfile,
            width: width_px + 'px',
            height: totalHeight + 'px',
            printBackground: true,
            scale: 0.9,
            preferCSSPageSize: false,
            displayHeaderFooter: false,
            margin: {top: 0, right: 0, bottom: 5, left: 5}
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

