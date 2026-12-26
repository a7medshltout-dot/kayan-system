// منطق صفحة السكرتارية (secretary.html):
// كشوفات / جلسات / تغذية / باكدجات / خوارج ومصروفات / تقفيلة اليوم / مواعيد ثابتة / بحث شامل عن مريض + تعديل كل السجلات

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

function getPatientForSession(s) {
    const patients = KayanStore.getPatients();
    return patients.find(p => (s.patientId && p.id === s.patientId) || (s.patientCode && p.code === s.patientCode) || (s.phone && p.phone === s.phone)) || null;
}

function updateEntryCodePreview(matchedPatient = null) {
    const badge = document.getElementById('entryAutoCodeBadge');
    const label = document.getElementById('entryAutoCodeLabel');
    if (!badge) return;
    if (matchedPatient && matchedPatient.code) {
        if (label) label.textContent = 'كود حالي:';
        badge.textContent = matchedPatient.code;
    } else {
        const nextCode = generateNextPatientCode(KayanStore.getPatients());
        if (label) label.textContent = 'كود تلقائي:';
        badge.textContent = nextCode;
    }
}

function populateSecDoctorSelect(selectId, branch, category = 'all', selectedDoctor = '') {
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

    if (selectedDoctor) {
        if (!Array.from(sel.options).some(o => o.value === selectedDoctor)) {
            const opt = document.createElement('option');
            opt.value = selectedDoctor;
            opt.textContent = selectedDoctor;
            sel.appendChild(opt);
        }
        sel.value = selectedDoctor;
    }
}

function getCategoryForSessionType(type) {
    if (String(type).includes('تغذية')) return 'nutrition';
    if (type === 'كشف جديد' || type === 'إعادة كشف') return 'consult';
    return 'session';
}

function openEntryModal(category) {
    if (!canSecWrite()) return;
    const branch = getActiveBranch();
    document.getElementById('entryForm').reset();
    document.getElementById('entryEditId').value = '';
    document.getElementById('entryCategory').value = category;
    document.getElementById('entryLookupWrap').style.display = '';
    const titleEl = document.getElementById('entryModalTitle');
    const typeSel = document.getElementById('entryType');
    const priceLabel = document.getElementById('entryPriceLabel');

    if (category === 'consult') {
        titleEl.textContent = `تسجيل كشف جديد — فرع ${branch}`;
        if (priceLabel) priceLabel.textContent = 'قيمة الكشف (ج.م)';
        typeSel.innerHTML = `<option value="كشف جديد">كشف جديد</option><option value="إعادة كشف">إعادة كشف</option>`;
        document.getElementById('entryPrice').value = 400;
    } else if (category === 'nutrition') {
        titleEl.textContent = `تسجيل تغذية علاجية — فرع ${branch}`;
        if (priceLabel) priceLabel.textContent = 'قيمة التغذية (ج.م)';
        typeSel.innerHTML = `<option value="كشف تغذية علاجية">كشف تغذية علاجية</option><option value="جلسة تغذية علاجية">جلسة تغذية علاجية</option>`;
        document.getElementById('entryPrice').value = 300;
    } else {
        titleEl.textContent = `تسجيل جلسة علاج طبيعي — فرع ${branch}`;
        if (priceLabel) priceLabel.textContent = 'قيمة الجلسة (ج.م)';
        typeSel.innerHTML = `<option value="جلسة علاج طبيعي">جلسة علاج طبيعي</option><option value="متابعة باقة">متابعة باقة</option>`;
        document.getElementById('entryPrice').value = 350;
    }

    populateSecDoctorSelect('entryDoctor', branch, category);
    document.getElementById('entryDate').value = getTodayISO();
    document.getElementById('entryTime').value = '16:00';
    document.getElementById('entryPaymentMethod').value = 'نقدي';
    document.getElementById('entryStatus').value = 'مجدولة';
    updateEntryCodePreview(null);
    document.getElementById('entryModal').classList.add('open');
}

