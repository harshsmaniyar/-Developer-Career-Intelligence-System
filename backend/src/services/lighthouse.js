const puppeteer = require('puppeteer');
const { URL } = require('url');

async function performLighthouseAudit(url) {
  let browser;
  try {
    // Dynamic import for ESM lighthouse in CommonJS
    const { default: lighthouse } = await import('lighthouse');

    browser = await puppeteer.launch({
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
      headless: true,
    });

    const { lhr } = await lighthouse(url, {
      port: (new URL(browser.wsEndpoint())).port,
      output: 'json',
      logLevel: 'info',
      onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
    });

    const report = {
      performance: Math.round(lhr.categories.performance.score * 100),
      accessibility: Math.round(lhr.categories.accessibility.score * 100),
      bestPractices: Math.round(lhr.categories['best-practices'].score * 100),
      seo: Math.round(lhr.categories.seo.score * 100),
      metrics: {
        fcp: lhr.audits['first-contentful-paint'].displayValue,
        lcp: lhr.audits['largest-contentful-paint'].displayValue,
        cls: lhr.audits['cumulative-layout-shift'].displayValue,
      },
      accessibilityIssues: lhr.audits['accesskeys'].details || [],
      responsiveScore: lhr.audits['viewport'].score ? 10 : 5,
    };

    return report;
  } catch (error) {
    console.error('Lighthouse audit failed:', error.message);
    return { error: 'Failed to perform audit', details: error.message };
  } finally {
    if (browser) await browser.close();
  }
}

module.exports = { performLighthouseAudit };
