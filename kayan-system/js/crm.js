
let crmUser = null;

function isConsultDoctor(doc, branch) {
    if (!doc) return false;
    const role = (getDoctorDisplayRole(doc, branch) || '').trim();
    const field = (doc.field || '').trim();

    // لو للطبيب دور محدد في هذا الفرع يحتوي على "جلسات" فقط بدون "كشف" يُستبعد من حجز الكشف
    if (role) {
        return role.includes('كشف');
    }
    return field === 'كشف' || field === 'كشف وجلسات';
}

function populateCrmDoctors(selectedDoctor = '') {
    const branch = document.getElementById('cbBranch')?.value || KAYAN_BRANCHES[0];
    const sel = document.getElementById('cbDoctor');
    if (!sel) return;

    // دكاترة الكشف فقط (بدون دكاترة الجلسات فقط)
    let docs = KayanStore.getDoctors().filter(d =>
        d.active !== false &&
        doesDoctorWorkInBranch(d, branch) &&
        isConsultDoctor(d, branch)
    );

    docs.sort((a, b) => {
        const aOnly = a.field === 'كشف' ? 0 : 1;
        const bOnly = b.field === 'كشف' ? 0 : 1;
        return aOnly - bOnly;
    });

    if (docs.length === 0) {
        sel.innerHTML = `<option value="">لا يوجد دكاترة كشف مسجلين في فرع ${escapeHtml(branch)}</option>`;
        return;
    }

    sel.innerHTML = docs.map(d =>
        `<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)} — ${escapeHtml(getDoctorDisplayRole(d, branch))}</option>`
    ).join('');

    if (selectedDoctor) {
        // لو الحجز القديم كان على دكتور لم يعد في القائمة نبقيه ظاهر أثناء التعديل حتى لا يضيع
        if (!Array.from(sel.options).some(o => o.value === selectedDoctor)) {
            const opt = document.createElement('option');
            opt.value = selectedDoctor;
            opt.textContent = selectedDoctor;
            sel.appendChild(opt);
        }
        sel.value = selectedDoctor;
    }
}

function openCrmModalForNew() {
    if (crmUser.role !== 'crm') return;
    document.getElementById('crmBookingForm').reset();
    document.getElementById('cbEditId').value = '';
    document.getElementById('crmBookingModalTitle').textContent = 'تسجيل حجز كشف جديد';
    document.getElementById('cbDate').value = getTodayISO();
    document.getElementById('cbTime').value = '16:00';
    document.getElementById('cbAttended').value = 'لم يحضر بعد';
    populateCrmDoctors();
    document.getElementById('crmBookingModal').classList.add('open');
}

function editCrmBooking(id) {
    if (crmUser.role !== 'crm') return;
    const item = KayanStore.getCRM().find(x => x.id === id);
    if (!item) return;

    document.getElementById('cbEditId').value = item.id;
    document.getElementById('crmBookingModalTitle').textContent = `تعديل حجز — ${item.name}`;
    document.getElementById('cbName').value = item.name || '';
    document.getElementById('cbPhone').value = item.phone || '';
    document.getElementById('cbAddress').value = item.address || '';
    document.getElementById('cbBranch').value = item.branch || KAYAN_BRANCHES[0];
    populateCrmDoctors(item.doctor || '');
    document.getElementById('cbDate').value = item.date || getTodayISO();
    document.getElementById('cbTime').value = item.time || '16:00';
    document.getElementById('cbAttended').value = item.attended || 'لم يحضر بعد';
    document.getElementById('crmBookingModal').classList.add('open');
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
                        ${canWrite ? `<button type="button" class="btn-outline btn-sm" onclick="editCrmBooking('${escapeHtml(item.id)}')">تعديل</button>` : ''}
                        ${canWrite ? `<button type="button" class="btn-danger btn-sm" onclick="deleteCrmBooking('${escapeHtml(item.id)}')">حذف</button>` : ''}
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

    document.getElementById('openNewBookingBtn')?.addEventListener('click', openCrmModalForNew);

    document.getElementById('cbBranch')?.addEventListener('change', () => populateCrmDoctors());

    document.querySelectorAll('[data-close-modal]').forEach(el => {
        el.addEventListener('click', () => el.closest('.modal-backdrop')?.classList.remove('open'));
    });

    document.getElementById('crmBookingForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        if (crmUser.role !== 'crm') return;
        const editId = document.getElementById('cbEditId').value;
        const dateVal = document.getElementById('cbDate').value || getTodayISO();
        const payload = {
            name: document.getElementById('cbName').value.trim(),
            phone: document.getElementById('cbPhone').value.trim(),
            address: document.getElementById('cbAddress').value.trim(),
            branch: document.getElementById('cbBranch').value,
            doctor: document.getElementById('cbDoctor').value,
            dayName: getArabicDayName(dateVal),
            date: dateVal,
            time: document.getElementById('cbTime').value,
            attended: document.getElementById('cbAttended').value || 'لم يحضر بعد'
        };

        if (!payload.doctor) {
            showToast('اختر دكتور كشف متاح في هذا الفرع أولاً', 'error');
            return;
        }

        const all = KayanStore.getCRM();
        if (editId) {
            const idx = all.findIndex(x => x.id === editId);
            if (idx >= 0) {
                all[idx] = { ...all[idx], ...payload };
                KayanStore.saveCRM(all);
                showToast('تم تعديل الحجز بنجاح');
            }
        } else {
            all.unshift({ id: 'c-' + Date.now(), ...payload });
            KayanStore.saveCRM(all);
            showToast('تم إرسال الحجز لفرع ' + payload.branch + ' بنجاح');
        }

        document.getElementById('crmBookingForm').reset();
        document.getElementById('cbEditId').value = '';
        document.getElementById('crmBookingModal').classList.remove('open');
        renderCrmTable();
    });

    document.getElementById('crmSearch')?.addEventListener('input', renderCrmTable);
    document.getElementById('crmBranchFilter')?.addEventListener('change', renderCrmTable);
    document.getElementById('crmAttendedFilter')?.addEventListener('change', renderCrmTable);

    renderCrmTable();
});