function editSecSession(id) {
    if (!canSecWrite()) return;
    const s = KayanStore.getSessions().find(x => x.id === id);
    if (!s) return;
    const p = getPatientForSession(s);
    const category = getCategoryForSessionType(s.type);
    const typeSel = document.getElementById('entryType');
    const priceLabel = document.getElementById('entryPriceLabel');

    document.getElementById('entryEditId').value = s.id;
    document.getElementById('entryCategory').value = category;
    document.getElementById('entryLookupWrap').style.display = 'none';
    document.getElementById('entryModalTitle').textContent = `تعديل سجل — ${s.patientName} (${s.patientCode || '-'})`;

    if (category === 'consult') {
        if (priceLabel) priceLabel.textContent = 'قيمة الكشف (ج.م)';
        typeSel.innerHTML = `<option value="كشف جديد">كشف جديد</option><option value="إعادة كشف">إعادة كشف</option>`;
    } else if (category === 'nutrition') {
        if (priceLabel) priceLabel.textContent = 'قيمة التغذية (ج.م)';
        typeSel.innerHTML = `<option value="كشف تغذية علاجية">كشف تغذية علاجية</option><option value="جلسة تغذية علاجية">جلسة تغذية علاجية</option>`;
    } else {
        if (priceLabel) priceLabel.textContent = 'قيمة الجلسة (ج.م)';
        typeSel.innerHTML = `<option value="جلسة علاج طبيعي">جلسة علاج طبيعي</option><option value="متابعة باقة">متابعة باقة</option>`;
    }

    populateSecDoctorSelect('entryDoctor', s.branch || getActiveBranch(), category, s.doctor || '');
    document.getElementById('entryPatientName').value = s.patientName || '';
    document.getElementById('entryPhone').value = s.phone || '';
    document.getElementById('entryAddress').value = (p && p.address) || '';
    typeSel.value = s.type;
    document.getElementById('entryDate').value = s.date || getTodayISO();
    document.getElementById('entryTime').value = s.time || '';
    document.getElementById('entryPrice').value = Number(s.paid ?? s.price) || 0;
    document.getElementById('entryPaymentMethod').value = s.paymentMethod || 'نقدي';
    document.getElementById('entryStatus').value = s.status || 'مجدولة';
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
        const p = getPatientForSession(s);
        const addr = (p && p.address) ? `<div style="font-size:11.5px;color:#475569;margin-top:2px;">📍 ${escapeHtml(p.address)}</div>` : '';
        const wa = buildWhatsAppLink(s.phone, s.patientName, s.type, formatDateAr(s.date), s.time, s.branch);
        return `
            <tr>
                <td><span class="badge badge-code">${escapeHtml(s.patientCode || (p && p.code) || '-')}</span></td>
                <td>
                    <strong>${escapeHtml(s.patientName)}</strong>
                    <div style="font-size:11.5px;color:#64748b;direction:ltr;text-align:right;">${escapeHtml(s.phone)}</div>
                    ${addr}
                </td>
                <td>${escapeHtml(s.doctor || '-')}</td>
                <td><span class="badge badge-consult">${escapeHtml(s.type)}</span></td>
                <td>${escapeHtml(s.time || '-')}</td>
                <td><strong>${formatCurrency(s.paid)}</strong></td>
                <td><span class="badge ${s.status === 'مكتملة' ? 'badge-success' : 'badge-warning'}">${escapeHtml(s.status)}</span></td>
                <td>
                    <div class="actions-cell">
                        <a href="${wa}" target="_blank" rel="noopener" class="btn-whatsapp btn-sm" title="تذكير واتساب">💬</a>
                        ${canSecWrite() ? `<button type="button" class="btn-outline btn-sm" onclick="editSecSession('${escapeHtml(s.id)}')">تعديل</button>` : ''}
                        ${canSecWrite() ? `<button type="button" class="btn-danger btn-sm" onclick="deleteSecSession('${escapeHtml(s.id)}')">حذف</button>` : ''}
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
                <td><strong>${escapeHtml(s.patientName)}</strong><div style="font-size:11.5px;color:#64748b;direction:ltr;text-align:right;">${escapeHtml(s.phone)}</div></td>
                <td>${escapeHtml(s.doctor || '-')}</td>
                <td>${escapeHtml(s.time || '-')}</td>
                <td><strong>${formatCurrency(s.paid)}</strong></td>
                <td><span class="badge ${s.status === 'مكتملة' ? 'badge-success' : 'badge-warning'}">${escapeHtml(s.status)}</span></td>
                <td>
                    <div class="actions-cell">
                        <a href="${wa}" target="_blank" rel="noopener" class="btn-whatsapp btn-sm" title="تذكير واتساب">💬</a>
                        ${canSecWrite() ? `<button type="button" class="btn-outline btn-sm" onclick="editSecSession('${escapeHtml(s.id)}')">تعديل</button>` : ''}
                        ${canSecWrite() ? `<button type="button" class="btn-danger btn-sm" onclick="deleteSecSession('${escapeHtml(s.id)}')">حذف</button>` : ''}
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
                <td><strong>${escapeHtml(s.patientName)}</strong><div style="font-size:11.5px;color:#64748b;direction:ltr;text-align:right;">${escapeHtml(s.phone)}</div></td>
                <td>${escapeHtml(s.doctor || '-')}</td>
                <td><span class="badge badge-nutrition">${escapeHtml(s.type)}</span></td>
                <td>${escapeHtml(s.time || '-')}</td>
                <td><strong>${formatCurrency(s.paid)}</strong></td>
                <td><span class="badge ${s.status === 'مكتملة' ? 'badge-success' : 'badge-warning'}">${escapeHtml(s.status)}</span></td>
                <td>
                    <div class="actions-cell">
                        <a href="${wa}" target="_blank" rel="noopener" class="btn-whatsapp btn-sm" title="تذكير واتساب">💬</a>
                        ${canSecWrite() ? `<button type="button" class="btn-outline btn-sm" onclick="editSecSession('${escapeHtml(s.id)}')">تعديل</button>` : ''}
                        ${canSecWrite() ? `<button type="button" class="btn-danger btn-sm" onclick="deleteSecSession('${escapeHtml(s.id)}')">حذف</button>` : ''}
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
                <td><strong>${escapeHtml(p.patientName)}</strong><div style="font-size:11.5px;color:#64748b;direction:ltr;text-align:right;">${escapeHtml(p.phone)}</div></td>
                <td>${escapeHtml(p.packageName)}</td>
                <td>${escapeHtml(p.doctor || '-')}</td>
                <td><strong>${p.usedSessions} / ${p.totalSessions}</strong></td>
                <td>${formatCurrency(p.totalPrice)}</td>
                <td><strong>${formatCurrency(p.paid)}</strong><div style="font-size:11.5px;color:#64748b;">${escapeHtml(p.paymentMethod || 'نقدي')}</div></td>
                <td><span class="badge ${payStatus.cls}">${payStatus.label}</span><div style="font-size:11.5px;color:#475569;margin-top:2px;">المتبقي: ${formatCurrency(remMoney)}</div></td>
                <td>
                    <div class="actions-cell">
                        ${canSecWrite() ? `
                            <button type="button" class="btn-gold btn-sm" onclick="usePackageSession('${escapeHtml(p.id)}')">+ جلسة</button>
                            <button type="button" class="btn-outline btn-sm" onclick="editPackage('${escapeHtml(p.id)}')">تعديل</button>
                            <button type="button" class="btn-danger btn-sm" onclick="deletePackage('${escapeHtml(p.id)}')">حذف</button>
                        ` : ''}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function editPackage(id) {
    if (!canSecWrite()) return;
    const p = KayanStore.getPackages().find(x => x.id === id);
    if (!p) return;
    document.getElementById('pkgEditId').value = p.id;
    document.getElementById('packageModalTitle').textContent = `تعديل باكدج — ${p.patientName}`;
    document.getElementById('pkgPatient').value = p.patientName || '';
    document.getElementById('pkgPhone').value = p.phone || '';
    document.getElementById('pkgName').value = p.packageName || '';
    populateSecDoctorSelect('pkgDoctor', p.branch || getActiveBranch(), 'all', p.doctor || '');
    document.getElementById('pkgTotalSessions').value = Number(p.totalSessions) || 1;
    document.getElementById('pkgUsedSessionsWrap').style.display = '';
    document.getElementById('pkgUsedSessions').value = Number(p.usedSessions) || 0;
    document.getElementById('pkgTotalPrice').value = Number(p.totalPrice) || 0;
    document.getElementById('pkgPaid').value = Number(p.paid) || 0;
    document.getElementById('pkgPaymentMethod').value = p.paymentMethod || 'نقدي';
    document.getElementById('pkgDate').value = p.date || getTodayISO();
    document.getElementById('packageModal').classList.add('open');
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
            <td style="color:#dc2626;font-weight:700;">${formatCurrency(e.amount)}</td>
            <td>
                <div class="actions-cell">
                    ${canSecWrite() ? `<button type="button" class="btn-outline btn-sm" onclick="editExpense('${escapeHtml(e.id)}')">تعديل</button>` : ''}
                    ${canSecWrite() ? `<button type="button" class="btn-danger btn-sm" onclick="deleteExpense('${escapeHtml(e.id)}')">حذف</button>` : ''}
                </div>
            </td>
        </tr>
    `).join('');
}

