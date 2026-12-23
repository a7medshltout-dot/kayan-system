// منطق صفحة إدارة المرضى والجلسات (patient.html)

let patientUser = null;

function getScopedPatients() {
    const all = KayanStore.getPatients();
    if (patientUser.role === 'branch' && patientUser.branch !== 'الكل') {
        return all.filter(p => p.branch === patientUser.branch);
    }
    return all;
}

function getScopedSessions() {
    const all = KayanStore.getSessions();
    if (patientUser.role === 'branch' && patientUser.branch !== 'الكل') {
        return all.filter(s => s.branch === patientUser.branch);
    }
    return all;
}

function initTabs() {
    const btns = document.querySelectorAll('.tab-btn');
    const panels = document.querySelectorAll('.tab-panel');
    btns.forEach(btn => {
        btn.addEventListener('click', () => {
            btns.forEach(b => b.classList.remove('active'));
            panels.forEach(p => p.classList.remove('active'));
            btn.classList.add('active');
            const target = document.getElementById(btn.getAttribute('data-tab'));
            if (target) target.classList.add('active');
        });
    });
}

function renderPatientsTable() {
    const tbody = document.getElementById('patientsTableBody');
    if (!tbody) return;

    const query = (document.getElementById('patientSearch')?.value || '').trim().toLowerCase();
    const branchFilter = document.getElementById('patientBranchFilter')?.value || '';
    let list = getScopedPatients();

    if (branchFilter) list = list.filter(p => p.branch === branchFilter);
    if (query) {
        list = list.filter(p =>
            String(p.name).toLowerCase().includes(query) ||
            String(p.phone).includes(query) ||
            String(p.code).toLowerCase().includes(query)
        );
    }

    const canWrite = !isReadOnlyAdmin(patientUser);

    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="empty-state">لا يوجد مرضى مطابقون للبحث.</td></tr>`;
        return;
    }

    tbody.innerHTML = list.map(p => `
        <tr>
            <td><span class="badge badge-code">${escapeHtml(p.code)}</span></td>
            <td><strong>${escapeHtml(p.name)}</strong></td>
            <td style="direction:ltr;text-align:right;">${escapeHtml(p.phone)}</td>
            <td>${escapeHtml(p.branch)}</td>
            <td>${escapeHtml(p.doctor || '-')}</td>
            <td>${formatDateAr(p.createdAt)}</td>
            <td>
                <div class="actions-cell">
                    ${canWrite ? `
                        <button class="btn-gold btn-sm" onclick="openSessionModalForPatient('${escapeHtml(p.id)}')">+ جلسة</button>
                        <button class="btn-outline btn-sm" onclick="editPatient('${escapeHtml(p.id)}')">تعديل</button>
                        <button class="btn-danger btn-sm" onclick="deletePatient('${escapeHtml(p.id)}')">حذف</button>
                    ` : `<span class="badge badge-readonly">للعرض فقط</span>`}
                </div>
            </td>
        </tr>
    `).join('');
}

function renderSessionsTable() {
    const tbody = document.getElementById('sessionsTableBody');
    if (!tbody) return;

    const query = (document.getElementById('sessionSearch')?.value || '').trim().toLowerCase();
    const typeFilter = document.getElementById('sessionTypeFilter')?.value || '';
    let list = getScopedSessions();

    if (typeFilter) list = list.filter(s => s.type === typeFilter);
    if (query) {
        list = list.filter(s =>
            String(s.patientName).toLowerCase().includes(query) ||
            String(s.phone).includes(query) ||
            String(s.patientCode).toLowerCase().includes(query)
        );
    }

    const canWrite = !isReadOnlyAdmin(patientUser);

    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9" class="empty-state">لا توجد جلسات مطابقة للبحث.</td></tr>`;
        return;
    }

    tbody.innerHTML = list.map(s => {
        const typeClass = String(s.type).includes('تغذية')
            ? 'badge-nutrition'
            : String(s.type).includes('كشف') ? 'badge-consult' : 'badge-physio';
        const statusClass = s.status === 'مكتملة'
            ? 'badge-success'
            : s.status === 'ملغاة' ? 'badge-danger' : 'badge-warning';
        const waUrl = buildWhatsAppLink(s.phone, s.patientName, s.type, s.date, s.time, s.branch);

        return `
            <tr>
                <td><span class="badge badge-code">${escapeHtml(s.patientCode || '-')}</span></td>
                <td>
                    <strong>${escapeHtml(s.patientName)}</strong>
                    <div style="font-size:11px;color:#64748b;direction:ltr;text-align:right;">${escapeHtml(s.phone)}</div>
                </td>
                <td>${escapeHtml(s.branch)}</td>
                <td><span class="badge ${typeClass}">${escapeHtml(s.type)}</span></td>
                <td>${formatDateAr(s.date)} ${s.time ? `<div style="font-size:11px;color:#64748b;">${escapeHtml(s.time)}</div>` : ''}</td>
                <td>${formatCurrency(s.price)}</td>
                <td><strong>${formatCurrency(s.paid)}</strong></td>
                <td><span class="badge ${statusClass}">${escapeHtml(s.status)}</span></td>
                <td>
                    <div class="actions-cell">
                        <a href="${waUrl}" target="_blank" rel="noopener" class="btn-whatsapp btn-sm">💬</a>
                        ${canWrite ? `<button class="btn-danger btn-sm" onclick="deleteSession('${escapeHtml(s.id)}')">حذف</button>` : ''}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function populateDoctorSelect(selectId, branch = '', selectedValue = '') {
    const sel = document.getElementById(selectId);
    if (!sel) return;
    let docs = KayanStore.getDoctors().filter(d => d.active !== false);
    if (branch && branch !== 'الكل') {
        docs = docs.filter(d => doesDoctorWorkInBranch(d, branch));
    }
    sel.innerHTML = `<option value="">— اختر الطبيب (${docs.length}) —</option>` +
        docs.map(d => {
            const roleLabel = getDoctorDisplayRole(d, branch);
            return `<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)} — ${escapeHtml(roleLabel)}</option>`;
        }).join('');
    if (selectedValue) sel.value = selectedValue;
}

function populatePatientDropdown() {
    const sel = document.getElementById('sessionPatientId');
    if (!sel) return;
    const patients = getScopedPatients();
    sel.innerHTML = patients.map(p =>
        `<option value="${escapeHtml(p.id)}">${escapeHtml(p.code)} - ${escapeHtml(p.name)} (${escapeHtml(p.branch)})</option>`
    ).join('');
}

function openPatientModal(patient = null) {
    if (isReadOnlyAdmin(patientUser)) return;
    const modal = document.getElementById('patientModal');
    const title = document.getElementById('patientModalTitle');
    const all = KayanStore.getPatients();
    const defaultBranch = patient ? patient.branch : (patientUser.role === 'branch' ? patientUser.branch : KAYAN_BRANCHES[0]);

    document.getElementById('editPatientId').value = patient ? patient.id : '';
    document.getElementById('patientCodePreview').value = patient ? patient.code : generateNextPatientCode(all);
    document.getElementById('patientName').value = patient ? patient.name : '';
    document.getElementById('patientPhone').value = patient ? patient.phone : '';
    populateDoctorSelect('patientDoctor', defaultBranch, patient ? (patient.doctor || '') : '');
    document.getElementById('patientNotes').value = patient ? (patient.notes || '') : '';

    const branchSel = document.getElementById('patientBranch');
    if (patientUser.role === 'branch') {
        branchSel.value = patientUser.branch;
        branchSel.disabled = true;
    } else {
        branchSel.disabled = false;
        branchSel.value = defaultBranch;
    }

    title.textContent = patient ? 'تعديل بيانات المريض' : 'تسجيل مريض جديد (كود تلقائي)';
    modal.classList.add('open');
}

function editPatient(id) {
    const p = KayanStore.getPatients().find(x => x.id === id);
    if (p) openPatientModal(p);
}

function deletePatient(id) {
    if (isReadOnlyAdmin(patientUser)) return;
    if (!confirm('هل أنت متأكد من حذف هذا المريض؟')) return;
    const list = KayanStore.getPatients().filter(x => x.id !== id);
    KayanStore.savePatients(list);
    showToast('تم حذف المريض');
    renderPatientsTable();
    populatePatientDropdown();
}

function openSessionModal(defaultType = 'جلسة علاج طبيعي', defaultPatientId = '') {
    if (isReadOnlyAdmin(patientUser)) return;
    populatePatientDropdown();
    const patients = getScopedPatients();
    if (patients.length === 0) {
        showToast('أضف مريضاً أولاً قبل تسجيل جلسة', 'error');
        openPatientModal();
        return;
    }
    const modal = document.getElementById('sessionModal');
    if (defaultPatientId) document.getElementById('sessionPatientId').value = defaultPatientId;
    const chosenPatient = patients.find(p => p.id === document.getElementById('sessionPatientId').value);
    populateDoctorSelect('sessionDoctor', chosenPatient ? chosenPatient.branch : '', chosenPatient ? (chosenPatient.doctor || '') : '');
    document.getElementById('sessionType').value = defaultType;
    document.getElementById('sessionDate').value = getTodayISO();
    document.getElementById('sessionTime').value = '14:00';
    modal.classList.add('open');
}

function openSessionModalForPatient(patientId) {
    openSessionModal('جلسة علاج طبيعي', patientId);
}

function deleteSession(id) {
    if (isReadOnlyAdmin(patientUser)) return;
    if (!confirm('هل أنت متأكد من حذف هذه الجلسة؟')) return;
    const list = KayanStore.getSessions().filter(x => x.id !== id);
    KayanStore.saveSessions(list);
    showToast('تم حذف الجلسة');
    renderSessionsTable();
}

document.addEventListener('DOMContentLoaded', () => {
    patientUser = requireAuth();
    if (!patientUser) return;

    KayanStore.init();
    hydrateUserShell(patientUser);
    initTabs();

    // إخفاء فلتر الفرع لموظفي الفرع الواحد
    const branchFilter = document.getElementById('patientBranchFilter');
    if (branchFilter && patientUser.role === 'branch') {
        branchFilter.style.display = 'none';
    }

    // أزرار فتح النوافذ
    document.getElementById('openPatientModalBtn')?.addEventListener('click', () => openPatientModal());
    document.getElementById('openSessionModalBtn')?.addEventListener('click', () => openSessionModal('جلسة علاج طبيعي'));
    document.getElementById('openNutritionModalBtn')?.addEventListener('click', () => openSessionModal('جلسة تغذية علاجية'));

    // إغلاق النوافذ
    document.querySelectorAll('[data-close-modal]').forEach(el => {
        el.addEventListener('click', () => {
            el.closest('.modal-backdrop')?.classList.remove('open');
        });
    });

    // حفظ مريض
    document.getElementById('patientForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        if (isReadOnlyAdmin(patientUser)) return;

        const all = KayanStore.getPatients();
        const editId = document.getElementById('editPatientId').value;
        const payload = {
            name: document.getElementById('patientName').value.trim(),
            phone: document.getElementById('patientPhone').value.trim(),
            branch: patientUser.role === 'branch' ? patientUser.branch : document.getElementById('patientBranch').value,
            doctor: document.getElementById('patientDoctor').value.trim(),
            notes: document.getElementById('patientNotes').value.trim()
        };

        if (editId) {
            const idx = all.findIndex(x => x.id === editId);
            if (idx >= 0) {
                all[idx] = { ...all[idx], ...payload };
                showToast('تم تحديث بيانات المريض');
            }
        } else {
            all.unshift({
                id: 'p-' + Date.now(),
                code: generateNextPatientCode(all),
                createdAt: getTodayISO(),
                ...payload
            });
            showToast('تم تسجيل المريض وتوليد الكود تلقائياً');
        }

        KayanStore.savePatients(all);
        document.getElementById('patientModal').classList.remove('open');
        renderPatientsTable();
        populatePatientDropdown();
    });

    // حفظ جلسة / كشف / تغذية
    document.getElementById('sessionForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        if (isReadOnlyAdmin(patientUser)) return;

        const patientId = document.getElementById('sessionPatientId').value;
        const patient = KayanStore.getPatients().find(p => p.id === patientId);
        if (!patient) return;

        const sessions = KayanStore.getSessions();
        const price = Number(document.getElementById('sessionPrice').value) || 0;
        const paid = Number(document.getElementById('sessionPaid').value) || 0;

        sessions.unshift({
            id: 's-' + Date.now(),
            patientId: patient.id,
            patientCode: patient.code,
            patientName: patient.name,
            phone: patient.phone,
            branch: patient.branch,
            doctor: document.getElementById('sessionDoctor').value.trim() || patient.doctor || '',
            type: document.getElementById('sessionType').value,
            date: document.getElementById('sessionDate').value || getTodayISO(),
            time: document.getElementById('sessionTime').value || '',
            price,
            paid,
            status: document.getElementById('sessionStatus').value || 'مجدولة',
            clinicalNotes: document.getElementById('sessionNotes').value.trim()
        });

        KayanStore.saveSessions(sessions);
        document.getElementById('sessionForm').reset();
        document.getElementById('sessionModal').classList.remove('open');
        showToast('تم تسجيل الجلسة بنجاح');
        renderSessionsTable();
    });

    // البحث والفلاتر
    document.getElementById('patientSearch')?.addEventListener('input', renderPatientsTable);
    document.getElementById('patientBranchFilter')?.addEventListener('change', renderPatientsTable);
    document.getElementById('sessionSearch')?.addEventListener('input', renderSessionsTable);
    document.getElementById('sessionTypeFilter')?.addEventListener('change', renderSessionsTable);

    // قراءة بارامتر الرابط ?quick=nutrition لفتح نموذج التغذية مباشرة
    const params = new URLSearchParams(window.location.search);
    if (params.get('tab') === 'sessions') {
        document.querySelector('[data-tab="sessionsTab"]')?.click();
    }
    if (params.get('quick') === 'nutrition' && !isReadOnlyAdmin(patientUser)) {
        document.querySelector('[data-tab="sessionsTab"]')?.click();
        openSessionModal('جلسة تغذية علاجية');
    }

    renderPatientsTable();
    renderSessionsTable();
    populatePatientDropdown();
});
