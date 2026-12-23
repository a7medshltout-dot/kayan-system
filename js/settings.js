// منطق صفحة الإعدادات وإدارة الأطباء (settings.html)
// متاحة للتعديل من حساب المدير العام (admin@kayan.local) فقط

let settingsUser = null;

function canEditSettings(user) {
    return (user || settingsUser)?.role === 'admin';
}

function getSpecBadgeClass(role) {
    const r = String(role || '');
    if (r.includes('تغذية')) return 'badge-nutrition';
    if (r.includes('مخ') || r.includes('عظام')) return 'badge-consult';
    if (r.includes('كشف وجلسات')) return 'badge-branch';
    if (r.includes('كشف')) return 'badge-consult';
    return 'badge-physio';
}

function renderBranchCheckboxes(selectedBranches = [], branchRoles = {}) {
    const container = document.getElementById('branchAssignContainer');
    if (!container) return;

    container.innerHTML = KAYAN_BRANCHES.map(branch => {
        const checked = selectedBranches.includes(branch) ? 'checked' : '';
        const customRole = branchRoles[branch] || '';
        return `
            <div style="display:flex;align-items:center;gap:10px;padding:8px 10px;border:1px solid #e4e8ef;border-radius:8px;background:#f8fafc;flex-wrap:wrap;">
                <label style="display:flex;align-items:center;gap:6px;margin:0;min-width:120px;cursor:pointer;font-weight:700;">
                    <input type="checkbox" class="s-branch-check" value="${escapeHtml(branch)}" ${checked} style="width:auto;" />
                    <span>فرع ${escapeHtml(branch)}</span>
                </label>
                <select class="s-branch-role" data-branch="${escapeHtml(branch)}" style="flex:1;min-width:200px;padding:6px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;">
                    <option value="">(نفس التخصص الأساسي)</option>
                    ${KAYAN_DOCTOR_SPECIALTIES.map(sp =>
                        `<option value="${escapeHtml(sp)}" ${customRole === sp ? 'selected' : ''}>${escapeHtml(sp)}</option>`
                    ).join('')}
                </select>
            </div>
        `;
    }).join('');
}

function renderSettingsKPIs(docs) {
    const grid = document.getElementById('settingsKpiGrid');
    if (!grid) return;

    const active = docs.filter(d => d.active !== false);
    const nutrition = active.filter(d => String(d.role).includes('تغذية')).length;
    const consults = active.filter(d => String(d.role).includes('كشف') && !String(d.role).includes('تغذية')).length;
    const physio = active.filter(d => String(d.role).includes('أخصائي') || String(d.role).includes('جلسات')).length;

    grid.innerHTML = `
        <div class="kpi-card gold">
            <div>
                <div class="kpi-label">إجمالي الأطباء النشطين</div>
                <div class="kpi-value">${active.length}</div>
            </div>
            <div class="kpi-icon">👨‍⚕️</div>
        </div>
        <div class="kpi-card">
            <div>
                <div class="kpi-label">دكاترة كشوفات</div>
                <div class="kpi-value">${consults}</div>
                <div class="kpi-sub">علاج طبيعي · مخ وأعصاب · عظام</div>
            </div>
            <div class="kpi-icon">🩺</div>
        </div>
        <div class="kpi-card nutrition">
            <div>
                <div class="kpi-label">تغذية علاجية</div>
                <div class="kpi-value">${nutrition}</div>
                <div class="kpi-sub">كشف وجلسات</div>
            </div>
            <div class="kpi-icon">🥗</div>
        </div>
        <div class="kpi-card success">
            <div>
                <div class="kpi-label">أخصائيو جلسات</div>
                <div class="kpi-value">${physio}</div>
                <div class="kpi-sub">علاج طبيعي</div>
            </div>
            <div class="kpi-icon">💪</div>
        </div>
    `;
}

