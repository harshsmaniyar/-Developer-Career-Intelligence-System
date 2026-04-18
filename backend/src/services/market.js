/**
 * Simulates market comparison logic with role-specific benchmarks
 */
function calculateMarketFit(repoAnalyses, profile) {
  // Filter out failed analyses to prevent crashes
  const successfulAnalyses = repoAnalyses.filter(r => !r.error);

  if (successfulAnalyses.length === 0) {
      return {
          overallScore: 0,
          level: 'N/A',
          roleType: 'N/A',
          qualifiedRoles: [],
          percentileRanking: 0,
          salaryGap: 0
      };
  }

  const avgScores = {
    modularity: average(successfulAnalyses.map(r => r.modularity.score)),
    testCoverage: average(successfulAnalyses.map(r => r.testCoverage.score)),
    documentation: average(successfulAnalyses.map(r => r.documentation.score)),
    naming: average(successfulAnalyses.map(r => r.naming.score)),
    security: average(successfulAnalyses.map(r => r.security.score)),
    complexity: average(successfulAnalyses.filter(r => r.complexity).map(r => r.complexity.score)) || 10
  };

  const overallScore = average(Object.values(avgScores));
  
  // Determine primary role based on patterns and dependencies
  const isBackend = successfulAnalyses.some(r => r.patterns.mvc || (r.patterns.microservices));
  const isFrontend = successfulAnalyses.some(r => r.name.toLowerCase().includes('ui') || r.name.toLowerCase().includes('frontend'));
  
  let roleType = 'Fullstack';
  if (isBackend && !isFrontend) roleType = 'Backend';
  if (isFrontend && !isBackend) roleType = 'Frontend';

  let level = 'Junior';
  if (overallScore > 8.5) level = 'Senior';
  else if (overallScore > 6) level = 'Mid-level';

  const qualifiedRoles = getQualifiedRoles(level, roleType);

  return {
    overallScore: Math.round(overallScore * 10) / 10,
    level,
    roleType,
    qualifiedRoles,
    percentileRanking: getPercentileRanking(overallScore, level),
    salaryGap: calculateSalaryGap(level, roleType)
  };
}

function getQualifiedRoles(level, roleType) {
    const roles = [];
    if (level === 'Senior') {
        roles.push(`Senior ${roleType} Engineer`, 'Technical Lead', 'Software Architect');
    } else if (level === 'Mid-level') {
        roles.push(`${roleType} Developer`, 'Software Engineer');
    } else {
        roles.push(`Junior ${roleType} Developer`, 'Associate Engineer');
    }
    return roles;
}

function average(arr) {
  const filtered = arr.filter(n => typeof n === 'number' && !isNaN(n));
  return filtered.length ? filtered.reduce((a, b) => a + b, 0) / filtered.length : 0;
}

function getPercentileRanking(score, level) {
  // Simulated ranking logic relative to experience level
  let base = 50;
  if (score > 8) base = 85;
  if (score < 4) base = 15;
  
  // Seniors with high scores are rarer
  if (level === 'Senior' && score > 9) return 98;
  
  return Math.round(base + (Math.random() * 5)); 
}

function calculateSalaryGap(level, roleType) {
  const benchmarks = {
    'Frontend': { 'Junior': 70000, 'Mid-level': 105000, 'Senior': 145000 },
    'Backend': { 'Junior': 75000, 'Mid-level': 115000, 'Senior': 160000 },
    'Fullstack': { 'Junior': 72000, 'Mid-level': 110000, 'Senior': 155000 },
    'N/A': { 'Junior': 0, 'Mid-level': 0, 'Senior': 0 }
  };
  
  const current = benchmarks[roleType][level] || 0;
  const nextLevel = level === 'Junior' ? 'Mid-level' : (level === 'Mid-level' ? 'Senior' : 'Staff/Principal');
  const target = (benchmarks[roleType] && benchmarks[roleType][nextLevel]) ? benchmarks[roleType][nextLevel] : (benchmarks[roleType] ? benchmarks[roleType]['Senior'] * 1.3 : 0);

  return Math.round(target - current);
}

module.exports = { calculateMarketFit };