function editExpense(id) {
    if (!canSecWrite()) return;
    const e = KayanStore.getExpenses().find(x => x.id === id);
    if (!e) return;
    document.getElementById('secExpEditId').value = e.id;
    document.getElementById('secExpenseModalTitle').textContent = 'تعديل مصروف';
    document.getElementById('secExpTitle').value = e.title || '';
    document.getElementById('secExpAmount').value = Number(e.amount) || 0;
    document.getElementById('secExpDate').value = e.date || getTodayISO();
    document.getElementById('secExpenseModal').classList.add('open');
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
                <td><strong>${escapeHtml(f.patientName)}</strong><div style="font-size:11.5px;color:#64748b;direction:ltr;text-align:right;">${escapeHtml(f.phone)}</div></td>
                <td>${escapeHtml(f.doctor || '-')}</td>
                <td><span class="badge ${String(f.type).includes('تغذية') ? 'badge-nutrition' : 'badge-consult'}">${escapeHtml(f.type)}</span></td>
                <td>${escapeHtml(f.days)}</td>
                <td><strong>${escapeHtml(f.time)}</strong></td>
                <td>
                    <div class="actions-cell">
                        <a href="${wa}" target="_blank" rel="noopener" class="btn-whatsapp btn-sm">💬 تذكير واتساب</a>
                        ${canSecWrite() ? `<button type="button" class="btn-outline btn-sm" onclick="editFixed('${escapeHtml(f.id)}')">تعديل</button>` : ''}
                        ${canSecWrite() ? `<button type="button" class="btn-danger btn-sm" onclick="deleteFixed('${escapeHtml(f.id)}')">حذف</button>` : ''}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function editFixed(id) {
    if (!canSecWrite()) return;
    const f = KayanStore.getFixedAppointments().find(x => x.id === id);
    if (!f) return;
    document.getElementById('fixEditId').value = f.id;
    document.getElementById('fixedModalTitle').textContent = `تعديل موعد ثابت — ${f.patientName}`;
    document.getElementById('fixPatient').value = f.patientName || '';
    document.getElementById('fixPhone').value = f.phone || '';
    populateSecDoctorSelect('fixDoctor', f.branch || getActiveBranch(), 'all', f.doctor || '');
    document.getElementById('fixType').value = f.type || 'جلسة علاج طبيعي';
    document.getElementById('fixDays').value = f.days || '';
    document.getElementById('fixTime').value = f.time || '16:00';
    document.getElementById('fixedModal').classList.add('open');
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
        refreshAllSec();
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
                <td>${escapeHtml(dayText)}<div style="font-size:11.5px;color:#64748b;">${formatDateAr(item.date)}</div></td>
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

// ---------- البحث الشامل عن المريض (بالكود / الاسم / الهاتف) ----------
function renderPatientSearchResults(selectedCode = '') {
    const container = document.getElementById('secPatientSearchResults');
    const input = document.getElementById('secPatientSearchInput');
    if (!container || !input) return;

    const q = (selectedCode || input.value || '').trim().toLowerCase();
    if (!q) {
        container.innerHTML = `<div class="empty-state">اكتب كود المريض (مثل <strong>KY-0001</strong>) أو اسمه أو رقم هاتفه لعرض ملفه الكامل: البيانات الأساسية، العنوان، الكشوفات، الجلسات، التغذية، الباكدجات، وحجوزات خدمة العملاء.</div>`;
        return;
    }

    const patients = KayanStore.getPatients();
    const allSessions = KayanStore.getSessions();
    const allPackages = KayanStore.getPackages();
    const allCrm = KayanStore.getCRM();

    const matches = patients.filter(p =>
        String(p.code || '').toLowerCase().includes(q) ||
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.phone || '').includes(q)
    );

    if (matches.length === 0) {
        // لو مفيش في ملفات المرضى، نبحث في حجوزات خدمة العملاء
        const crmOnly = allCrm.filter(c =>
            String(c.name || '').toLowerCase().includes(q) ||
            String(c.phone || '').includes(q)
        );
        if (crmOnly.length > 0) {
            container.innerHTML = `
                <div class="readonly-banner" style="margin-bottom:14px;">
                    <span>ℹ️</span><span>لم يُسجل لهذا المريض كشف بعد (لا يوجد كود KY)، لكن تم العثور على ${crmOnly.length} حجز في خدمة العملاء:</span>
                </div>
                <div class="table-wrap">
                    <table>
                        <thead><tr><th>الاسم</th><th>الهاتف</th><th>العنوان</th><th>الفرع</th><th>الطبيب</th><th>التاريخ</th><th>الحالة</th></tr></thead>
                        <tbody>
                            ${crmOnly.map(c => `
                                <tr>
                                    <td><strong>${escapeHtml(c.name)}</strong></td>
                                    <td style="direction:ltr;text-align:right;">${escapeHtml(c.phone)}</td>
                                    <td>${escapeHtml(c.address || '-')}</td>
                                    <td><span class="badge badge-branch">${escapeHtml(c.branch)}</span></td>
                                    <td>${escapeHtml(c.doctor || '-')}</td>
                                    <td>${formatDateAr(c.date)} ${escapeHtml(c.time || '')}</td>
                                    <td><span class="badge">${escapeHtml(c.attended || 'لم يحضر بعد')}</span></td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;
            return;
        }
        container.innerHTML = `<div class="empty-state">لا يوجد مريض مطابق لـ "<strong>${escapeHtml(input.value)}</strong>". جرّب الكود أو جزء من الاسم أو رقم الهاتف.</div>`;
        return;
    }

    const p = selectedCode
        ? (matches.find(x => String(x.code || '').toLowerCase() === q) || matches[0])
        : matches[0];

    const switcherHtml = matches.length > 1 ? `
        <div style="margin-bottom:14px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <span style="font-size:12.5px;font-weight:700;color:#475569;">تم العثور على ${matches.length} مرضى:</span>
            ${matches.map(m => `
                <button type="button" class="btn-sm ${m.id === p.id ? 'btn-primary' : 'btn-outline'}" onclick="renderPatientSearchResults('${escapeHtml(m.code)}')">
                    ${escapeHtml(m.code || '-')} — ${escapeHtml(m.name)}
                </button>
            `).join('')}
        </div>
    ` : '';

    const pSessions = allSessions.filter(s =>
        (s.patientId && s.patientId === p.id) ||
        (p.code && s.patientCode === p.code) ||
        (p.phone && s.phone === p.phone)
    );
    const pPackages = allPackages.filter(pkg => p.phone && pkg.phone === p.phone);
    const pCrm = allCrm.filter(c => p.phone && c.phone === p.phone);

    const consultCount = pSessions.filter(s => s.type === 'كشف جديد' || s.type === 'إعادة كشف').length;
    const sessionCount = pSessions.filter(s => s.type === 'جلسة علاج طبيعي' || s.type === 'متابعة باقة' || String(s.type).includes('تغذية')).length;
    const totalPaid = pSessions.reduce((a, b) => a + (Number(b.paid) || 0), 0) + pPackages.reduce((a, b) => a + (Number(b.paid) || 0), 0);
    const waMain = buildWhatsAppLink(p.phone, p.name, 'المتابعة', '', '', p.branch);

    container.innerHTML = `
        ${switcherHtml}
        <div class="card" style="padding:18px 20px;margin-bottom:16px;background:linear-gradient(135deg,#f8fafc 0%,#ffffff 100%);border:1.5px solid #cbd5e1;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px;">
                <div>
                    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px;">
                        <span class="badge badge-code" style="font-size:13px;padding:5px 12px;">${escapeHtml(p.code || 'بدون كود')}</span>
                        <h3 style="margin:0;color:#0f1f38;font-size:18px;">${escapeHtml(p.name)}</h3>
                        <span class="badge badge-branch">${escapeHtml(p.branch || '-')}</span>
                    </div>
                    <div style="font-size:13.5px;color:#334155;display:flex;gap:16px;flex-wrap:wrap;">
                        <span>📞 <strong style="direction:ltr;display:inline-block;">${escapeHtml(p.phone || '-')}</strong></span>
                        <span>📍 ${escapeHtml(p.address || 'العنوان غير مسجل')}</span>
                        <span>👨‍⚕️ ${escapeHtml(p.doctor || '-')}</span>
                        <span>📅 تسجيل: ${formatDateAr(p.createdAt)}</span>
                    </div>
                </div>
                <a href="${waMain}" target="_blank" rel="noopener" class="btn-whatsapp btn-sm">💬 تواصل واتساب</a>
            </div>
        </div>

        <section class="kpi-grid" style="margin-bottom:18px;">
            <div class="kpi-card"><div><div class="kpi-label">الكشوفات والإعادات</div><div class="kpi-value">${consultCount}</div></div><div class="kpi-icon">🩺</div></div>
            <div class="kpi-card nutrition"><div><div class="kpi-label">الجلسات والتغذية</div><div class="kpi-value">${sessionCount}</div></div><div class="kpi-icon">💪</div></div>
            <div class="kpi-card gold"><div><div class="kpi-label">الباكدجات</div><div class="kpi-value">${pPackages.length}</div></div><div class="kpi-icon">📦</div></div>
            <div class="kpi-card success"><div><div class="kpi-label">إجمالي المدفوع</div><div class="kpi-value">${formatCurrency(totalPaid)}</div></div><div class="kpi-icon">💰</div></div>
        </section>

        <h4 style="color:#0f1f38;margin:14px 0 8px;">سجل الكشوفات والجلسات والتغذية (${pSessions.length})</h4>
        <div class="table-wrap" style="margin-bottom:18px;">
            <table>
                <thead><tr><th>التاريخ / الوقت</th><th>الفرع</th><th>النوع</th><th>الطبيب</th><th>المدفوع</th><th>الحالة</th><th>إجراء</th></tr></thead>
                <tbody>
                    ${pSessions.length === 0 ? `<tr><td colspan="7" class="empty-state">لا توجد كشوفات أو جلسات مسجلة.</td></tr>` : pSessions.map(s => `
                        <tr>
                            <td>${formatDateAr(s.date)} <div style="font-size:11px;color:#64748b;">${escapeHtml(s.time || '')}</div></td>
                            <td><span class="badge badge-branch">${escapeHtml(s.branch)}</span></td>
                            <td><span class="badge ${String(s.type).includes('تغذية') ? 'badge-nutrition' : 'badge-consult'}">${escapeHtml(s.type)}</span></td>
                            <td>${escapeHtml(s.doctor || '-')}</td>
                            <td><strong>${formatCurrency(s.paid)}</strong></td>
                            <td><span class="badge ${s.status === 'مكتملة' ? 'badge-success' : 'badge-warning'}">${escapeHtml(s.status)}</span></td>
                            <td>
                                <div class="actions-cell">
                                    ${canSecWrite() ? `<button type="button" class="btn-outline btn-sm" onclick="editSecSession('${escapeHtml(s.id)}')">تعديل</button>` : ''}
                                </div>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>

        <h4 style="color:#0f1f38;margin:14px 0 8px;">الباكدجات (${pPackages.length})</h4>
        <div class="table-wrap" style="margin-bottom:18px;">
            <table>
                <thead><tr><th>الكود</th><th>الباكدج</th><th>الفرع</th><th>الجلسات</th><th>الإجمالي / المدفوع</th><th>المتبقي</th><th>إجراء</th></tr></thead>
                <tbody>
                    ${pPackages.length === 0 ? `<tr><td colspan="7" class="empty-state">لا توجد باكدجات لهذا المريض.</td></tr>` : pPackages.map(pkg => {
                        const rem = Math.max(0, (Number(pkg.totalPrice) || 0) - (Number(pkg.paid) || 0));
                        return `
                            <tr>
                                <td><span class="badge badge-code">${escapeHtml(pkg.code || '-')}</span></td>
                                <td><strong>${escapeHtml(pkg.packageName)}</strong></td>
                                <td><span class="badge badge-branch">${escapeHtml(pkg.branch)}</span></td>
                                <td><strong>${pkg.usedSessions} / ${pkg.totalSessions}</strong></td>
                                <td>${formatCurrency(pkg.totalPrice)} / <strong>${formatCurrency(pkg.paid)}</strong></td>
                                <td>${formatCurrency(rem)}</td>
                                <td>
                                    <div class="actions-cell">
                                        ${canSecWrite() ? `<button type="button" class="btn-gold btn-sm" onclick="usePackageSession('${escapeHtml(pkg.id)}')">+ جلسة</button>` : ''}
                                        ${canSecWrite() ? `<button type="button" class="btn-outline btn-sm" onclick="editPackage('${escapeHtml(pkg.id)}')">تعديل</button>` : ''}
                                    </div>
                                </td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        </div>

        <h4 style="color:#0f1f38;margin:14px 0 8px;">حجوزات خدمة العملاء (${pCrm.length})</h4>
        <div class="table-wrap">
            <table>
                <thead><tr><th>الفرع</th><th>الطبيب</th><th>اليوم / التاريخ</th><th>الساعة</th><th>الحالة</th></tr></thead>
                <tbody>
                    ${pCrm.length === 0 ? `<tr><td colspan="5" class="empty-state">لا توجد حجوزات عبر خدمة العملاء.</td></tr>` : pCrm.map(c => `
                        <tr>
                            <td><span class="badge badge-branch">${escapeHtml(c.branch)}</span></td>
                            <td>${escapeHtml(c.doctor || '-')}</td>
                            <td>${escapeHtml(c.dayName || getArabicDayName(c.date))} ${formatDateAr(c.date)}</td>
                            <td>${escapeHtml(c.time || '-')}</td>
                            <td><span class="badge">${escapeHtml(c.attended || 'لم يحضر بعد')}</span></td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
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
    const searchInput = document.getElementById('secPatientSearchInput');
    if (searchInput && searchInput.value.trim()) {
        renderPatientSearchResults();
    }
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
        document.getElementById('packageForm').reset();
        document.getElementById('pkgEditId').value = '';
        document.getElementById('packageModalTitle').textContent = 'إضافة باكدج جلسات جديد';
        document.getElementById('pkgUsedSessionsWrap').style.display = 'none';
        document.getElementById('pkgUsedSessions').value = 0;
        populateSecDoctorSelect('pkgDoctor', getActiveBranch(), 'all');
        document.getElementById('pkgDate').value = today;
        document.getElementById('pkgPaymentMethod').value = 'نقدي';
        document.getElementById('packageModal').classList.add('open');
    });

    document.getElementById('addExpenseBtn')?.addEventListener('click', () => {
        if (!canSecWrite()) return;
        document.getElementById('secExpenseForm').reset();
        document.getElementById('secExpEditId').value = '';
        document.getElementById('secExpenseModalTitle').textContent = 'تسجيل مصروف / خارج';
        document.getElementById('secExpDate').value = today;
        document.getElementById('secExpenseModal').classList.add('open');
    });

    document.getElementById('addFixedBtn')?.addEventListener('click', () => {
        if (!canSecWrite()) return;
        document.getElementById('fixedForm').reset();
        document.getElementById('fixEditId').value = '';
        document.getElementById('fixedModalTitle').textContent = 'إضافة موعد ثابت للجلسات';
        populateSecDoctorSelect('fixDoctor', getActiveBranch(), 'all');
        document.getElementById('fixedModal').classList.add('open');
    });

    document.querySelectorAll('[data-close-modal]').forEach(el => {
        el.addEventListener('click', () => el.closest('.modal-backdrop')?.classList.remove('open'));
    });

    document.getElementById('actualCashInput')?.addEventListener('input', updateCashDiffDisplay);

    // البحث السريع داخل تاب «بحث عن مريض»
    document.getElementById('secPatientSearchBtn')?.addEventListener('click', () => renderPatientSearchResults());
    document.getElementById('secPatientSearchInput')?.addEventListener('input', () => renderPatientSearchResults());
    document.getElementById('secPatientSearchClear')?.addEventListener('click', () => {
        const inp = document.getElementById('secPatientSearchInput');
        if (inp) inp.value = '';
        renderPatientSearchResults();
    });

    // تعبئة تلقائية للاسم والهاتف والعنوان + إظهار الكود عند كتابة كود المريض أو رقم الهاتف
    document.getElementById('entryLookup')?.addEventListener('input', (e) => {
        const q = e.target.value.trim().toLowerCase();
        if (q.length < 3) {
            updateEntryCodePreview(null);
            return;
        }
        const found = KayanStore.getPatients().find(p =>
            String(p.code || '').toLowerCase() === q ||
            String(p.phone || '').includes(q)
        );
        if (found) {
            document.getElementById('entryPatientName').value = found.name || '';
            document.getElementById('entryPhone').value = found.phone || '';
            document.getElementById('entryAddress').value = found.address || '';
            updateEntryCodePreview(found);
        } else {
            updateEntryCodePreview(null);
        }
    });

    // حفظ أو تعديل كشف / جلسة / تغذية مع توليد كود تلقائي للمريض الجديد + حفظ العنوان
    document.getElementById('entryForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!canSecWrite()) return;
        const editId = document.getElementById('entryEditId').value;
        const branch = getActiveBranch();
        const name = document.getElementById('entryPatientName').value.trim();
        const phone = document.getElementById('entryPhone').value.trim();
        const address = document.getElementById('entryAddress').value.trim();
        const doctor = document.getElementById('entryDoctor').value;
        const type = document.getElementById('entryType').value;
        const date = document.getElementById('entryDate').value || today;
        const time = document.getElementById('entryTime').value || '';
        const price = Number(document.getElementById('entryPrice').value) || 0;
        const paid = price;
        const paymentMethod = document.getElementById('entryPaymentMethod')?.value || 'نقدي';
        const status = document.getElementById('entryStatus').value || 'مجدولة';

        const patients = KayanStore.getPatients();
        const sessions = KayanStore.getSessions();

        if (editId) {
            const sIdx = sessions.findIndex(x => x.id === editId);
            if (sIdx >= 0) {
                const oldSession = sessions[sIdx];
                sessions[sIdx] = { ...oldSession, patientName: name, phone, doctor, type, date, time, price, paid, paymentMethod, status };
                KayanStore.saveSessions(sessions);

                const pIdx = patients.findIndex(p => (oldSession.patientId && p.id === oldSession.patientId) || p.phone === oldSession.phone || p.phone === phone);
                if (pIdx >= 0) {
                    patients[pIdx] = { ...patients[pIdx], name, phone, address: address || patients[pIdx].address || '' };
                    if (!patients[pIdx].code) patients[pIdx].code = generateNextPatientCode(patients);
                    KayanStore.savePatients(patients);
                }
                showToast('تم تعديل السجل بنجاح');
            }
        } else {
            let p = patients.find(x => x.phone === phone);
            if (!p) {
                p = {
                    id: 'p-' + Date.now(),
                    code: generateNextPatientCode(patients),
                    name,
                    phone,
                    address,
                    branch,
                    doctor,
                    createdAt: today,
                    notes: ''
                };
                patients.unshift(p);
                KayanStore.savePatients(patients);
            } else {
                let changed = false;
                if (!p.code) {
                    p.code = generateNextPatientCode(patients);
                    changed = true;
                }
                if (address && p.address !== address) {
                    p.address = address;
                    changed = true;
                }
                if (name && p.name !== name) {
                    p.name = name;
                    changed = true;
                }
                if (changed) KayanStore.savePatients(patients);
            }

            sessions.unshift({
                id: 's-' + Date.now(),
                patientId: p.id,
                patientCode: p.code,
                patientName: name,
                phone,
                branch,
                doctor,
                type,
                date,
                time,
                price,
                paid,
                paymentMethod,
                status,
                clinicalNotes: ''
            });
            KayanStore.saveSessions(sessions);
            showToast(`تم الحفظ بنجاح (كود المريض: ${p.code})`);
        }

        document.getElementById('entryForm').reset();
        document.getElementById('entryEditId').value = '';
        document.getElementById('entryModal').classList.remove('open');
        refreshAllSec();
    });

    // حفظ أو تعديل باكدج
    document.getElementById('packageForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!canSecWrite()) return;
        const editId = document.getElementById('pkgEditId').value;
        const all = KayanStore.getPackages();
        const payload = {
            patientName: document.getElementById('pkgPatient').value.trim(),
            phone: document.getElementById('pkgPhone').value.trim(),
            doctor: document.getElementById('pkgDoctor').value,
            packageName: document.getElementById('pkgName').value.trim(),
            totalSessions: Number(document.getElementById('pkgTotalSessions').value) || 1,
            totalPrice: Number(document.getElementById('pkgTotalPrice').value) || 0,
            paid: Number(document.getElementById('pkgPaid').value) || 0,
            paymentMethod: document.getElementById('pkgPaymentMethod').value || 'نقدي',
            date: document.getElementById('pkgDate').value || today
        };

        if (editId) {
            const idx = all.findIndex(x => x.id === editId);
            if (idx >= 0) {
                const used = Math.min(payload.totalSessions, Math.max(0, Number(document.getElementById('pkgUsedSessions').value) || 0));
                all[idx] = { ...all[idx], ...payload, usedSessions: used };
                KayanStore.savePackages(all);
                showToast('تم تعديل الباكدج بنجاح');
            }
        } else {
            const pkgCode = generateNextPackageCode(all);
            all.unshift({
                id: 'pkg-' + Date.now(),
                code: pkgCode,
                branch: getActiveBranch(),
                usedSessions: 0,
                ...payload
            });
            KayanStore.savePackages(all);
            showToast(`تم إضافة الباكدج بنجاح (كود: ${pkgCode})`);
        }

        document.getElementById('packageForm').reset();
        document.getElementById('pkgEditId').value = '';
        document.getElementById('packageModal').classList.remove('open');
        refreshAllSec();
    });

    // حفظ أو تعديل مصروف
    document.getElementById('secExpenseForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!canSecWrite()) return;
        const editId = document.getElementById('secExpEditId').value;
        const all = KayanStore.getExpenses();
        const payload = {
            title: document.getElementById('secExpTitle').value.trim(),
            amount: Number(document.getElementById('secExpAmount').value) || 0,
            date: document.getElementById('secExpDate').value || today
        };

        if (editId) {
            const idx = all.findIndex(x => x.id === editId);
            if (idx >= 0) {
                all[idx] = { ...all[idx], ...payload };
                KayanStore.saveExpenses(all);
                showToast('تم تعديل المصروف بنجاح');
            }
        } else {
            all.unshift({ id: 'e-' + Date.now(), branch: getActiveBranch(), ...payload });
            KayanStore.saveExpenses(all);
            showToast('تم تسجيل المصروف');
        }

        document.getElementById('secExpenseForm').reset();
        document.getElementById('secExpEditId').value = '';
        document.getElementById('secExpenseModal').classList.remove('open');
        refreshAllSec();
    });

    // حفظ أو تعديل موعد ثابت
    document.getElementById('fixedForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!canSecWrite()) return;
        const editId = document.getElementById('fixEditId').value;
        const all = KayanStore.getFixedAppointments();
        const payload = {
            patientName: document.getElementById('fixPatient').value.trim(),
            phone: document.getElementById('fixPhone').value.trim(),
            doctor: document.getElementById('fixDoctor').value,
            type: document.getElementById('fixType').value,
            days: document.getElementById('fixDays').value.trim(),
            time: document.getElementById('fixTime').value
        };

        if (editId) {
            const idx = all.findIndex(x => x.id === editId);
            if (idx >= 0) {
                all[idx] = { ...all[idx], ...payload };
                KayanStore.saveFixedAppointments(all);
                showToast('تم تعديل الموعد الثابت بنجاح');
            }
        } else {
            all.unshift({ id: 'fa-' + Date.now(), branch: getActiveBranch(), ...payload });
            KayanStore.saveFixedAppointments(all);
            showToast('تم حفظ الموعد الثابت');
        }

        document.getElementById('fixedForm').reset();
        document.getElementById('fixEditId').value = '';
        document.getElementById('fixedModal').classList.remove('open');
        renderFixed();
    });

    refreshAllSec();
});
