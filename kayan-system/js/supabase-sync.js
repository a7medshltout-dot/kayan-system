// طبقة المزامنة الحقيقية واللحظية مع قاعدة بيانات Supabase
// بتربط KayanStore تلقائياً بالجداول السبعة في Supabase بدون تغيير منطق الواجهة

const KAYAN_SYNC_TABLES = {
    doctors: {
        table: 'kayan_doctors',
        key: () => KAYAN_STORAGE_KEYS.DOCTORS,
        toRemote: d => ({
            id: d.id,
            name: d.name,
            field: d.field || 'كشف وجلسات',
            role: d.role || '',
            branches: Array.isArray(d.branches) ? d.branches : [],
            branch_roles: d.branchRoles || {},
            phone: d.phone || '',
            active: d.active !== false
        }),
        fromRemote: r => ({
            id: r.id,
            name: r.name,
            field: r.field || 'كشف وجلسات',
            role: r.role || '',
            branches: Array.isArray(r.branches) ? r.branches : [],
            branchRoles: r.branch_roles || {},
            phone: r.phone || '',
            active: r.active !== false
        })
    },
    patients: {
        table: 'kayan_patients',
        key: () => KAYAN_STORAGE_KEYS.PATIENTS,
        toRemote: p => ({
            id: p.id,
            code: p.code || null,
            name: p.name,
            phone: p.phone,
            address: p.address || '',
            branch: p.branch,
            doctor: p.doctor || '',
            notes: p.notes || '',
            created_at: p.createdAt || getTodayISO()
        }),
        fromRemote: r => ({
            id: r.id,
            code: r.code || '',
            name: r.name,
            phone: r.phone,
            address: r.address || '',
            branch: r.branch,
            doctor: r.doctor || '',
            notes: r.notes || '',
            createdAt: r.created_at || ''
        })
    },
    sessions: {
        table: 'kayan_sessions',
        key: () => KAYAN_STORAGE_KEYS.SESSIONS,
        toRemote: s => ({
            id: s.id,
            patient_id: s.patientId || null,
            patient_code: s.patientCode || '',
            patient_name: s.patientName,
            phone: s.phone,
            branch: s.branch,
            doctor: s.doctor || '',
            type: s.type,
            date: s.date,
            time: s.time || '',
            price: Number(s.price) || 0,
            paid: Number(s.paid) || 0,
            payment_method: s.paymentMethod || 'نقدي',
            status: s.status || 'مجدولة',
            clinical_notes: s.clinicalNotes || ''
        }),
        fromRemote: r => ({
            id: r.id,
            patientId: r.patient_id || '',
            patientCode: r.patient_code || '',
            patientName: r.patient_name,
            phone: r.phone,
            branch: r.branch,
            doctor: r.doctor || '',
            type: r.type,
            date: r.date,
            time: r.time || '',
            price: Number(r.price) || 0,
            paid: Number(r.paid) || 0,
            paymentMethod: r.payment_method || 'نقدي',
            status: r.status || 'مجدولة',
            clinicalNotes: r.clinical_notes || ''
        })
    },
    packages: {
        table: 'kayan_packages',
        key: () => KAYAN_STORAGE_KEYS.PACKAGES,
        toRemote: p => ({
            id: p.id,
            code: p.code || null,
            patient_name: p.patientName,
            phone: p.phone,
            branch: p.branch,
            doctor: p.doctor || '',
            package_name: p.packageName,
            total_sessions: Number(p.totalSessions) || 1,
            used_sessions: Number(p.usedSessions) || 0,
            total_price: Number(p.totalPrice) || 0,
            paid: Number(p.paid) || 0,
            payment_method: p.paymentMethod || 'نقدي',
            date: p.date || getTodayISO()
        }),
        fromRemote: r => ({
            id: r.id,
            code: r.code || '',
            patientName: r.patient_name,
            phone: r.phone,
            branch: r.branch,
            doctor: r.doctor || '',
            packageName: r.package_name,
            totalSessions: Number(r.total_sessions) || 1,
            usedSessions: Number(r.used_sessions) || 0,
            totalPrice: Number(r.total_price) || 0,
            paid: Number(r.paid) || 0,
            paymentMethod: r.payment_method || 'نقدي',
            date: r.date || ''
        })
    },
    fixedAppointments: {
        table: 'kayan_fixed_appointments',
        key: () => KAYAN_STORAGE_KEYS.FIXED_APPTS,
        toRemote: f => ({
            id: f.id,
            patient_name: f.patientName,
            phone: f.phone,
            branch: f.branch,
            doctor: f.doctor || '',
            type: f.type || 'جلسة علاج طبيعي',
            days: f.days,
            time: f.time || ''
        }),
        fromRemote: r => ({
            id: r.id,
            patientName: r.patient_name,
            phone: r.phone,
            branch: r.branch,
            doctor: r.doctor || '',
            type: r.type || 'جلسة علاج طبيعي',
            days: r.days,
            time: r.time || ''
        })
    },
    expenses: {
        table: 'kayan_expenses',
        key: () => KAYAN_STORAGE_KEYS.EXPENSES,
        toRemote: e => ({
            id: e.id,
            branch: e.branch,
            title: e.title,
            amount: Number(e.amount) || 0,
            date: e.date || getTodayISO()
        }),
        fromRemote: r => ({
            id: r.id,
            branch: r.branch,
            title: r.title,
            amount: Number(r.amount) || 0,
            date: r.date || ''
        })
    },
    crm: {
        table: 'kayan_crm_bookings',
        key: () => KAYAN_STORAGE_KEYS.CRM,
        toRemote: c => ({
            id: c.id,
            name: c.name,
            phone: c.phone,
            address: c.address || '',
            branch: c.branch,
            doctor: c.doctor || '',
            day_name: c.dayName || '',
            date: c.date || getTodayISO(),
            time: c.time || '',
            attended: c.attended || 'لم يحضر بعد'
        }),
        fromRemote: r => ({
            id: r.id,
            name: r.name,
            phone: r.phone,
            address: r.address || '',
            branch: r.branch,
            doctor: r.doctor || '',
            dayName: r.day_name || '',
            date: r.date || '',
            time: r.time || '',
            attended: r.attended || 'لم يحضر بعد'
        })
    }
};