function renderSettingsDoctors() {
    const tbody = document.getElementById('settingsDoctorsBody');
    if (!tbody) return;

    const query = (document.getElementById('settingsSearch')?.value || '').trim().toLowerCase();
    const branchFilter = document.getElementById('settingsBranchFilter')?.value || '';
    const roleFilter = document.getElementById('settingsRoleFilter')?.value || '';

    const allDocs = KayanStore.getDoctors();
    renderSettingsKPIs(allDocs);

    let list = allDocs;
    if (query) {
        list = list.filter(d =>
            String(d.name).toLowerCase().includes(query) ||
            String(d.role).toLowerCase().includes(query)
        );
    }
    if (branchFilter) {
        list = list.filter(d => doesDoctorWorkInBranch(d, branchFilter));
    }
    if (roleFilter) {
        list = list.filter(d => d.role === roleFilter || Object.values(d.branchRoles || {}).includes(roleFilter));
    }

    const editable = canEditSettings(settingsUser);

    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="empty-state">لا يوجد أطباء مطابقون للبحث.</td></tr>`;
        return;
    }

    tbody.innerHTML = list.map(d => {
        const branches = Array.isArray(d.branches) && d.branches.length > 0 ? d.branches : (d.branch ? [d.branch] : []);
        const branchBadges = branches.length > 0
            ? branches.map(b => {
                const override = d.branchRoles?.[b];
                return `<span class="badge ${override ? 'badge-branch' : 'badge-physio'}" style="margin:2px;">${escapeHtml(b)}${override ? ` (${escapeHtml(override)})` : ''}</span>`;
            }).join('')
            : `<span style="color:#94a3b8;font-size:12px;">لم تُحدد فروع بعد</span>`;

        return `
            <tr>
                <td><strong>${escapeHtml(d.name)}</strong></td>
                <td><span class="badge ${getSpecBadgeClass(d.role)}">${escapeHtml(d.role)}</span></td>
                <td>${branchBadges}</td>
                <td style="direction:ltr;text-align:right;">${escapeHtml(d.phone || '-')}</td>
                <td><span class="badge ${d.active !== false ? 'badge-success' : 'badge-danger'}">${d.active !== false ? 'نشط' : 'موقوف'}</span></td>
                <td>
                    <div class="actions-cell">
                        ${editable ? `
                            <button type="button" class="btn-outline btn-sm" onclick="openEditSettingsDoctor('${escapeHtml(d.id)}')">تعديل</button>
                            <button type="button" class="btn-danger btn-sm" onclick="deleteSettingsDoctor('${escapeHtml(d.id)}')">حذف</button>
                        ` : `<span class="badge badge-readonly">للمدير العام فقط</span>`}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function openSettingsDoctorModal(doc = null) {
    if (!canEditSettings(settingsUser)) return;
    document.getElementById('sDocId').value = doc ? doc.id : '';
    document.getElementById('sDocName').value = doc ? doc.name : '';
    document.getElementById('sDocPhone').value = doc ? (doc.phone || '') : '';
    document.getElementById('sDocField').value = doc ? (doc.field || 'كشف وجلسات') : 'كشف';
    document.getElementById('sDocRole').value = doc ? doc.role : KAYAN_DOCTOR_SPECIALTIES[0];
    document.getElementById('sDocActive').value = doc && doc.active === false ? 'false' : 'true';
    document.getElementById('settingsDoctorModalTitle').textContent = doc ? `تعديل بيانات: ${doc.name}` : 'إضافة طبيب جديد';

    const branches = doc ? (Array.isArray(doc.branches) ? doc.branches : (doc.branch ? [doc.branch] : [])) : [];
    renderBranchCheckboxes(branches, doc?.branchRoles || {});
    document.getElementById('settingsDoctorModal').classList.add('open');
}

function openEditSettingsDoctor(id) {
    const doc = KayanStore.getDoctors().find(x => x.id === id);
    if (doc) openSettingsDoctorModal(doc);
}

function deleteSettingsDoctor(id) {
    if (!canEditSettings(settingsUser)) return;
    if (!confirm('هل أنت متأكد من حذف هذا الطبيب من قائمة الأطباء؟')) return;
    const list = KayanStore.getDoctors().filter(x => x.id !== id);
    KayanStore.saveDoctors(list);
    showToast('تم حذف الطبيب بنجاح');
    renderSettingsDoctors();
}

document.addEventListener('DOMContentLoaded', () => {
    settingsUser = requireRole(['admin']);
    if (!settingsUser) return;

    KayanStore.init();
    hydrateUserShell(settingsUser);

    const editable = canEditSettings(settingsUser);
    const notice = document.getElementById('settingsAccessNotice');
    const addBtn = document.getElementById('addDoctorBtn');
    const resetBtn = document.getElementById('resetDoctorsBtn');

    if (!editable) {
        if (addBtn) addBtn.style.display = 'none';
        if (resetBtn) resetBtn.style.display = 'none';
        if (notice) {
            notice.innerHTML = `
                <div class="readonly-banner">
                    <span>🔒</span>
                    <span>صفحة تعديل قائمة الأطباء وتوزيعهم على الفروع مخصصة لحساب <strong>المدير العام (admin@kayan.local)</strong> فقط. يمكنك استعراض القائمة الحالية فقط.</span>
                </div>
            `;
        }
    } else if (notice) {
        notice.innerHTML = `
            <div style="background:#def7ec;border:1px solid #84e1bc;color:#14532d;padding:10px 16px;border-radius:8px;font-size:13px;font-weight:700;">
                ✅ صلاحية المدير العام مفعّلة هنا لإدارة الأطباء والتخصصات والفروع (مع بقاء المرضى والجلسات اليومية مراقبة فقط).
            </div>
        `;
    }

    addBtn?.addEventListener('click', () => openSettingsDoctorModal());

    document.getElementById('settingsExportBtn')?.addEventListener('click', () => {
        KayanStore.exportBackup();
        showToast('تم تحميل النسخة الاحتياطية');
    });

    resetBtn?.addEventListener('click', () => {
        if (!editable) return;
        if (!confirm('هل تريد إعادة ضبط قائمة الأطباء إلى القائمة الأساسية (11 طبيباً)؟')) return;
        localStorage.removeItem(KAYAN_STORAGE_KEYS.DOCTORS);
        seedInitialDataIfEmpty();
        showToast('تمت إعادة ضبط قائمة الـ 11 طبيب الأساسية');
        renderSettingsDoctors();
    });

    document.querySelectorAll('[data-close-modal]').forEach(el => {
        el.addEventListener('click', () => el.closest('.modal-backdrop')?.classList.remove('open'));
    });

    document.getElementById('settingsDoctorForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!editable) return;

        const branches = Array.from(document.querySelectorAll('.s-branch-check:checked')).map(cb => cb.value);
        const branchRoles = {};
        branches.forEach(b => {
            const sel = document.querySelector(`.s-branch-role[data-branch="${b}"]`);
            if (sel && sel.value) branchRoles[b] = sel.value;
        });

        const payload = {
            name: document.getElementById('sDocName').value.trim(),
            phone: document.getElementById('sDocPhone').value.trim(),
            field: document.getElementById('sDocField').value,
            role: document.getElementById('sDocRole').value,
            active: document.getElementById('sDocActive').value === 'true',
            branches,
            branchRoles
        };

        const list = KayanStore.getDoctors();
        const editId = document.getElementById('sDocId').value;
        if (editId) {
            const idx = list.findIndex(x => x.id === editId);
            if (idx >= 0) {
                list[idx] = { ...list[idx], ...payload };
                showToast('تم حفظ تعديلات الطبيب والفروع');
            }
        } else {
            list.push({ id: 'd-' + Date.now(), ...payload });
            showToast('تم إضافة الطبيب الجديد بنجاح');
        }

        KayanStore.saveDoctors(list);
        document.getElementById('settingsDoctorModal').classList.remove('open');
        renderSettingsDoctors();
    });

    document.getElementById('settingsSearch')?.addEventListener('input', renderSettingsDoctors);
    document.getElementById('settingsBranchFilter')?.addEventListener('change', renderSettingsDoctors);
    document.getElementById('settingsRoleFilter')?.addEventListener('change', renderSettingsDoctors);

    renderSettingsDoctors();
});
