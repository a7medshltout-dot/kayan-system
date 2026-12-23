// منطق صفحة خدمة العملاء الموحّدة لكل الفروع (crm.html)
// مستقلة تماماً عن السكرتارية: تسجل حجوزات الفروع الأربعة، وتتابع حالة الحضور اللي السكرتارية أكدتها

let crmUser = null;

function populateCrmDoctors() {
    const branch = document.getElementById('cbBranch')?.value || KAYAN_BRANCHES[0];
    const sel = document.getElementById('cbDoctor');
    if (!sel) return;
    let docs = KayanStore.getDoctors().filter(d => d.active !== false && doesDoctorWorkInBranch(d, branch));
    docs.sort((a, b) => {
        const aC = (a.field === 'كشف' || a.field === 'كشف وجلسات') ? 0 : 1;
        const bC = (b.field === 'كشف' || b.field === 'كشف وجلسات') ? 0 : 1;
        return aC - bC;
    });
    sel.innerHTML = docs.map(d =>
        `<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)} — ${escapeHtml(getDoctorDisplayRole(d, branch))}</option>`
    ).join('');
}

function renderCrmKPIs(all) {
    const grid = document.getElementById('crmKpiGrid');
    if (!grid) return;
    const total = all.length;
    const attended = all.filter(x => x.attended === 'حضر').length;
    const missed = all.filter(x => x.attended === 'لم يحضر').length;
    const pending = all.filter(x => x.attended === 'لم يحضر بعد' || !x.attended).length;
    const rate = (attended + missed) > 0 ? Math.round((attended / (attended + missed)) * 100) : 0;

    grid.innerHTML = `
        <div class="kpi-card gold"><div><div class="kpi-label">إجمالي حجوزات الفروع الأربعة</div><div class="kpi-value">${total}</div></div><div class="kpi-icon">📞</div></div>
        <div class="kpi-card success"><div><div class="kpi-label">حضر (مؤكد من السكرتارية)</div><div class="kpi-value">${attended}</div></div><div class="kpi-icon">✅</div></div>
        <div class="kpi-card danger"><div><div class="kpi-label">لم يحضر</div><div class="kpi-value">${missed}</div></div><div class="kpi-icon">❌</div></div>
        <div class="kpi-card"><div><div class="kpi-label">في انتظار تأكيد الفرع</div><div class="kpi-value">${pending}</div><div class="kpi-sub">نسبة الحضور: ${rate}%</div></div><div class="kpi-icon">⏳</div></div>
    `;
}

