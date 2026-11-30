const puppeteer = require('puppeteer');

async function takeScreenshots() {
  console.log('Launching browser...');

  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  console.log('Opening page...');
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  
  console.log('Navigating to localhost:3000...');
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle0', timeout: 30000 });
  
  // Wait a moment for any animations to complete
  await new Promise(r => setTimeout(r, 1000));
  
  // Screenshot 1: Full page (captures everything)
  console.log('Taking full page screenshot...');
  await page.screenshot({ 
    path: 'screenshot-fullpage.png',
    fullPage: true 
  });
  console.log('✓ Saved: screenshot-fullpage.png');
  
  // Screenshot 2: Top portion with launch banner
  console.log('Taking launch banner screenshot...');
  await page.screenshot({ 
    path: 'screenshot-launch-banner.png',
    clip: { x: 0, y: 0, width: 1280, height: 200 }
  });
  console.log('✓ Saved: screenshot-launch-banner.png');
  
  // Screenshot 3: Hero section (viewport)
  console.log('Taking hero section screenshot...');
  await page.screenshot({ 
    path: 'screenshot-hero-section.png'
  });
  console.log('✓ Saved: screenshot-hero-section.png');
  
  // Scroll to make sure CTA buttons are visible and take another shot
  console.log('Taking hero with CTA screenshot...');
  await page.evaluate(() => window.scrollTo(0, 100));
  await new Promise(r => setTimeout(r, 500));
  await page.screenshot({ 
    path: 'screenshot-hero-with-cta.png'
  });
  console.log('✓ Saved: screenshot-hero-with-cta.png');
  
  await browser.close();
  console.log('\nAll screenshots saved!');
}

takeScreenshots().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
