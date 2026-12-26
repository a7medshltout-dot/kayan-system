// منطق لوحة المدير العام (dashboard.html): KPI · تحليل البيانات · مقارنة الفروع الأربعة · مقارنة الدكاترة

let dashUser = null;

function isInPeriod(isoDate, period) {
    if (!period || period === 'all') return true;
    const today = getTodayISO();
    if (!isoDate) return false;
    if (period === 'today') return isoDate === today;

    const d = new Date(isoDate + 'T00:00:00');
    const now = new Date(today + 'T00:00:00');
    const diffDays = (now - d) / (1000 * 60 * 60 * 24);
    if (period === 'week') return diffDays >= 0 && diffDays <= 7;
    if (period === 'month') return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    return true;
}

function getAnalyticsData() {
    const period = document.getElementById('periodFilter')?.value || 'all';
    const sessions = KayanStore.getSessions().filter(s => isInPeriod(s.date, period));
    const packages = KayanStore.getPackages().filter(p => isInPeriod(p.date, period));
    const expenses = KayanStore.getExpenses().filter(e => isInPeriod(e.date, period));
    const crm = KayanStore.getCRM().filter(c => isInPeriod(c.date, period));
    const doctors = KayanStore.getDoctors();
    return { period, sessions, packages, expenses, crm, doctors };
}

function computeBranchStats(data) {
    return KAYAN_BRANCHES.map(branch => {
        const bs = data.sessions.filter(s => s.branch === branch);
        const bp = data.packages.filter(p => p.branch === branch);
        const be = data.expenses.filter(e => e.branch === branch);

        const consults = bs.filter(s => s.type === 'كشف جديد' || s.type === 'إعادة كشف');
        const physio = bs.filter(s => s.type === 'جلسة علاج طبيعي' || s.type === 'متابعة باقة');
        const nutrition = bs.filter(s => String(s.type).includes('تغذية'));

        const consultRev = consults.reduce((a, b) => a + (Number(b.paid) || 0), 0);
        const physioRev = physio.reduce((a, b) => a + (Number(b.paid) || 0), 0);
        const nutritionRev = nutrition.reduce((a, b) => a + (Number(b.paid) || 0), 0);
        const pkgRev = bp.reduce((a, b) => a + (Number(b.paid) || 0), 0);
        const totalRev = consultRev + physioRev + nutritionRev + pkgRev;
        const totalExp = be.reduce((a, b) => a + (Number(b.amount) || 0), 0);
        const net = totalRev - totalExp;

        return {
            branch,
            consultsCount: consults.length,
            physioCount: physio.length,
            nutritionCount: nutrition.length,
            pkgCount: bp.length,
            consultRev,
            physioRev,
            nutritionRev,
            pkgRev,
            totalRev,
            totalExp,
            net
        };
    });
}

function computeDoctorStats(data, branchFilter = '') {
    const sessions = branchFilter ? data.sessions.filter(s => s.branch === branchFilter) : data.sessions;
    const packages = branchFilter ? data.packages.filter(p => p.branch === branchFilter) : data.packages;

    const map = {};
    data.doctors.forEach(d => {
        map[d.name] = {
            name: d.name,
            field: d.field || 'كشف وجلسات',
            role: d.role || '',
            consults: 0,
            sessionsCount: 0,
            revenue: 0
        };
    });

    sessions.forEach(s => {
        const key = s.doctor || 'غير محدد';
        if (!map[key]) {
            map[key] = { name: key, field: '-', role: '', consults: 0, sessionsCount: 0, revenue: 0 };
        }
        if (String(s.type).includes('كشف')) map[key].consults += 1;
        else map[key].sessionsCount += 1;
        map[key].revenue += Number(s.paid) || 0;
    });

    packages.forEach(p => {
        const key = p.doctor || 'غير محدد';
        if (!map[key]) {
            map[key] = { name: key, field: '-', role: '', consults: 0, sessionsCount: 0, revenue: 0 };
        }
        map[key].revenue += Number(p.paid) || 0;
    });

    return Object.values(map)
        .filter(d => !branchFilter || d.consults > 0 || d.sessionsCount > 0 || d.revenue > 0 || doesDoctorWorkInBranch(data.doctors.find(x => x.name === d.name) || {}, branchFilter))
        .sort((a, b) => b.revenue - a.revenue || (b.consults + b.sessionsCount) - (a.consults + a.sessionsCount));
}