function renderCrmTable() {
    const tbody = document.getElementById('crmTableBody');
    if (!tbody) return;

    const all = KayanStore.getCRM();
    renderCrmKPIs(all);

    const q = (document.getElementById('crmSearch')?.value || '').trim().toLowerCase();
    const bFilter = document.getElementById('crmBranchFilter')?.value || '';
    const aFilter = document.getElementById('crmAttendedFilter')?.value || '';

    let list = all;
    if (q) {
        list = list.filter(x =>
            String(x.name).toLowerCase().includes(q) ||
            String(x.phone).includes(q) ||
            String(x.address || '').toLowerCase().includes(q) ||
            String(x.doctor || '').toLowerCase().includes(q)
        );
    }
    if (bFilter) list = list.filter(x => x.branch === bFilter);
    if (aFilter) list = list.filter(x => (x.attended || 'لم يحضر بعد') === aFilter);

    const canWrite = crmUser.role === 'crm';

    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9" class="empty-state">لا توجد حجوزات مطابقة للبحث.</td></tr>`;
        return;
    }

    tbody.innerHTML = list.map(item => {
        const dayText = item.dayName || getArabicDayName(item.date);
        const wa = buildWhatsAppLink(item.phone, item.name, `كشف مع ${item.doctor || 'الطبيب'}`, `${dayText} ${formatDateAr(item.date)}`, item.time, item.branch);
        const statusVal = item.attended || 'لم يحضر بعد';
        const badgeCls = statusVal === 'حضر' ? 'badge-success' : statusVal === 'لم يحضر' ? 'badge-danger' : 'badge-warning';

        return `
            <tr>
                <td><strong>${escapeHtml(item.name)}</strong></td>
                <td style="direction:ltr;text-align:right;">${escapeHtml(item.phone)}</td>
                <td>${escapeHtml(item.address || '-')}</td>
                <td><span class="badge badge-branch">${escapeHtml(item.branch)}</span></td>
                <td><strong>${escapeHtml(item.doctor || '-')}</strong></td>
                <td>${escapeHtml(dayText)}<div style="font-size:11px;color:#64748b;">${formatDateAr(item.date)}</div></td>
                <td>${escapeHtml(item.time || '-')}</td>
                <td>
                    <span class="badge ${badgeCls}">${escapeHtml(statusVal)}</span>
                    <div style="font-size:10px;color:#64748b;margin-top:2px;">تأكيد السكرتارية</div>
                </td>
                <td>
                    <div class="actions-cell">
                        <a href="${wa}" target="_blank" rel="noopener" class="btn-whatsapp btn-sm" title="تأكيد الموعد واتساب">💬</a>
                        ${canWrite ? `<button class="btn-danger btn-sm" onclick="deleteCrmBooking('${escapeHtml(item.id)}')">حذف</button>` : ''}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function deleteCrmBooking(id) {
    if (crmUser.role !== 'crm' || !confirm('حذف هذا الحجز؟')) return;
    KayanStore.saveCRM(KayanStore.getCRM().filter(x => x.id !== id));
    showToast('تم حذف الحجز');
    renderCrmTable();
}

document.addEventListener('DOMContentLoaded', () => {
    crmUser = requireRole(['crm', 'admin']);
    if (!crmUser) return;

    KayanStore.init();
    hydrateUserShell(crmUser);

    if (crmUser.role === 'admin') {
        const btn = document.getElementById('openNewBookingBtn');
        if (btn) btn.style.display = 'none';
    }

    document.getElementById('openNewBookingBtn')?.addEventListener('click', () => {
        if (crmUser.role !== 'crm') return;
        document.getElementById('cbDate').value = getTodayISO();
        populateCrmDoctors();
        document.getElementById('crmBookingModal').classList.add('open');
    });

    document.getElementById('cbBranch')?.addEventListener('change', populateCrmDoctors);

    document.querySelectorAll('[data-close-modal]').forEach(el => {
        el.addEventListener('click', () => el.closest('.modal-backdrop')?.classList.remove('open'));
    });

    document.getElementById('crmBookingForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        if (crmUser.role !== 'crm') return;
        const dateVal = document.getElementById('cbDate').value || getTodayISO();
        const all = KayanStore.getCRM();
        all.unshift({
            id: 'c-' + Date.now(),
            name: document.getElementById('cbName').value.trim(),
            phone: document.getElementById('cbPhone').value.trim(),
            address: document.getElementById('cbAddress').value.trim(),
            branch: document.getElementById('cbBranch').value,
            doctor: document.getElementById('cbDoctor').value,
            dayName: getArabicDayName(dateVal),
            date: dateVal,
            time: document.getElementById('cbTime').value,
            attended: 'لم يحضر بعد'
        });
        KayanStore.saveCRM(all);
        document.getElementById('crmBookingForm').reset();
        document.getElementById('crmBookingModal').classList.remove('open');
        showToast('تم إرسال الحجز لفرع ' + all[0].branch + ' بنجاح');
        renderCrmTable();
    });

    document.getElementById('crmSearch')?.addEventListener('input', renderCrmTable);
    document.getElementById('crmBranchFilter')?.addEventListener('change', renderCrmTable);
    document.getElementById('crmAttendedFilter')?.addEventListener('change', renderCrmTable);

    renderCrmTable();
});
