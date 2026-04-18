let currentAuditId = null;

document.getElementById('startAuditBtn').addEventListener('click', startAudit);
document.getElementById('rewriteResumeBtn').addEventListener('click', rewriteResume);

async function startAudit() {
    const githubUsername = document.getElementById('githubUsername').value;
    const liveAppUrl = document.getElementById('liveAppUrl').value;

    if (!githubUsername) {
        alert('Please enter a GitHub username');
        return;
    }

    showLoading(true);

    try {
        const response = await fetch('http://localhost:3000/api/audit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ githubUsername, liveAppUrl })
        });

        const data = await response.json();
        currentAuditId = data.auditId;

        pollStatus(currentAuditId);
    } catch (error) {
        console.error('Audit failed:', error);
        showLoading(false);
    }
}

async function pollStatus(id) {
    const interval = setInterval(async () => {
        try {
            const response = await fetch(`http://localhost:3000/api/audit/${id}`);
            const data = await response.json();

            if (data.status === 'completed') {
                clearInterval(interval);
                renderDashboard(data.results);
                showLoading(false);
            } else if (data.status === 'failed') {
                clearInterval(interval);
                alert('Audit failed');
                showLoading(false);
            }
        } catch (error) {
            console.error('Polling failed:', error);
            clearInterval(interval);
            showLoading(false);
        }
    }, 2000);
}

function showLoading(show) {
    document.getElementById('loading').classList.toggle('hidden', !show);
    document.getElementById('dashboard').classList.toggle('hidden', show);
}

function renderDashboard(results) {
    document.getElementById('dashboard').classList.remove('hidden');

    const market = results.marketFit;
    document.getElementById('skillLevel').innerText = market.level;
    document.getElementById('percentile').innerText = market.percentileRanking + '%';
    document.getElementById('salaryGap').innerText = '$' + market.salaryGap.toLocaleString();

    // Render Repos
    const repoList = document.getElementById('repoList');
    repoList.innerHTML = results.repoAnalyses.map(repo => `
        <div class="repo-item">
            <h3>${repo.name}</h3>
            <p>Modularity: <span class="score-badge ${getScoreClass(repo.modularity.score)}">${repo.modularity.score}/10</span> - ${repo.modularity.feedback}</p>
            <p>Tests: <span class="score-badge ${getScoreClass(repo.testCoverage.score)}">${repo.testCoverage.score}/10</span> - ${repo.testCoverage.feedback}</p>
            <p>Security: <span class="score-badge ${getScoreClass(repo.security.score)}">${repo.security.score}/10</span> - ${repo.security.feedback}</p>
        </div>
    `).join('');

    // Render Lighthouse
    if (results.lighthouseAudit) {
        const lh = results.lighthouseAudit;
        document.getElementById('lighthouseResults').innerHTML = `
            <div class="summary-cards">
                <div class="card"><h4>Perf</h4><p>${lh.performance}</p></div>
                <div class="card"><h4>A11y</h4><p>${lh.accessibility}</p></div>
                <div class="card"><h4>Best Prac</h4><p>${lh.bestPractices}</p></div>
            </div>
            <p>FCP: ${lh.metrics.fcp}</p>
            <p>LCP: ${lh.metrics.lcp}</p>
        `;
    } else {
        document.getElementById('lighthouseResults').innerText = 'No live app URL provided.';
    }

    // Render Market Fit
    document.getElementById('marketComparison').innerHTML = `
        <h3>Qualified Roles</h3>
        <ul>${market.qualifiedRoles.map(role => `<li>${role}</li>`).join('')}</ul>
        <p>Your current skill level is ${market.level}. Fixing critical issues could increase your salary by $${market.salaryGap.toLocaleString()}.</p>
    `;

    // Render Roadmap
    document.getElementById('roadmapList').innerHTML = results.roadmap.map(step => `
        <div class="card" style="margin-bottom: 10px; text-align: left;">
            <strong>Week ${step.week}: ${step.goal}</strong>
            <p>Milestone: ${step.milestone}</p>
        </div>
    `).join('');

    // Render Resume
    renderResume(results.resumeBullets);
}

function renderResume(bullets) {
    document.getElementById('resumeBullets').innerHTML = bullets.map(b => `<li>${b}</li>`).join('');
}

async function rewriteResume() {
    if (!currentAuditId) return;
    
    try {
        const response = await fetch('http://localhost:3000/api/rewrite-resume', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ auditId: currentAuditId })
        });
        const data = await response.json();
        renderResume(data.bulletPoints);
    } catch (error) {
        console.error('Resume rewrite failed:', error);
    }
}

function getScoreClass(score) {
    if (score >= 8) return 'score-good';
    if (score >= 5) return 'score-mid';
    return 'score-bad';
}

function openTab(evt, tabName) {
    const tabcontents = document.getElementsByClassName("tab-content");
    for (let i = 0; i < tabcontents.length; i++) {
        tabcontents[i].classList.remove("active");
    }
    const tablinks = document.getElementsByClassName("tab-link");
    for (let i = 0; i < tablinks.length; i++) {
        tablinks[i].classList.remove("active");
    }
    document.getElementById(tabName).classList.add("active");
    evt.currentTarget.classList.add("active");
}
