const puppeteer = require('puppeteer');
const fs = require('fs');

async function takeScreenshots() {
  console.log('Launching browser...');

  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu']
  });
  
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    
    console.log('Navigating to localhost:3000...');
    await page.goto('http://localhost:3000', { waitUntil: 'load', timeout: 15000 });
    
    console.log('Waiting for page to settle...');
    await new Promise(r => setTimeout(r, 3000)); // Simple wait instead of networkidle
    
    console.log('Taking full page screenshot...');
    await page.screenshot({ 
      path: 'screenshot-fullpage.png',
      fullPage: true 
    });
    console.log('✓ Saved: screenshot-fullpage.png');
    
    console.log('Taking viewport screenshot...');
    await page.screenshot({ 
      path: 'screenshot-viewport.png'
    });
    console.log('✓ Saved: screenshot-viewport.png');
    
    const screenshotPath = require('path').join(__dirname, 'screenshot-fullpage.png');
    console.log(`\nScreenshot ready at: ${screenshotPath}`);
    
  } finally {
    await browser.close();
  }
}

takeScreenshots().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