function setSyncBadge(online, text) {
    const actions = document.getElementById('topbarActions');
    if (!actions) return;
    let badge = document.getElementById('cloudSyncBadge');
    if (!badge) {
        badge = document.createElement('span');
        badge.id = 'cloudSyncBadge';
        badge.className = 'badge';
        badge.style.fontSize = '11px';
        actions.appendChild(badge);
    }
    badge.style.background = online ? '#def7ec' : '#fef3c7';
    badge.style.color = online ? '#14532d' : '#92400e';
    badge.style.border = online ? '1px solid #84e1bc' : '1px solid #fcd34d';
    badge.textContent = text || (online ? '🟢 متصل بـ Supabase' : '🟡 وضع محلي');
}

async function pushEntityDiffToSupabase(entityName, oldList, newList) {
    if (!supabaseClient) return;
    const cfg = KAYAN_SYNC_TABLES[entityName];
    if (!cfg) return;

    try {
        const newIds = new Set((newList || []).map(x => x.id));
        const deletedIds = (oldList || []).map(x => x.id).filter(id => id && !newIds.has(id));

        if (deletedIds.length > 0) {
            await supabaseClient.from(cfg.table).delete().in('id', deletedIds);
        }
        if (newList && newList.length > 0) {
            const payload = newList.map(cfg.toRemote);
            const { error } = await supabaseClient.from(cfg.table).upsert(payload, { onConflict: 'id' });
            if (error) throw error;
        }
        setSyncBadge(true, '🟢 متزامن لحظياً');
    } catch (err) {
        console.warn(`Supabase push failed (${cfg.table}):`, err.message || err);
        setSyncBadge(false, '🟡 غير متصل بالجداول');
    }
}

