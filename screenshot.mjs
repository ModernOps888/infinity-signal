import puppeteer from 'puppeteer';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function capture() {
  const browser = await puppeteer.launch({ 
    headless: true,
    defaultViewport: { width: 1920, height: 1080 },
    args: ['--no-sandbox']
  });
  
  const page = await browser.newPage();
  
  // Dashboard view
  await page.goto('http://localhost:3001', { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 5000)); // wait for sparklines + data
  await page.screenshot({ 
    path: path.join(__dirname, 'docs', 'screenshot-dashboard.png'),
    fullPage: false 
  });
  console.log('Dashboard screenshot saved');

  // Click on SPY for analysis view
  await page.click('button[data-symbol="SPY"]').catch(() => {
    // Try clicking the first instrument button
    return page.evaluate(() => {
      const buttons = document.querySelectorAll('button');
      for (const b of buttons) {
        if (b.textContent?.includes('SPY')) { b.click(); return; }
      }
    });
  });
  await new Promise(r => setTimeout(r, 4000)); // wait for analysis
  await page.screenshot({ 
    path: path.join(__dirname, 'docs', 'screenshot-analysis.png'),
    fullPage: false 
  });
  console.log('Analysis screenshot saved');

  await browser.close();
}

capture().catch(e => { console.error(e); process.exit(1); });
