const axios = require('axios');

const GITHUB_API_BASE = 'https://api.github.com';

/**
 * Fetches user profile and public repositories
 */
async function fetchGitHubData(username, token = null) {
  const headers = {};
  if (token) {
    headers['Authorization'] = `token ${token}`;
  }

  try {
    const userResponse = await axios.get(`${GITHUB_API_BASE}/users/${username}`, { headers });
    const reposResponse = await axios.get(`${GITHUB_API_BASE}/users/${username}/repos?per_page=100&sort=updated`, { headers });

    return {
      profile: userResponse.data,
      repositories: reposResponse.data
    };
  } catch (error) {
    console.error('Error fetching GitHub data:', error.message);
    throw error;
  }
}

/**
 * Analyzes repository structure and content
 */
async function analyzeRepository(repo, token = null) {
  const headers = {};
  if (token) {
    headers['Authorization'] = `token ${token}`;
  }

  try {
    // Fetch repository tree (recursive) to see file structure
    const treeResponse = await axios.get(
      `${GITHUB_API_BASE}/repos/${repo.full_name}/git/trees/${repo.default_branch || 'main'}?recursive=1`,
      { headers }
    ).catch(() => ({ data: { tree: [] } }));

    const files = treeResponse.data.tree;
    
    // Fetch package.json if it exists
    const packageJsonFile = files.find(f => f.path === 'package.json');
    let dependencies = [];
    if (packageJsonFile) {
        try {
            const contentResponse = await axios.get(`${GITHUB_API_BASE}/repos/${repo.full_name}/contents/package.json`, { headers });
            const content = Buffer.from(contentResponse.data.content, 'base64').toString();
            const packageJson = JSON.parse(content);
            dependencies = Object.keys(packageJson.dependencies || {}).concat(Object.keys(packageJson.devDependencies || {}));
        } catch (e) {
            console.warn(`Could not parse package.json for ${repo.name}`);
        }
    }

    // Complexity check on a sample main file
    let complexity = { score: 10, longFunctions: 0 };
    const mainFile = files.find(f => f.path.match(/^(index|main|app)\.(js|py|ts)$/));
    if (mainFile) {
        try {
            const contentResponse = await axios.get(`${GITHUB_API_BASE}/repos/${repo.full_name}/contents/${mainFile.path}`, { headers });
            const content = Buffer.from(contentResponse.data.content, 'base64').toString();
            complexity = detectComplexity(content);
        } catch (e) {
            console.warn(`Could not analyze complexity for ${mainFile.path}`);
        }
    }
    
    return {
      name: repo.name,
      modularity: analyzeModularity(files),
      testCoverage: analyzeTestCoverage(files),
      documentation: analyzeDocumentation(files),
      naming: analyzeNaming(files),
      security: securityScan(files),
      patterns: detectPatterns(files, dependencies),
      complexity
    };
  } catch (error) {
    console.error(`Error analyzing repo ${repo.name}:`, error.message);
    return { name: repo.name, error: error.message };
  }
}

function detectComplexity(content) {
    const lines = content.split('\n');
    let longFunctions = 0;
    let currentFuncLength = 0;
    let inFunc = false;

    lines.forEach(line => {
        if (line.match(/(function|=>|\)\s*{)/)) {
            inFunc = true;
            currentFuncLength = 0;
        }
        if (inFunc) {
            currentFuncLength++;
            if (line.includes('}')) {
                if (currentFuncLength > 50) longFunctions++;
                inFunc = false;
            }
        }
    });

    return {
        score: Math.max(10 - longFunctions * 2, 2),
        longFunctions,
        feedback: longFunctions > 0 ? `Found ${longFunctions} suspiciously long functions. Senior engineers favor smaller, single-responsibility functions.` : 'Good function sizing.'
    };
}

function analyzeModularity(files) {
  const folderCount = files.filter(f => f.type === 'tree').length;
  const fileCount = files.filter(f => f.type === 'blob').length;
  
  let score = 5;
  if (folderCount > 3) score += 2;
  if (fileCount / (folderCount || 1) < 10) score += 2; 

  return {
    score: Math.min(score, 10),
    feedback: score > 7 ? 'Good modularity' : 'Consider organizing code into more subdirectories.'
  };
}

function analyzeTestCoverage(files) {
  const testFiles = files.filter(f => 
    f.path.includes('test') || 
    f.path.includes('spec') || 
    f.path.includes('__tests__')
  );
  
  const score = testFiles.length > 0 ? Math.min(5 + testFiles.length, 10) : 1;
  
  return {
    score,
    hasTests: testFiles.length > 0,
    feedback: testFiles.length > 0 ? `Found ${testFiles.length} test files.` : 'No test files detected. Adding tests is crucial for senior-level roles.'
  };
}

function analyzeDocumentation(files) {
  const hasReadme = files.some(f => f.path.toLowerCase().includes('readme.md'));
  const hasDocs = files.some(f => f.path.toLowerCase().includes('docs/'));
  
  let score = 2;
  if (hasReadme) score += 5;
  if (hasDocs) score += 3;

  return {
    score,
    feedback: hasReadme ? 'README found.' : 'Missing README.md. Documentation is key for collaboration.'
  };
}

function analyzeNaming(files) {
  const fileNames = files.filter(f => f.type === 'blob').map(f => f.path.split('/').pop());
  const camelCase = fileNames.filter(n => /^[a-z]+([A-Z][a-z]+)*\.[a-z]+$/.test(n)).length;
  const snakeCase = fileNames.filter(n => /^[a-z]+(_[a-z]+)*\.[a-z]+$/.test(n)).length;
  const kebabCase = fileNames.filter(n => /^[a-z]+(-[a-z]+)*\.[a-z]+$/.test(n)).length;

  const max = Math.max(camelCase, snakeCase, kebabCase);
  const score = (max / (fileNames.length || 1)) * 10;

  return {
    score: Math.round(score) || 5,
    feedback: score > 7 ? 'Consistent naming conventions.' : 'Mix of naming conventions detected. Stick to one.'
  };
}

function securityScan(files) {
  const sensitiveFiles = files.filter(f => 
    f.path.includes('.env') || 
    f.path.includes('key.pem') || 
    f.path.includes('credentials.json')
  );

  return {
    score: sensitiveFiles.length === 0 ? 10 : 2,
    issues: sensitiveFiles.map(f => f.path),
    feedback: sensitiveFiles.length === 0 ? 'No obvious secrets exposed.' : 'Warning: Potential secrets exposed in repository.'
  };
}

function detectPatterns(files, dependencies) {
  const hasMvc = files.some(f => f.path.includes('controller')) && files.some(f => f.path.includes('model'));
  const hasMicroservices = dependencies.includes('docker') || dependencies.includes('kubernetes') || (files.some(f => f.path.includes('services/')) && files.length > 100);

  return {
    mvc: hasMvc,
    microservices: hasMicroservices,
    score: hasMvc || hasMicroservices ? 8 : 5
  };
}

module.exports = {
  fetchGitHubData,
  analyzeRepository
};
