const githubService = require('../services/github');
const lighthouseService = require('../services/lighthouse');
const marketService = require('../services/market');
const feedbackUtils = require('../utils/feedback');

// In-memory store for audit results
const audits = new Map();

exports.startAudit = async (req, res, next) => {
  try {
    const { githubUsername, liveAppUrl } = req.body;
    
    if (!githubUsername) {
      return res.status(400).json({ error: 'GitHub username is required' });
    }

    const auditId = Date.now().toString();
    
    audits.set(auditId, {
      id: auditId,
      status: 'processing',
      githubUsername,
      progress: 0,
      results: null
    });

    // Start background analysis
    performFullAudit(auditId, githubUsername, liveAppUrl).catch(err => {
      console.error(`Audit ${auditId} failed:`, err);
      const audit = audits.get(auditId);
      if (audit) {
        audit.status = 'failed';
        audit.error = err.message;
      }
    });

    res.status(202).json({ auditId, message: 'Audit started' });
    
  } catch (error) {
    next(error);
  }
};

async function performFullAudit(auditId, username, liveAppUrl) {
  const audit = audits.get(auditId);
  
  // 1. GitHub Data Ingestion
  const { profile, repositories } = await githubService.fetchGitHubData(username, process.env.GITHUB_TOKEN);
  
  // 2. Code Quality Analysis (Parallelize for performance)
  // Limited to top 10 repos for demo/speed if many exist, or all up to 50
  const reposToAnalyze = repositories.slice(0, 50);
  const repoAnalyses = await Promise.all(
    reposToAnalyze.map(repo => githubService.analyzeRepository(repo, process.env.GITHUB_TOKEN))
  );

  // 3. Live App Audit
  let lighthouseAudit = null;
  if (liveAppUrl) {
    lighthouseAudit = await lighthouseService.performLighthouseAudit(liveAppUrl);
  }

  // 4. Market Comparison
  const marketFit = marketService.calculateMarketFit(repoAnalyses, profile);

  // 5. Feedback Generation
  const roadmap = feedbackUtils.generate90DayRoadmap(marketFit, repoAnalyses);
  const resumeBullets = feedbackUtils.generateResumeBullets(repoAnalyses);

  audit.status = 'completed';
  audit.progress = 100;
  audit.results = {
    profile,
    repoAnalyses,
    lighthouseAudit,
    marketFit,
    roadmap,
    resumeBullets
  };
}

exports.getAuditStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const audit = audits.get(id);

    if (!audit) {
      return res.status(404).json({ error: 'Audit not found' });
    }

    res.status(200).json(audit);
  } catch (error) {
    next(error);
  }
};

exports.rewriteResume = async (req, res, next) => {
  try {
    const { auditId } = req.body;
    const audit = audits.get(auditId);

    if (!audit || audit.status !== 'completed') {
      return res.status(400).json({ error: 'Valid completed audit required' });
    }

    const bulletPoints = feedbackUtils.generateResumeBullets(audit.results.repoAnalyses);
    res.status(200).json({ bulletPoints });
  } catch (error) {
    next(error);
  }
};