function renderDashboard() {
    const data = getAnalyticsData();
    const branchStats = computeBranchStats(data);
    const branchFilter = document.getElementById('docAnalyticsBranchFilter')?.value || '';
    const doctorStats = computeDoctorStats(data, branchFilter);

    const grandRev = branchStats.reduce((a, b) => a + b.totalRev, 0);
    const grandExp = branchStats.reduce((a, b) => a + b.totalExp, 0);
    const grandNet = grandRev - grandExp;
    const totalCases = data.sessions.length;
    const avgCaseValue = totalCases > 0 ? Math.round(grandRev / totalCases) : 0;

    const topBranch = [...branchStats].sort((a, b) => b.totalRev - a.totalRev)[0];
    const topDoctor = doctorStats[0];

    const attended = data.crm.filter(c => c.attended === 'حضر').length;
    const missed = data.crm.filter(c => c.attended === 'لم يحضر').length;
    const attendanceRate = (attended + missed) > 0 ? Math.round((attended / (attended + missed)) * 100) : 0;

    // 1) KPI Cards
    document.getElementById('kpiGrid').innerHTML = `
        <div class="kpi-card success">
            <div>
                <div class="kpi-label">إجمالي دخل الفروع</div>
                <div class="kpi-value">${formatCurrency(grandRev)}</div>
                <div class="kpi-sub">المصروفات: ${formatCurrency(grandExp)}</div>
            </div>
            <div class="kpi-icon">💰</div>
        </div>
        <div class="kpi-card gold">
            <div>
                <div class="kpi-label">صافي الربح</div>
                <div class="kpi-value">${formatCurrency(grandNet)}</div>
                <div class="kpi-sub">متوسط الحالة: ${formatCurrency(avgCaseValue)}</div>
            </div>
            <div class="kpi-icon">📈</div>
        </div>
        <div class="kpi-card">
            <div>
                <div class="kpi-label">أعلى فرع دخلاً</div>
                <div class="kpi-value" style="font-size:20px;">${topBranch ? escapeHtml(topBranch.branch) : '-'}</div>
                <div class="kpi-sub">${topBranch ? formatCurrency(topBranch.totalRev) : '-'}</div>
            </div>
            <div class="kpi-icon">🏆</div>
        </div>
        <div class="kpi-card nutrition">
            <div>
                <div class="kpi-label">أعلى دكتور دخلاً</div>
                <div class="kpi-value" style="font-size:18px;">${topDoctor ? escapeHtml(topDoctor.name) : '-'}</div>
                <div class="kpi-sub">${topDoctor ? formatCurrency(topDoctor.revenue) : '-'}</div>
            </div>
            <div class="kpi-icon">👨‍⚕️</div>
        </div>
        <div class="kpi-card">
            <div>
                <div class="kpi-label">معدل حضور خدمة العملاء</div>
                <div class="kpi-value">${attendanceRate}%</div>
                <div class="kpi-sub">حضر ${attended} من ${attended + missed}</div>
            </div>
            <div class="kpi-icon">📞</div>
        </div>
    `;

    // 2) Branch Visual Bars
    const maxBranchRev = Math.max(1, ...branchStats.map(b => b.totalRev));
    document.getElementById('branchesChartBody').innerHTML = branchStats.map(b => {
        const pct = Math.round((b.totalRev / maxBranchRev) * 100);
        return `
            <div class="bar-row">
                <div class="bar-row-top">
                    <span>فرع ${escapeHtml(b.branch)}</span>
                    <span>${formatCurrency(b.totalRev)}</span>
                </div>
                <div class="bar-track"><div class="bar-fill" style="width:${pct}%;"></div></div>
            </div>
        `;
    }).join('');

    // 3) Services Visual Bars
    const consultRev = branchStats.reduce((a, b) => a + b.consultRev, 0);
    const physioRev = branchStats.reduce((a, b) => a + b.physioRev, 0);
    const nutritionRev = branchStats.reduce((a, b) => a + b.nutritionRev, 0);
    const pkgRev = branchStats.reduce((a, b) => a + b.pkgRev, 0);
    const maxSrv = Math.max(1, consultRev, physioRev, nutritionRev, pkgRev);
    const services = [
        { label: 'الكشوفات', val: consultRev, cls: '' },
        { label: 'جلسات العلاج الطبيعي', val: physioRev, cls: 'success' },
        { label: 'التغذية العلاجية', val: nutritionRev, cls: 'nutrition' },
        { label: 'الباكدجات', val: pkgRev, cls: '' }
    ];
    document.getElementById('servicesChartBody').innerHTML = services.map(s => `
        <div class="bar-row">
            <div class="bar-row-top"><span>${s.label}</span><span>${formatCurrency(s.val)}</span></div>
            <div class="bar-track"><div class="bar-fill ${s.cls}" style="width:${Math.round((s.val / maxSrv) * 100)}%;"></div></div>
        </div>
    `).join('');

    // 4) Branch Comparison Table
    let tc = 0, tp = 0, tn = 0, tpkg = 0;
    const rows = branchStats.map(b => {
        tc += b.consultsCount; tp += b.physioCount; tn += b.nutritionCount; tpkg += b.pkgCount;
        const share = grandRev > 0 ? Math.round((b.totalRev / grandRev) * 100) : 0;
        return `
            <tr>
                <td><strong>${escapeHtml(b.branch)}</strong></td>
                <td>${b.consultsCount}</td>
                <td>${b.physioCount}</td>
                <td><span class="badge badge-nutrition">${b.nutritionCount}</span></td>
                <td>${b.pkgCount}</td>
                <td><strong>${formatCurrency(b.totalRev)}</strong></td>
                <td style="color:#dc3545;">${formatCurrency(b.totalExp)}</td>
                <td><strong>${formatCurrency(b.net)}</strong></td>
                <td>${share}%</td>
            </tr>
        `;
    }).join('');
    document.getElementById('branchComparisonBody').innerHTML = rows + `
        <tr class="total-row">
            <td>الإجمالي</td>
            <td>${tc}</td>
            <td>${tp}</td>
            <td>${tn}</td>
            <td>${tpkg}</td>
            <td>${formatCurrency(grandRev)}</td>
            <td>${formatCurrency(grandExp)}</td>
            <td>${formatCurrency(grandNet)}</td>
            <td>100%</td>
        </tr>
    `;

    // 5) Doctor Analytics Table
    const maxDocRev = Math.max(1, ...doctorStats.map(d => d.revenue));
    document.getElementById('doctorAnalyticsBody').innerHTML = doctorStats.map((d, idx) => {
        const pct = Math.round((d.revenue / maxDocRev) * 100);
        return `
            <tr>
                <td><strong>#${idx + 1}</strong></td>
                <td><strong>${escapeHtml(d.name)}</strong></td>
                <td><span class="badge ${String(d.role).includes('تغذية') ? 'badge-nutrition' : d.field === 'كشف' ? 'badge-consult' : 'badge-physio'}">${escapeHtml(d.field)}</span> ${escapeHtml(d.role)}</td>
                <td>${d.consults}</td>
                <td>${d.sessionsCount}</td>
                <td><strong>${d.consults + d.sessionsCount}</strong></td>
                <td><strong>${formatCurrency(d.revenue)}</strong></td>
                <td style="min-width:120px;"><div class="bar-track" style="margin:0;"><div class="bar-fill" style="width:${pct}%;"></div></div></td>
            </tr>
        `;
    }).join('');
}