async function pullAllFromSupabase() {
    if (!supabaseClient) {
        setSyncBadge(false, '🟡 وضع محلي');
        return false;
    }

    let okCount = 0;
    for (const [name, cfg] of Object.entries(KAYAN_SYNC_TABLES)) {
        try {
            const { data, error } = await supabaseClient.from(cfg.table).select('*');
            if (error) {
                console.warn(`Supabase read skipped (${cfg.table}):`, error.message);
                continue;
            }
            if (Array.isArray(data)) {
                // لو جدول الأطباء فاضي على السحابة، نرفع الـ 11 طبيب تلقائياً مرة واحدة
                if (name === 'doctors' && data.length === 0) {
                    const localDocs = JSON.parse(localStorage.getItem(cfg.key()) || '[]');
                    if (localDocs.length > 0) {
                        await supabaseClient.from(cfg.table).upsert(localDocs.map(cfg.toRemote), { onConflict: 'id' });
                    }
                } else {
                    const mapped = data.map(cfg.fromRemote);
                    localStorage.setItem(cfg.key(), JSON.stringify(mapped));
                }
                okCount += 1;
            }
        } catch (err) {
            console.warn(`Supabase pull error (${cfg.table}):`, err);
        }
    }

    const connected = okCount > 0;
    setSyncBadge(connected, connected ? '🟢 متصل بـ Supabase' : '🟡 شغّل ملف SQL');
    if (connected) {
        triggerPageRefreshAfterSync();
    }
    return connected;
}

function triggerPageRefreshAfterSync() {
    if (typeof refreshAllSec === 'function') refreshAllSec();
    if (typeof renderCrmTable === 'function') renderCrmTable();
    if (typeof renderDashboard === 'function') renderDashboard();
    if (typeof renderSettingsDoctors === 'function') renderSettingsDoctors();
    if (typeof renderPatientsTable === 'function') renderPatientsTable();
    if (typeof renderSessionsTable === 'function') renderSessionsTable();
    if (typeof renderDoctorQueue === 'function') renderDoctorQueue();
}

// ربط دوال KayanStore.save* لتدفع التغييرات تلقائياً إلى Supabase
(function hookKayanStoreToSupabase() {
    if (typeof KayanStore === 'undefined') return;

    const pairs = [
        ['saveDoctors', 'doctors', () => KAYAN_STORAGE_KEYS.DOCTORS],
        ['savePatients', 'patients', () => KAYAN_STORAGE_KEYS.PATIENTS],
        ['saveSessions', 'sessions', () => KAYAN_STORAGE_KEYS.SESSIONS],
        ['savePackages', 'packages', () => KAYAN_STORAGE_KEYS.PACKAGES],
        ['saveFixedAppointments', 'fixedAppointments', () => KAYAN_STORAGE_KEYS.FIXED_APPTS],
        ['saveExpenses', 'expenses', () => KAYAN_STORAGE_KEYS.EXPENSES],
        ['saveCRM', 'crm', () => KAYAN_STORAGE_KEYS.CRM]
    ];

    pairs.forEach(([method, entity, keyFn]) => {
        const orig = KayanStore[method].bind(KayanStore);
        KayanStore[method] = (newList) => {
            const oldList = JSON.parse(localStorage.getItem(keyFn()) || '[]');
            orig(newList);
            pushEntityDiffToSupabase(entity, oldList, newList);
        };
    });

    KayanStore.syncFromCloud = pullAllFromSupabase;
})();

document.addEventListener('DOMContentLoaded', () => {
    // مزامنة أولية عند فتح أي صفحة (بعد تسجيل الدخول)
    if (document.getElementById('topbarActions')) {
        pullAllFromSupabase();
        // مزامنة تلقائية كل 20 ثانية عشان الفروع وخدمة العملاء يشوفوا التحديثات لحظياً
        setInterval(pullAllFromSupabase, 20000);
    }
});
