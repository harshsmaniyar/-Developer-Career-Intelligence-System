function generate90DayRoadmap(marketFit, repoAnalyses) {
  const weaknesses = [];
  const avgModularity = average(repoAnalyses.map(r => r.modularity.score));
  const avgTests = average(repoAnalyses.map(r => r.testCoverage.score));
  const avgComplexity = average(repoAnalyses.filter(r => r.complexity).map(r => r.complexity.score));

  if (avgTests < 5) weaknesses.push('Testing and TDD');
  if (avgModularity < 6) weaknesses.push('Software Architecture & Modularity');
  if (avgComplexity < 7) weaknesses.push('Clean Code and Single Responsibility');

  const roadmap = [
    { 
        week: 1, 
        goal: `Master ${weaknesses[0] || 'Clean Code'}`, 
        milestone: repoAnalyses.find(r => r.complexity && r.complexity.longFunctions > 0) 
            ? `Refactor long functions in ${repoAnalyses.find(r => r.complexity.longFunctions > 0).name}` 
            : 'Refactor one major project for better readability' 
    },
    { 
        week: 4, 
        goal: `Implement ${weaknesses[1] || 'Advanced Testing'}`, 
        milestone: avgTests < 5 ? 'Achieve 80% coverage on your most popular repo' : 'Implement Integration/E2E tests' 
    },
    { week: 8, goal: 'Advanced System Design', milestone: 'Build a distributed system component' },
    { week: 12, goal: 'Market Readiness', milestone: `Target ${marketFit.qualifiedRoles[0]} roles with updated portfolio` }
  ];

  return roadmap;
}

function generateResumeBullets(repoAnalyses) {
  const topRepo = repoAnalyses.sort((a, b) => b.modularity.score - a.modularity.score)[0];
  const testHeavyRepo = repoAnalyses.sort((a, b) => b.testCoverage.score - a.testCoverage.score)[0];
  
  const bullets = [
    `Architected ${topRepo.name} using modular principles, achieving a high degree of separation of concerns.`,
    `Maintained high code quality across ${repoAnalyses.length} public repositories with consistent naming and structure.`
  ];

  if (testHeavyRepo && testHeavyRepo.testCoverage.score > 5) {
      bullets.push(`Prioritized reliability in ${testHeavyRepo.name} by implementing a comprehensive test suite.`);
  }

  const cleanRepo = repoAnalyses.find(r => r.complexity && r.complexity.score > 8);
  if (cleanRepo) {
      bullets.push(`Demonstrated mastery of Clean Code principles in ${cleanRepo.name}, maintaining low cyclomatic complexity.`);
  }

  return bullets;
}

function average(arr) {
  const filtered = arr.filter(n => typeof n === 'number' && !isNaN(n));
  return filtered.length ? filtered.reduce((a, b) => a + b, 0) / filtered.length : 0;
}

module.exports = { generate90DayRoadmap, generateResumeBullets };
