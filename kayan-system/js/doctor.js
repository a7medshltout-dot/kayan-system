// منطق صفحة الأطباء وبوابة الطبيب (doctor.html)
// يدعم عدداً غير محدود من الأطباء مع تصنيف: كشوفات / جلسات علاج طبيعي / تغذية علاجية / كشوفات وجلسات

let docUser = null;

function getDoctorRoleBadgeClass(role) {
    if (String(role).includes('تغذية')) return 'badge-nutrition';
    if (String(role).includes('كشوفات وجلسات')) return 'badge-branch';
    if (String(role).includes('كشوفات')) return 'badge-consult';
    return 'badge-physio';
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

function populateDoctorNameFilter() {
    const sel = document.getElementById('doctorNameFilter');
    if (!sel) return;
    const prev = sel.value;
    let docs = KayanStore.getDoctors();
    const scopedBranch = docUser.role === 'branch' && docUser.branch !== 'الكل' ? docUser.branch : '';
    if (scopedBranch) {
        docs = docs.filter(d => doesDoctorWorkInBranch(d, scopedBranch));
    }
    sel.innerHTML = `<option value="">كل الأطباء (${docs.length})</option>` +
        docs.map(d => `<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)} — ${escapeHtml(getDoctorDisplayRole(d, scopedBranch))}</option>`).join('');
    if (prev) sel.value = prev;
}

function renderDoctorKPIs(sessions) {
    const today = getTodayISO();
    const todayList = sessions.filter(s => s.date === today);
    const docs = KayanStore.getDoctors().filter(d => d.active !== false);
    const consultDocs = docs.filter(d => String(d.role).includes('كشوفات')).length;
    const sessionDocs = docs.filter(d => String(d.role).includes('جلسات')).length;
    const nutritionDocs = docs.filter(d => String(d.role).includes('تغذية')).length;
    const completed = todayList.filter(s => s.status === 'مكتملة').length;

    const grid = document.getElementById('doctorKpiGrid');
    if (!grid) return;

    grid.innerHTML = `
        <div class="kpi-card gold">
            <div>
                <div class="kpi-label">إجمالي الأطباء النشطين</div>
                <div class="kpi-value">${docs.length}</div>
                <div class="kpi-sub">${consultDocs} كشوفات · ${sessionDocs} جلسات · ${nutritionDocs} تغذية</div>
            </div>
            <div class="kpi-icon">👨‍⚕️</div>
        </div>
        <div class="kpi-card">
            <div>
                <div class="kpi-label">حالات اليوم</div>
                <div class="kpi-value">${todayList.length}</div>
            </div>
            <div class="kpi-icon">🩺</div>
        </div>
        <div class="kpi-card nutrition">
            <div>
                <div class="kpi-label">تغذية علاجية اليوم</div>
                <div class="kpi-value">${todayList.filter(s => String(s.type).includes('تغذية')).length}</div>
            </div>
            <div class="kpi-icon">🥗</div>
        </div>
        <div class="kpi-card success">
            <div>
                <div class="kpi-label">مكتملة اليوم</div>
                <div class="kpi-value">${completed}</div>
            </div>
            <div class="kpi-icon">✅</div>
        </div>
    `;
}

function renderDoctorQueue() {
    const tbody = document.getElementById('doctorQueueBody');
    if (!tbody) return;

    const doctorFilter = document.getElementById('doctorNameFilter')?.value || '';
    const typeFilter = document.getElementById('doctorTypeFilter')?.value || '';
    const branchFilter = document.getElementById('doctorBranchFilter')?.value || '';
    const dateFilter = document.getElementById('doctorDateFilter')?.value || '';

    let sessions = KayanStore.getSessions();
    if (docUser.role === 'branch' && docUser.branch !== 'الكل') {
        sessions = sessions.filter(s => s.branch === docUser.branch);
    }
    if (branchFilter) sessions = sessions.filter(s => s.branch === branchFilter);
    if (doctorFilter) sessions = sessions.filter(s => s.doctor === doctorFilter);
    if (typeFilter) sessions = sessions.filter(s => s.type === typeFilter);
    if (dateFilter) sessions = sessions.filter(s => s.date === dateFilter);

    renderDoctorKPIs(KayanStore.getSessions());

    if (sessions.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" class="empty-state">لا توجد جلسات أو كشوفات مطابقة للفلتر.</td></tr>`;
        return;
    }

    const canWrite = !isReadOnlyAdmin(docUser);

    tbody.innerHTML = sessions.map(s => {
        const typeClass = String(s.type).includes('تغذية')
            ? 'badge-nutrition'
            : String(s.type).includes('كشف') ? 'badge-consult' : 'badge-physio';
        const statusClass = s.status === 'مكتملة'
            ? 'badge-success'
            : s.status === 'ملغاة' ? 'badge-danger' : 'badge-warning';

        return `
            <tr>
                <td><span class="badge badge-code">${escapeHtml(s.patientCode || '-')}</span></td>
                <td><strong>${escapeHtml(s.patientName)}</strong></td>
                <td>${escapeHtml(s.doctor || 'غير محدد')}</td>
                <td>${escapeHtml(s.branch)}</td>
                <td><span class="badge ${typeClass}">${escapeHtml(s.type)}</span></td>
                <td>${formatDateAr(s.date)} ${s.time ? `<div style="font-size:11px;color:#64748b;">${escapeHtml(s.time)}</div>` : ''}</td>
                <td>${escapeHtml(s.clinicalNotes || 'لا توجد ملاحظات بعد')}</td>
                <td>
                    <div class="actions-cell">
                        <span class="badge ${statusClass}">${escapeHtml(s.status)}</span>
                        ${canWrite ? `<button class="btn-primary btn-sm" onclick="openClinicalModal('${escapeHtml(s.id)}')">ملاحظات / حالة</button>` : ''}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function renderDoctorsDirectory() {
    const tbody = document.getElementById('doctorsDirectoryBody');
    if (!tbody) return;

    const query = (document.getElementById('dirSearch')?.value || '').trim().toLowerCase();
    const roleFilter = document.getElementById('dirRoleFilter')?.value || '';
    const branchFilter = document.getElementById('dirBranchFilter')?.value || '';
    const today = getTodayISO();
    const todaySessions = KayanStore.getSessions().filter(s => s.date === today);

    let docs = KayanStore.getDoctors();
    if (docUser.role === 'branch' && docUser.branch !== 'الكل') {
        docs = docs.filter(d => doesDoctorWorkInBranch(d, docUser.branch));
    }
    if (query) docs = docs.filter(d => String(d.name).toLowerCase().includes(query));
    if (roleFilter) docs = docs.filter(d => String(d.role).includes(roleFilter) || Object.values(d.branchRoles || {}).some(r => String(r).includes(roleFilter)));
    if (branchFilter) docs = docs.filter(d => doesDoctorWorkInBranch(d, branchFilter));

    const canWrite = docUser.role === 'admin';

    if (docs.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="empty-state">لا يوجد أطباء مطابقون للبحث.</td></tr>`;
        return;
    }

    tbody.innerHTML = docs.map(d => {
        const count = todaySessions.filter(s => s.doctor === d.name).length;
        const branches = Array.isArray(d.branches) && d.branches.length > 0 ? d.branches : (d.branch ? [d.branch] : []);
        const branchText = branches.length > 0
            ? branches.map(b => `${escapeHtml(b)}${d.branchRoles?.[b] ? ` (${escapeHtml(d.branchRoles[b])})` : ''}`).join(' · ')
            : 'غير محدد';
        return `
            <tr>
                <td><strong>${escapeHtml(d.name)}</strong></td>
                <td><span class="badge ${getDoctorRoleBadgeClass(d.role)}">${escapeHtml(d.role)}</span></td>
                <td>${branchText}</td>
                <td><strong>${count}</strong> حالة</td>
                <td style="direction:ltr;text-align:right;">${escapeHtml(d.phone || '-')}</td>
                <td><span class="badge ${d.active !== false ? 'badge-success' : 'badge-danger'}">${d.active !== false ? 'نشط' : 'غير نشط'}</span></td>
                <td>
                    <div class="actions-cell">
                        ${canWrite ? `
                            <a href="settings.html" class="btn-outline btn-sm">إدارة من الإعدادات</a>
                        ` : `<span class="badge badge-readonly">تعديل المدير العام فقط</span>`}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function openDoctorModal(doc = null) {
    if (isReadOnlyAdmin(docUser)) return;
    document.getElementById('editDoctorId').value = doc ? doc.id : '';
    document.getElementById('docName').value = doc ? doc.name : '';
    document.getElementById('docRole').value = doc ? doc.role : 'كشوفات';
    document.getElementById('docBranch').value = doc ? doc.branch : (docUser.role === 'branch' ? docUser.branch : 'المهندسين');
    document.getElementById('docPhone').value = doc ? (doc.phone || '') : '';
    document.getElementById('docActive').value = doc && doc.active === false ? 'false' : 'true';
    document.getElementById('doctorModalTitle').textContent = doc ? 'تعديل بيانات الطبيب' : 'إضافة طبيب / أخصائي جديد';
    document.getElementById('doctorModal').classList.add('open');
}

function editDoctor(id) {
    const doc = KayanStore.getDoctors().find(x => x.id === id);
    if (doc) openDoctorModal(doc);
}

function deleteDoctor(id) {
    if (isReadOnlyAdmin(docUser)) return;
    if (!confirm('هل أنت متأكد من حذف هذا الطبيب من الدليل؟')) return;
    const list = KayanStore.getDoctors().filter(x => x.id !== id);
    KayanStore.saveDoctors(list);
    showToast('تم حذف الطبيب');
    populateDoctorNameFilter();
    renderDoctorsDirectory();
    renderDoctorKPIs(KayanStore.getSessions());
}

function openClinicalModal(sessionId) {
    if (isReadOnlyAdmin(docUser)) return;
    const s = KayanStore.getSessions().find(x => x.id === sessionId);
    if (!s) return;

    document.getElementById('clinicalSessionId').value = s.id;
    document.getElementById('clinicalPatientTitle').textContent = `${s.patientName} (${s.patientCode}) - ${s.type}`;
    document.getElementById('clinicalStatus').value = s.status || 'مجدولة';
    document.getElementById('clinicalNotes').value = s.clinicalNotes || '';
    document.getElementById('clinicalModal').classList.add('open');
}

document.addEventListener('DOMContentLoaded', () => {
    docUser = requireAuth();
    if (!docUser) return;

    KayanStore.init();
    hydrateUserShell(docUser);
    initTabs();

    const dateFilter = document.getElementById('doctorDateFilter');
    if (dateFilter) dateFilter.value = getTodayISO();

    document.getElementById('openDoctorModalBtn')?.addEventListener('click', () => openDoctorModal());

    document.getElementById('doctorNameFilter')?.addEventListener('change', renderDoctorQueue);
    document.getElementById('doctorTypeFilter')?.addEventListener('change', renderDoctorQueue);
    document.getElementById('doctorBranchFilter')?.addEventListener('change', renderDoctorQueue);
    dateFilter?.addEventListener('change', renderDoctorQueue);

    document.getElementById('dirSearch')?.addEventListener('input', renderDoctorsDirectory);
    document.getElementById('dirRoleFilter')?.addEventListener('change', renderDoctorsDirectory);
    document.getElementById('dirBranchFilter')?.addEventListener('change', renderDoctorsDirectory);

    document.querySelectorAll('[data-close-modal]').forEach(el => {
        el.addEventListener('click', () => {
            el.closest('.modal-backdrop')?.classList.remove('open');
        });
    });

    document.getElementById('clinicalForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        if (isReadOnlyAdmin(docUser)) return;

        const id = document.getElementById('clinicalSessionId').value;
        const sessions = KayanStore.getSessions();
        const idx = sessions.findIndex(x => x.id === id);
        if (idx >= 0) {
            sessions[idx].status = document.getElementById('clinicalStatus').value;
            sessions[idx].clinicalNotes = document.getElementById('clinicalNotes').value.trim();
            KayanStore.saveSessions(sessions);
            showToast('تم حفظ الملاحظات الطبية وتحديث الحالة');
        }
        document.getElementById('clinicalModal').classList.remove('open');
        renderDoctorQueue();
        renderDoctorsDirectory();
    });

    document.getElementById('doctorForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        if (isReadOnlyAdmin(docUser)) return;

        const list = KayanStore.getDoctors();
        const editId = document.getElementById('editDoctorId').value;
        const payload = {
            name: document.getElementById('docName').value.trim(),
            role: document.getElementById('docRole').value,
            branch: document.getElementById('docBranch').value,
            phone: document.getElementById('docPhone').value.trim(),
            active: document.getElementById('docActive').value === 'true'
        };

        if (editId) {
            const idx = list.findIndex(x => x.id === editId);
            if (idx >= 0) {
                list[idx] = { ...list[idx], ...payload };
                showToast('تم تحديث بيانات الطبيب');
            }
        } else {
            list.push({ id: 'd-' + Date.now(), ...payload });
            showToast('تم إضافة الطبيب بنجاح');
        }

        KayanStore.saveDoctors(list);
        document.getElementById('doctorModal').classList.remove('open');
        populateDoctorNameFilter();
        renderDoctorsDirectory();
        renderDoctorKPIs(KayanStore.getSessions());
    });

    populateDoctorNameFilter();
    renderDoctorQueue();
    renderDoctorsDirectory();
});
