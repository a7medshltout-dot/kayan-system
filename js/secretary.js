// منطق صفحة السكرتارية (secretary.html): كشوفات / جلسات / تغذية / باكدجات / خوارج ومصروفات / تقفيلة اليوم / مواعيد ثابتة

let secUser = null;
let activeBranch = 'المهندسين';

function getActiveBranch() {
    if (secUser.role === 'branch' && secUser.branch && secUser.branch !== 'الكل') {
        return secUser.branch;
    }
    return activeBranch;
}

function canSecWrite() {
    return !isReadOnlyAdmin(secUser);
}

function initSecTabs() {
    const btns = document.querySelectorAll('.tab-btn');
    const panels = document.querySelectorAll('.tab-panel');
    btns.forEach(btn => {
        btn.addEventListener('click', () => {
            btns.forEach(b => b.classList.remove('active'));
            panels.forEach(p => p.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById(btn.getAttribute('data-tab'))?.classList.add('active');
        });
    });
}

function populateSecDoctorSelect(selectId, branch, category = 'all') {
    const sel = document.getElementById(selectId);
    if (!sel) return;
    let docs = KayanStore.getDoctors().filter(d => d.active !== false && doesDoctorWorkInBranch(d, branch));

    if (category === 'consult') {
        docs = docs.filter(d => {
            const role = getDoctorDisplayRole(d, branch);
            return (d.field === 'كشف' || d.field === 'كشف وجلسات' || role.includes('كشف')) && !role.includes('تغذية');
        });
    } else if (category === 'session') {
        docs = docs.filter(d => {
            const role = getDoctorDisplayRole(d, branch);
            return (d.field === 'جلسات' || d.field === 'كشف وجلسات' || role.includes('جلسات')) && !role.includes('تغذية');
        });
    } else if (category === 'nutrition') {
        docs = docs.filter(d => getDoctorDisplayRole(d, branch).includes('تغذية'));
    }

    if (docs.length === 0) {
        docs = KayanStore.getDoctors().filter(d => d.active !== false && doesDoctorWorkInBranch(d, branch));
    }

    sel.innerHTML = docs.map(d =>
        `<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)} — ${escapeHtml(getDoctorDisplayRole(d, branch))}</option>`
    ).join('');
}

function openEntryModal(category) {
    if (!canSecWrite()) return;
    const branch = getActiveBranch();
    document.getElementById('entryCategory').value = category;
    const titleEl = document.getElementById('entryModalTitle');
    const typeSel = document.getElementById('entryType');

    if (category === 'consult') {
        titleEl.textContent = `تسجيل كشف جديد — فرع ${branch}`;
        typeSel.innerHTML = `<option value="كشف جديد">كشف جديد</option><option value="إعادة كشف">إعادة كشف</option>`;
        document.getElementById('entryPrice').value = 400;
        document.getElementById('entryPaid').value = 400;
    } else if (category === 'nutrition') {
        titleEl.textContent = `تسجيل تغذية علاجية — فرع ${branch}`;
        typeSel.innerHTML = `<option value="كشف تغذية علاجية">كشف تغذية علاجية</option><option value="جلسة تغذية علاجية">جلسة تغذية علاجية</option>`;
        document.getElementById('entryPrice').value = 300;
        document.getElementById('entryPaid').value = 300;
    } else {
        titleEl.textContent = `تسجيل جلسة علاج طبيعي — فرع ${branch}`;
        typeSel.innerHTML = `<option value="جلسة علاج طبيعي">جلسة علاج طبيعي</option><option value="متابعة باقة">متابعة باقة</option>`;
        document.getElementById('entryPrice').value = 350;
        document.getElementById('entryPaid').value = 350;
    }

    populateSecDoctorSelect('entryDoctor', branch, category);
    document.getElementById('entryDate').value = getTodayISO();
    document.getElementById('entryTime').value = '16:00';
    document.getElementById('entryModal').classList.add('open');
}

function renderConsults() {
    const tbody = document.getElementById('consultsBody');
    if (!tbody) return;
    const branch = getActiveBranch();
    const dateVal = document.getElementById('consultDateFilter')?.value || '';
    const list = KayanStore.getSessions().filter(s =>
        s.branch === branch &&
        (s.type === 'كشف جديد' || s.type === 'إعادة كشف') &&
        (!dateVal || s.date === dateVal)
    );
    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" class="empty-state">لا توجد كشوفات مسجلة في هذا اليوم.</td></tr>`;
        return;
    }
    tbody.innerHTML = list.map(s => {
        const wa = buildWhatsAppLink(s.phone, s.patientName, s.type, formatDateAr(s.date), s.time, s.branch);
        return `
            <tr>
                <td><span class="badge badge-code">${escapeHtml(s.patientCode || '-')}</span></td>
                <td><strong>${escapeHtml(s.patientName)}</strong><div style="font-size:11px;color:#64748b;direction:ltr;text-align:right;">${escapeHtml(s.phone)}</div></td>
                <td>${escapeHtml(s.doctor || '-')}</td>
                <td><span class="badge badge-consult">${escapeHtml(s.type)}</span></td>
                <td>${escapeHtml(s.time || '-')}</td>
                <td><strong>${formatCurrency(s.paid)}</strong></td>
                <td><span class="badge ${s.status === 'مكتملة' ? 'badge-success' : 'badge-warning'}">${escapeHtml(s.status)}</span></td>
                <td>
                    <div class="actions-cell">
                        <a href="${wa}" target="_blank" rel="noopener" class="btn-whatsapp btn-sm">💬</a>
                        ${canSecWrite() ? `<button class="btn-danger btn-sm" onclick="deleteSecSession('${escapeHtml(s.id)}')">حذف</button>` : ''}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function renderSessions() {
    const tbody = document.getElementById('sessionsBody');
    if (!tbody) return;
    const branch = getActiveBranch();
    const dateVal = document.getElementById('sessionDateFilter')?.value || '';
    const list = KayanStore.getSessions().filter(s =>
        s.branch === branch &&
        (s.type === 'جلسة علاج طبيعي' || s.type === 'متابعة باقة') &&
        (!dateVal || s.date === dateVal)
    );
    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="empty-state">لا توجد جلسات علاج طبيعي في هذا اليوم.</td></tr>`;
        return;
    }
    tbody.innerHTML = list.map(s => {
        const wa = buildWhatsAppLink(s.phone, s.patientName, s.type, formatDateAr(s.date), s.time, s.branch);
        return `
            <tr>
                <td><span class="badge badge-code">${escapeHtml(s.patientCode || '-')}</span></td>
                <td><strong>${escapeHtml(s.patientName)}</strong><div style="font-size:11px;color:#64748b;direction:ltr;text-align:right;">${escapeHtml(s.phone)}</div></td>
                <td>${escapeHtml(s.doctor || '-')}</td>
                <td>${escapeHtml(s.time || '-')}</td>
                <td><strong>${formatCurrency(s.paid)}</strong></td>
                <td><span class="badge ${s.status === 'مكتملة' ? 'badge-success' : 'badge-warning'}">${escapeHtml(s.status)}</span></td>
                <td>
                    <div class="actions-cell">
                        <a href="${wa}" target="_blank" rel="noopener" class="btn-whatsapp btn-sm">💬</a>
                        ${canSecWrite() ? `<button class="btn-danger btn-sm" onclick="deleteSecSession('${escapeHtml(s.id)}')">حذف</button>` : ''}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function renderNutrition() {
    const tbody = document.getElementById('nutritionBody');
    if (!tbody) return;
    const branch = getActiveBranch();
    const dateVal = document.getElementById('nutritionDateFilter')?.value || '';
    const list = KayanStore.getSessions().filter(s =>
        s.branch === branch &&
        String(s.type).includes('تغذية') &&
        (!dateVal || s.date === dateVal)
    );
    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" class="empty-state">لا توجد حالات تغذية علاجية في هذا اليوم.</td></tr>`;
        return;
    }
    tbody.innerHTML = list.map(s => {
        const wa = buildWhatsAppLink(s.phone, s.patientName, s.type, formatDateAr(s.date), s.time, s.branch);
        return `
            <tr>
                <td><span class="badge badge-code">${escapeHtml(s.patientCode || '-')}</span></td>
                <td><strong>${escapeHtml(s.patientName)}</strong><div style="font-size:11px;color:#64748b;direction:ltr;text-align:right;">${escapeHtml(s.phone)}</div></td>
                <td>${escapeHtml(s.doctor || '-')}</td>
                <td><span class="badge badge-nutrition">${escapeHtml(s.type)}</span></td>
                <td>${escapeHtml(s.time || '-')}</td>
                <td><strong>${formatCurrency(s.paid)}</strong></td>
                <td><span class="badge ${s.status === 'مكتملة' ? 'badge-success' : 'badge-warning'}">${escapeHtml(s.status)}</span></td>
                <td>
                    <div class="actions-cell">
                        <a href="${wa}" target="_blank" rel="noopener" class="btn-whatsapp btn-sm">💬</a>
                        ${canSecWrite() ? `<button class="btn-danger btn-sm" onclick="deleteSecSession('${escapeHtml(s.id)}')">حذف</button>` : ''}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function renderPackages() {
    const tbody = document.getElementById('packagesBody');
    if (!tbody) return;
    const branch = getActiveBranch();
    const list = KayanStore.getPackages().filter(p => p.branch === branch);
    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9" class="empty-state">لا توجد باكدجات مسجلة لهذا الفرع.</td></tr>`;
        return;
    }
    tbody.innerHTML = list.map((p, i) => {
        const remMoney = Math.max(0, (Number(p.totalPrice) || 0) - (Number(p.paid) || 0));
        const pkgCode = p.code || `PKG-${String(i + 1).padStart(4, '0')}`;
        const payStatus = getPackagePaymentStatus(p.totalPrice, p.paid);
        return `
            <tr>
                <td><span class="badge badge-code">${escapeHtml(pkgCode)}</span></td>
                <td><strong>${escapeHtml(p.patientName)}</strong><div style="font-size:11px;color:#64748b;direction:ltr;text-align:right;">${escapeHtml(p.phone)}</div></td>
                <td>${escapeHtml(p.packageName)}</td>
                <td>${escapeHtml(p.doctor || '-')}</td>
                <td><strong>${p.usedSessions} / ${p.totalSessions}</strong></td>
                <td>${formatCurrency(p.totalPrice)}</td>
                <td><strong>${formatCurrency(p.paid)}</strong><div style="font-size:11px;color:#64748b;">${escapeHtml(p.paymentMethod || 'نقدي')}</div></td>
                <td><span class="badge ${payStatus.cls}">${payStatus.label}</span><div style="font-size:11px;color:#475569;margin-top:2px;">المتبقي: ${formatCurrency(remMoney)}</div></td>
                <td>
                    <div class="actions-cell">
                        ${canSecWrite() ? `
                            <button class="btn-gold btn-sm" onclick="usePackageSession('${escapeHtml(p.id)}')">+ جلسة</button>
                            <button class="btn-danger btn-sm" onclick="deletePackage('${escapeHtml(p.id)}')">حذف</button>
                        ` : ''}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function renderExpenses() {
    const tbody = document.getElementById('expensesBody');
    if (!tbody) return;
    const branch = getActiveBranch();
    const dateVal = document.getElementById('expDateFilter')?.value || '';
    const list = KayanStore.getExpenses().filter(e => e.branch === branch && (!dateVal || e.date === dateVal));
    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="empty-state">لا توجد مصروفات مسجلة في هذا اليوم.</td></tr>`;
        return;
    }
    tbody.innerHTML = list.map(e => `
        <tr>
            <td>${formatDateAr(e.date)}</td>
            <td><strong>${escapeHtml(e.title)}</strong></td>
            <td style="color:#dc3545;font-weight:700;">${formatCurrency(e.amount)}</td>
            <td>${canSecWrite() ? `<button class="btn-danger btn-sm" onclick="deleteExpense('${escapeHtml(e.id)}')">حذف</button>` : ''}</td>
        </tr>
    `).join('');
}

let lastExpectedCash = 0;

function updateCashDiffDisplay() {
    const input = document.getElementById('actualCashInput');
    const out = document.getElementById('cashDiffDisplay');
    if (!input || !out) return;
    if (input.value === '') {
        out.style.color = '#475569';
        out.style.background = '#f8fafc';
        out.textContent = `المفترض بالدرج (كاش بعد المصروفات): ${formatCurrency(lastExpectedCash)}`;
        return;
    }
    const actual = Number(input.value) || 0;
    const diff = actual - lastExpectedCash;
    if (diff === 0) {
        out.style.color = '#14532d';
        out.style.background = '#def7ec';
        out.textContent = `✅ الدرج مطابق تماماً (${formatCurrency(actual)})`;
    } else if (diff > 0) {
        out.style.color = '#0f766e';
        out.style.background = '#ccfbf1';
        out.textContent = `➕ زيادة في الدرج: ${formatCurrency(diff)} (المفترض ${formatCurrency(lastExpectedCash)})`;
    } else {
        out.style.color = '#dc3545';
        out.style.background = '#fde8e8';
        out.textContent = `⚠️ عجز في الدرج: ${formatCurrency(Math.abs(diff))} (المفترض ${formatCurrency(lastExpectedCash)})`;
    }
}

function renderClosing() {
    const grid = document.getElementById('closingKpiGrid');
    if (!grid) return;
    const branch = getActiveBranch();
    const dateVal = document.getElementById('closingDateFilter')?.value || getTodayISO();

    const infoEl = document.getElementById('closingBranchInfo');
    if (infoEl) {
        const addr = (typeof KAYAN_BRANCH_ADDRESSES !== 'undefined' && KAYAN_BRANCH_ADDRESSES[branch]) || '';
        const hot = (typeof KAYAN_HOTLINE !== 'undefined' && KAYAN_HOTLINE) || '';
        infoEl.textContent = `📍 فرع ${branch}${addr ? ` — ${addr}` : ''}${hot ? ` | الخط الساخن: ${hot}` : ''}`;
    }

    const daySessions = KayanStore.getSessions().filter(s => s.branch === branch && s.date === dateVal);
    const dayPackages = KayanStore.getPackages().filter(p => p.branch === branch && p.date === dateVal);
    const consultRev = daySessions.filter(s => s.type === 'كشف جديد' || s.type === 'إعادة كشف').reduce((a, b) => a + (Number(b.paid) || 0), 0);
    const sessionRev = daySessions.filter(s => s.type === 'جلسة علاج طبيعي' || s.type === 'متابعة باقة').reduce((a, b) => a + (Number(b.paid) || 0), 0);
    const nutritionRev = daySessions.filter(s => String(s.type).includes('تغذية')).reduce((a, b) => a + (Number(b.paid) || 0), 0);
    const pkgRev = dayPackages.reduce((a, b) => a + (Number(b.paid) || 0), 0);
    const expTotal = KayanStore.getExpenses().filter(e => e.branch === branch && e.date === dateVal).reduce((a, b) => a + (Number(b.amount) || 0), 0);

    const gross = consultRev + sessionRev + nutritionRev + pkgRev;
    const net = gross - expTotal;

    // توزيع حسب طريقة الدفع
    const payMap = { 'نقدي': 0, 'فودافون كاش': 0, 'إنستاباي': 0, 'فيزا': 0 };
    [...daySessions, ...dayPackages].forEach(item => {
        const method = item.paymentMethod || 'نقدي';
        if (payMap[method] === undefined) payMap[method] = 0;
        payMap[method] += Number(item.paid) || 0;
    });
    lastExpectedCash = payMap['نقدي'] - expTotal;

    const payBox = document.getElementById('closingPaymentBreakdown');
    if (payBox) {
        payBox.innerHTML = Object.entries(payMap).map(([m, val]) => `
            <div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid #eef2f6;">
                <span>${escapeHtml(m)}</span>
                <strong>${formatCurrency(val)}</strong>
            </div>
        `).join('') + `
            <div style="display:flex;justify-content:space-between;padding:6px 0;color:#0f1f38;font-weight:800;">
                <span>المفترض نقداً بعد المصروفات</span>
                <span>${formatCurrency(lastExpectedCash)}</span>
            </div>
        `;
    }

    grid.innerHTML = `
        <div class="kpi-card"><div><div class="kpi-label">إيراد الكشوفات</div><div class="kpi-value">${formatCurrency(consultRev)}</div></div><div class="kpi-icon">🩺</div></div>
        <div class="kpi-card"><div><div class="kpi-label">إيراد الجلسات</div><div class="kpi-value">${formatCurrency(sessionRev)}</div></div><div class="kpi-icon">💪</div></div>
        <div class="kpi-card nutrition"><div><div class="kpi-label">إيراد التغذية</div><div class="kpi-value">${formatCurrency(nutritionRev)}</div></div><div class="kpi-icon">🥗</div></div>
        <div class="kpi-card gold"><div><div class="kpi-label">دفعات الباكدجات</div><div class="kpi-value">${formatCurrency(pkgRev)}</div></div><div class="kpi-icon">📦</div></div>
        <div class="kpi-card danger"><div><div class="kpi-label">الخوارج والمصروفات</div><div class="kpi-value">${formatCurrency(expTotal)}</div></div><div class="kpi-icon">💸</div></div>
        <div class="kpi-card success"><div><div class="kpi-label">صافي التقفيلة (${escapeHtml(branch)})</div><div class="kpi-value">${formatCurrency(net)}</div><div class="kpi-sub">إجمالي الدخل: ${formatCurrency(gross)}</div></div><div class="kpi-icon">🧾</div></div>
    `;
    updateCashDiffDisplay();
}

function renderFixed() {
    const tbody = document.getElementById('fixedBody');
    if (!tbody) return;
    const branch = getActiveBranch();
    const list = KayanStore.getFixedAppointments().filter(f => f.branch === branch);
    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="empty-state">لا توجد مواعيد ثابتة مسجلة لهذا الفرع.</td></tr>`;
        return;
    }
    tbody.innerHTML = list.map(f => {
        const wa = buildWhatsAppLink(f.phone, f.patientName, f.type, f.days, f.time, f.branch);
        return `
            <tr>
                <td><strong>${escapeHtml(f.patientName)}</strong><div style="font-size:11px;color:#64748b;direction:ltr;text-align:right;">${escapeHtml(f.phone)}</div></td>
                <td>${escapeHtml(f.doctor || '-')}</td>
                <td><span class="badge ${String(f.type).includes('تغذية') ? 'badge-nutrition' : 'badge-physio'}">${escapeHtml(f.type)}</span></td>
                <td>${escapeHtml(f.days)}</td>
                <td><strong>${escapeHtml(f.time)}</strong></td>
                <td>
                    <div class="actions-cell">
                        <a href="${wa}" target="_blank" rel="noopener" class="btn-whatsapp btn-sm">💬 تذكير واتساب</a>
                        ${canSecWrite() ? `<button class="btn-danger btn-sm" onclick="deleteFixed('${escapeHtml(f.id)}')">حذف</button>` : ''}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function deleteSecSession(id) {
    if (!canSecWrite() || !confirm('حذف هذا السجل؟')) return;
    KayanStore.saveSessions(KayanStore.getSessions().filter(x => x.id !== id));
    showToast('تم الحذف');
    refreshAllSec();
}

function usePackageSession(id) {
    if (!canSecWrite()) return;
    const all = KayanStore.getPackages();
    const idx = all.findIndex(x => x.id === id);
    if (idx >= 0 && all[idx].usedSessions < all[idx].totalSessions) {
        all[idx].usedSessions += 1;
        KayanStore.savePackages(all);
        showToast('تم خصم جلسة من الباكدج');
        renderPackages();
    }
}

function deletePackage(id) {
    if (!canSecWrite() || !confirm('حذف هذا الباكدج؟')) return;
    KayanStore.savePackages(KayanStore.getPackages().filter(x => x.id !== id));
    showToast('تم حذف الباكدج');
    refreshAllSec();
}

function deleteExpense(id) {
    if (!canSecWrite() || !confirm('حذف هذا المصروف؟')) return;
    KayanStore.saveExpenses(KayanStore.getExpenses().filter(x => x.id !== id));
    showToast('تم حذف المصروف');
    refreshAllSec();
}

function deleteFixed(id) {
    if (!canSecWrite() || !confirm('حذف هذا الموعد الثابت؟')) return;
    KayanStore.saveFixedAppointments(KayanStore.getFixedAppointments().filter(x => x.id !== id));
    showToast('تم حذف الموعد الثابت');
    renderFixed();
}

function renderSecCrmBookings() {
    const tbody = document.getElementById('secCrmBody');
    if (!tbody) return;
    const branch = getActiveBranch();
    const list = KayanStore.getCRM().filter(c => c.branch === branch);
    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" class="empty-state">لا توجد حجوزات واردة من خدمة العملاء لفرع ${escapeHtml(branch)}.</td></tr>`;
        return;
    }
    const canConfirm = secUser.role === 'branch';
    tbody.innerHTML = list.map(item => {
        const dayText = item.dayName || getArabicDayName(item.date);
        const statusVal = item.attended || 'لم يحضر بعد';
        const badgeCls = statusVal === 'حضر' ? 'badge-success' : statusVal === 'لم يحضر' ? 'badge-danger' : 'badge-warning';
        const wa = buildWhatsAppLink(item.phone, item.name, `كشف مع ${item.doctor || 'الطبيب'}`, `${dayText} ${formatDateAr(item.date)}`, item.time, item.branch);
        return `
            <tr>
                <td><strong>${escapeHtml(item.name)}</strong></td>
                <td style="direction:ltr;text-align:right;">${escapeHtml(item.phone)}</td>
                <td>${escapeHtml(item.address || '-')}</td>
                <td><strong>${escapeHtml(item.doctor || '-')}</strong></td>
                <td>${escapeHtml(dayText)}<div style="font-size:11px;color:#64748b;">${formatDateAr(item.date)}</div></td>
                <td>${escapeHtml(item.time || '-')}</td>
                <td><span class="badge ${badgeCls}">${escapeHtml(statusVal)}</span></td>
                <td>
                    <div class="actions-cell">
                        ${canConfirm ? `
                            <button type="button" class="btn-primary btn-sm" style="background:#198754;" onclick="confirmCrmAttendance('${escapeHtml(item.id)}','حضر')">حضر ✓</button>
                            <button type="button" class="btn-danger btn-sm" onclick="confirmCrmAttendance('${escapeHtml(item.id)}','لم يحضر')">لم يحضر</button>
                        ` : ''}
                        <a href="${wa}" target="_blank" rel="noopener" class="btn-whatsapp btn-sm" title="تذكير واتساب">💬</a>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function confirmCrmAttendance(id, status) {
    if (secUser.role !== 'branch') return;
    const all = KayanStore.getCRM();
    const idx = all.findIndex(x => x.id === id && x.branch === getActiveBranch());
    if (idx >= 0) {
        all[idx].attended = status;
        KayanStore.saveCRM(all);
        showToast(status === 'حضر' ? 'تم تأكيد حضور المريض ✅' : 'تم تسجيل عدم حضور المريض');
        renderSecCrmBookings();
    }
}

function refreshAllSec() {
    renderConsults();
    renderSessions();
    renderNutrition();
    renderPackages();
    renderExpenses();
    renderClosing();
    renderFixed();
    renderSecCrmBookings();
}

document.addEventListener('DOMContentLoaded', () => {
    secUser = requireRole(['branch', 'admin']);
    if (!secUser) return;

    KayanStore.init();
    hydrateUserShell(secUser);
    initSecTabs();

    const today = getTodayISO();
    document.getElementById('secDateLabel').textContent = `تاريخ اليوم: ${formatDateAr(today)}`;
    ['consultDateFilter', 'sessionDateFilter', 'nutritionDateFilter', 'expDateFilter', 'closingDateFilter'].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.value = today;
            el.addEventListener('change', refreshAllSec);
        }
    });

    const branchSel = document.getElementById('secBranchSelector');
    if (secUser.role === 'branch' && secUser.branch !== 'الكل') {
        activeBranch = secUser.branch;
    } else if (branchSel) {
        branchSel.style.display = 'inline-block';
        branchSel.value = activeBranch;
        branchSel.addEventListener('change', () => {
            activeBranch = branchSel.value;
            refreshAllSec();
        });
    }

    if (!canSecWrite()) {
        document.getElementById('secReadonlyNotice').innerHTML = `
            <div class="readonly-banner"><span>👁</span><span>أنت تتصفح قسم السكرتارية بوضع المراقبة فقط (Read-Only). يمكنك اختيار أي فرع من القائمة العلوية لمتابعة تفاصيله.</span></div>
        `;
    }

    document.getElementById('addConsultBtn')?.addEventListener('click', () => openEntryModal('consult'));
    document.getElementById('addSessionBtn')?.addEventListener('click', () => openEntryModal('session'));
    document.getElementById('addNutritionBtn')?.addEventListener('click', () => openEntryModal('nutrition'));

    document.getElementById('addPackageBtn')?.addEventListener('click', () => {
        if (!canSecWrite()) return;
        populateSecDoctorSelect('pkgDoctor', getActiveBranch(), 'all');
        document.getElementById('pkgDate').value = today;
        document.getElementById('packageModal').classList.add('open');
    });

    document.getElementById('addExpenseBtn')?.addEventListener('click', () => {
        if (!canSecWrite()) return;
        document.getElementById('secExpDate').value = today;
        document.getElementById('secExpenseModal').classList.add('open');
    });

    document.getElementById('addFixedBtn')?.addEventListener('click', () => {
        if (!canSecWrite()) return;
        populateSecDoctorSelect('fixDoctor', getActiveBranch(), 'all');
        document.getElementById('fixedModal').classList.add('open');
    });

    document.querySelectorAll('[data-close-modal]').forEach(el => {
        el.addEventListener('click', () => el.closest('.modal-backdrop')?.classList.remove('open'));
    });

    document.getElementById('actualCashInput')?.addEventListener('input', updateCashDiffDisplay);

    // تعبئة تلقائية للاسم والهاتف بمجرد كتابة كود المريض (KY-0001) أو رقم الهاتف
    document.getElementById('entryLookup')?.addEventListener('input', (e) => {
        const q = e.target.value.trim().toLowerCase();
        if (q.length < 4) return;
        const found = KayanStore.getPatients().find(p =>
            String(p.code || '').toLowerCase() === q ||
            String(p.phone || '').includes(q)
        );
        if (found) {
            document.getElementById('entryPatientName').value = found.name || '';
            document.getElementById('entryPhone').value = found.phone || '';
        }
    });

    // حفظ كشف / جلسة / تغذية مع توليد كود تلقائي للمريض إن كان جديداً
    document.getElementById('entryForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!canSecWrite()) return;
        const branch = getActiveBranch();
        const name = document.getElementById('entryPatientName').value.trim();
        const phone = document.getElementById('entryPhone').value.trim();
        const patients = KayanStore.getPatients();
        let p = patients.find(x => x.phone === phone);
        if (!p) {
            p = { id: 'p-' + Date.now(), code: generateNextPatientCode(patients), name, phone, branch, doctor: document.getElementById('entryDoctor').value, createdAt: today, notes: '' };
            patients.unshift(p);
            KayanStore.savePatients(patients);
        }

        const sessions = KayanStore.getSessions();
        sessions.unshift({
            id: 's-' + Date.now(),
            patientId: p.id,
            patientCode: p.code,
            patientName: name,
            phone,
            branch,
            doctor: document.getElementById('entryDoctor').value,
            type: document.getElementById('entryType').value,
            date: document.getElementById('entryDate').value || today,
            time: document.getElementById('entryTime').value || '',
            price: Number(document.getElementById('entryPrice').value) || 0,
            paid: Number(document.getElementById('entryPaid').value) || 0,
            paymentMethod: document.getElementById('entryPaymentMethod')?.value || 'نقدي',
            status: document.getElementById('entryStatus').value || 'مجدولة',
            clinicalNotes: ''
        });
        KayanStore.saveSessions(sessions);
        document.getElementById('entryForm').reset();
        document.getElementById('entryModal').classList.remove('open');
        showToast(`تم الحفظ بنجاح (كود المريض: ${p.code})`);
        refreshAllSec();
    });

    document.getElementById('packageForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!canSecWrite()) return;
        const all = KayanStore.getPackages();
        const pkgCode = generateNextPackageCode(all);
        all.unshift({
            id: 'pkg-' + Date.now(),
            code: pkgCode,
            patientName: document.getElementById('pkgPatient').value.trim(),
            phone: document.getElementById('pkgPhone').value.trim(),
            branch: getActiveBranch(),
            doctor: document.getElementById('pkgDoctor').value,
            packageName: document.getElementById('pkgName').value.trim(),
            totalSessions: Number(document.getElementById('pkgTotalSessions').value) || 1,
            usedSessions: 0,
            totalPrice: Number(document.getElementById('pkgTotalPrice').value) || 0,
            paid: Number(document.getElementById('pkgPaid').value) || 0,
            paymentMethod: 'نقدي',
            date: document.getElementById('pkgDate').value || today
        });
        KayanStore.savePackages(all);
        document.getElementById('packageForm').reset();
        document.getElementById('packageModal').classList.remove('open');
        showToast(`تم إضافة الباكدج بنجاح (كود: ${pkgCode})`);
        refreshAllSec();
    });

    document.getElementById('secExpenseForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!canSecWrite()) return;
        const all = KayanStore.getExpenses();
        all.unshift({
            id: 'e-' + Date.now(),
            branch: getActiveBranch(),
            title: document.getElementById('secExpTitle').value.trim(),
            amount: Number(document.getElementById('secExpAmount').value) || 0,
            date: document.getElementById('secExpDate').value || today
        });
        KayanStore.saveExpenses(all);
        document.getElementById('secExpenseForm').reset();
        document.getElementById('secExpenseModal').classList.remove('open');
        showToast('تم تسجيل المصروف');
        refreshAllSec();
    });

    document.getElementById('fixedForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!canSecWrite()) return;
        const all = KayanStore.getFixedAppointments();
        all.unshift({
            id: 'fa-' + Date.now(),
            patientName: document.getElementById('fixPatient').value.trim(),
            phone: document.getElementById('fixPhone').value.trim(),
            branch: getActiveBranch(),
            doctor: document.getElementById('fixDoctor').value,
            type: document.getElementById('fixType').value,
            days: document.getElementById('fixDays').value.trim(),
            time: document.getElementById('fixTime').value
        });
        KayanStore.saveFixedAppointments(all);
        document.getElementById('fixedForm').reset();
        document.getElementById('fixedModal').classList.remove('open');
        showToast('تم حفظ الموعد الثابت');
        renderFixed();
    });

    refreshAllSec();
});