function exportBranchesCSV() {
    const data = getAnalyticsData();
    const stats = computeBranchStats(data);
    const header = ['الفرع', 'الكشوفات', 'الجلسات', 'التغذية', 'الباكدجات', 'إجمالي الدخل', 'المصروفات', 'الصافي'];
    const lines = [header.join(',')];
    stats.forEach(b => {
        lines.push([b.branch, b.consultsCount, b.physioCount, b.nutritionCount, b.pkgCount, b.totalRev, b.totalExp, b.net].join(','));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kayan-branches-report-${getTodayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('تم تصدير تقرير الفروع CSV');
}

document.addEventListener('DOMContentLoaded', () => {
    dashUser = requireRole(['admin']);
    if (!dashUser) return;

    KayanStore.init();
    hydrateUserShell(dashUser);

    document.getElementById('periodFilter')?.addEventListener('change', renderDashboard);
    document.getElementById('docAnalyticsBranchFilter')?.addEventListener('change', renderDashboard);
    document.getElementById('exportCsvBtn')?.addEventListener('click', exportBranchesCSV);
    document.getElementById('exportBackupBtn')?.addEventListener('click', () => {
        KayanStore.exportBackup();
        showToast('تم تحميل النسخة الاحتياطية JSON');
    });

    renderDashboard();
});
