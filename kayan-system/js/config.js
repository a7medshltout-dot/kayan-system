// إعدادات الربط مع Supabase لنظام عيادات كيان التخصصية
// ملاحظة: تم تصحيح الرابط بإزالة /rest/v1/ لأن مكتبة Supabase تضيفه تلقائياً
const SUPABASE_URL = 'https://qxqdwqxrfbgwjhyuoosm.supabase.co';
const SUPABASE_KEY = 'sb_publishable_pQZH1iYuJTl5WsWxlc4_uA_NZjcW-0B';

let supabaseClient = null;
try {
    if (window.supabase && typeof window.supabase.createClient === 'function') {
        supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
    }
} catch (err) {
    console.warn('تعذر تهيئة عميل Supabase، سيتم العمل بالوضع المحلي مؤقتاً:', err);
}

// الثوابت الأساسية للنظام
const KAYAN_BRANCHES = ['المهندسين', 'طنطا', 'كفر الزيات', 'بسيون'];

const KAYAN_HOTLINE = '01222278010 | 01222258010';

const KAYAN_CRM_PHONES = '01222278010 - 01222258010';

const KAYAN_BRANCH_PHONES = {
    'المهندسين': '01036552666',
    'طنطا': '',
    'كفر الزيات': '',
    'بسيون': ''
};

const KAYAN_BRANCH_ADDRESSES = {
    'المهندسين': 'الجيزة - المهندسين: 33 شارع عبد المنعم رياض المتفرع من شارع البطل أحمد عبد العزيز',
    'طنطا': 'طنطا: شارع النحاس - أعلى البنك العربي (قبل إشارة الفاتح) - الدور الأول',
    'كفر الزيات': 'كفر الزيات: ميدان أوسكار - عمارة أوسكار - الدور الرابع',
    'بسيون': 'بسيون: منطقة الساحة الشعبية - الموقف الرئيسي خلف خط الإسكندرية - برج البلاط'
};

const KAYAN_PAYMENT_METHODS = ['نقدي', 'فودافون كاش', 'إنستاباي', 'فيزا'];

const KAYAN_SESSION_TYPES = [
    'كشف جديد',
    'إعادة كشف',
    'جلسة علاج طبيعي',
    'جلسة تغذية علاجية',
    'كشف تغذية علاجية',
    'متابعة باقة'
];

const KAYAN_DOCTOR_SPECIALTIES = [
    'كشف علاج طبيعي',
    'كشف مخ وأعصاب وعمود فقري',
    'كشف عظام',
    'تغذية علاجية (كشف وجلسات)',
    'أخصائي علاج طبيعي (جلسات)',
    'كشف وجلسات علاج طبيعي'
];

const KAYAN_DOCTOR_FIELDS = ['كشف', 'جلسات', 'كشف وجلسات'];

const KAYAN_DAYS_AR = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];

const KAYAN_STORAGE_KEYS = {
    USER: 'kayan_current_user_prod',
    PATIENTS: 'kayan_patients_prod',
    SESSIONS: 'kayan_sessions_prod',
    PACKAGES: 'kayan_packages_prod',
    FIXED_APPTS: 'kayan_fixed_appointments_prod',
    DOCTORS: 'kayan_doctors_prod',
    EXPENSES: 'kayan_expenses_prod',
    CRM: 'kayan_crm_requests_prod'
};

// حسابات النظام الأساسية (الأقسام الثلاثة: المدير العام، سكرتارية الفروع الأربعة، خدمة العملاء)
const KAYAN_DEMO_ACCOUNTS = {
    'admin@kayan.local': { name: 'المدير العام', role: 'admin', branch: 'الكل', title: 'إدارة عليا · KPI وإعدادات الأطباء' },
    'mohandseen@kayan.local': { name: 'سكرتارية المهندسين', role: 'branch', branch: 'المهندسين', title: 'سكرتارية فرع المهندسين' },
    'tanta@kayan.local': { name: 'سكرتارية طنطا', role: 'branch', branch: 'طنطا', title: 'سكرتارية فرع طنطا' },
    'kafr@kayan.local': { name: 'سكرتارية كفر الزيات', role: 'branch', branch: 'كفر الزيات', title: 'سكرتارية فرع كفر الزيات' },
    'basyoun@kayan.local': { name: 'سكرتارية بسيون', role: 'branch', branch: 'بسيون', title: 'سكرتارية فرع بسيون' },
    'crm@kayan.local': { name: 'خدمة العملاء', role: 'crm', branch: 'الكل', title: 'قسم خدمة العملاء والحجوزات' }
};

// دوال مساعدة عامة
function getTodayISO() {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function getArabicDayName(isoDate) {
    if (!isoDate) return '';
    const d = new Date(isoDate + 'T00:00:00');
    const map = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    return map[d.getDay()] || '';
}

function formatCurrency(num) {
    const value = Number(num) || 0;
    return value.toLocaleString('ar-EG') + ' ج.م';
}

function formatDateAr(isoDate) {
    if (!isoDate) return '-';
    const parts = isoDate.split('-');
    if (parts.length !== 3) return isoDate;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function escapeHtml(text) {
    return String(text ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function generateNextPatientCode(patients) {
    let maxNum = 0;
    (patients || []).forEach(p => {
        const match = String(p.code || '').match(/KY-(\d+)/i);
        if (match) {
            const n = parseInt(match[1], 10);
            if (n > maxNum) maxNum = n;
        }
    });
    return `KY-${String(maxNum + 1).padStart(4, '0')}`;
}

function generateNextPackageCode(packages) {
    let maxNum = 0;
    (packages || []).forEach(p => {
        const match = String(p.code || '').match(/PKG-(\d+)/i);
        if (match) {
            const n = parseInt(match[1], 10);
            if (n > maxNum) maxNum = n;
        }
    });
    return `PKG-${String(maxNum + 1).padStart(4, '0')}`;
}

function getPackagePaymentStatus(totalPrice, paid) {
    const t = Number(totalPrice) || 0;
    const p = Number(paid) || 0;
    if (p >= t && t > 0) return { label: 'مسدد بالكامل', cls: 'badge-success' };
    if (p > 0) return { label: 'سداد جزئي', cls: 'badge-warning' };
    return { label: 'غير مسدد', cls: 'badge-danger' };
}

function buildWhatsAppLink(phone, patientName, sessionType, dateStr, timeStr, branch) {
    let cleanPhone = String(phone || '').replace(/[^\d]/g, '');
    if (cleanPhone.startsWith('01') && cleanPhone.length === 11) {
        cleanPhone = '2' + cleanPhone;
    } else if (!cleanPhone.startsWith('20') && cleanPhone.length === 10) {
        cleanPhone = '20' + cleanPhone;
    }
    const branchPhone = (branch && KAYAN_BRANCH_PHONES[branch]) ? KAYAN_BRANCH_PHONES[branch] : '';
    const branchAddress = (branch && KAYAN_BRANCH_ADDRESSES[branch]) ? KAYAN_BRANCH_ADDRESSES[branch] : '';
    const msg =
        `أهلاً أ/ ${patientName || 'عميلنا العزيز'} 👋\n` +
        `بنفكرك بموعد ${sessionType || 'جلستك'} في عيادات كيان التخصصية` +
        (branch ? ` - فرع ${branch}` : '') + `\n` +
        (dateStr ? `📅 اليوم/التاريخ: ${dateStr}\n` : '') +
        (timeStr ? `⏰ الوقت: ${timeStr}\n` : '') +
        (branchAddress ? `📍 العنوان: ${branchAddress}\n` : '') +
        (branchPhone ? `☎️ سكرتارية فرع ${branch}: ${branchPhone}\n` : '') +
        `📞 خدمة العملاء: ${KAYAN_CRM_PHONES}\n` +
        `في انتظار حضرتك، ونتمنى لك دوام الصحة والعافية.`;
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
}

function doesDoctorWorkInBranch(doc, branch) {
    if (!branch || branch === 'الكل' || branch === 'كل الفروع') return true;
    const branches = Array.isArray(doc.branches) ? doc.branches : (doc.branch ? [doc.branch] : []);
    return branches.includes(branch) || branches.includes('كل الفروع');
}

function getDoctorDisplayRole(doc, branch) {
    if (branch && doc.branchRoles && doc.branchRoles[branch]) {
        return doc.branchRoles[branch];
    }
    return doc.role || '';
}

function showToast(message, type = 'success') {
    let container = document.getElementById('toastContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toastContainer';
        container.className = 'toast-container';
        document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3500);
}

function seedInitialDataIfEmpty() {
    const today = getTodayISO();

    if (!localStorage.getItem(KAYAN_STORAGE_KEYS.DOCTORS)) {
        const demoDoctors = [
            { id: 'd-1', name: 'د/ حسام حسن', field: 'كشف', role: 'كشف علاج طبيعي', branches: ['كفر الزيات'], branchRoles: {}, phone: '', active: true },
            { id: 'd-2', name: 'د/ عمرو عزام', field: 'كشف', role: 'كشف مخ وأعصاب وعمود فقري', branches: ['المهندسين', 'طنطا', 'كفر الزيات', 'بسيون'], branchRoles: {}, phone: '', active: true },
            { id: 'd-3', name: 'د/ محمد صدقة', field: 'كشف', role: 'كشف عظام', branches: ['المهندسين', 'طنطا', 'كفر الزيات', 'بسيون'], branchRoles: {}, phone: '', active: true },
            { id: 'd-4', name: 'د/ سهيلة عبد العزيز', field: 'كشف وجلسات', role: 'تغذية علاجية (كشف وجلسات)', branches: ['المهندسين', 'طنطا', 'كفر الزيات', 'بسيون'], branchRoles: {}, phone: '', active: true },
            { id: 'd-5', name: 'د/ دنيا أبو السعود', field: 'كشف وجلسات', role: 'تغذية علاجية (كشف وجلسات)', branches: ['كفر الزيات'], branchRoles: {}, phone: '', active: true },
            { id: 'd-6', name: 'د/ آية طه', field: 'جلسات', role: 'أخصائي علاج طبيعي (جلسات)', branches: ['كفر الزيات'], branchRoles: {}, phone: '', active: true },
            { id: 'd-7', name: 'د/ أسماء', field: 'جلسات', role: 'أخصائي علاج طبيعي (جلسات)', branches: ['المهندسين', 'طنطا', 'كفر الزيات', 'بسيون'], branchRoles: {}, phone: '', active: true },
            { id: 'd-8', name: 'د/ كريم', field: 'جلسات', role: 'أخصائي علاج طبيعي (جلسات)', branches: ['كفر الزيات'], branchRoles: {}, phone: '', active: true },
            { id: 'd-9', name: 'د/ إسراء', field: 'جلسات', role: 'أخصائي علاج طبيعي (جلسات)', branches: ['المهندسين', 'طنطا', 'كفر الزيات', 'بسيون'], branchRoles: {}, phone: '', active: true },
            { id: 'd-10', name: 'د/ نورهان', field: 'جلسات', role: 'أخصائي علاج طبيعي (جلسات)', branches: ['المهندسين', 'طنطا', 'كفر الزيات', 'بسيون'], branchRoles: {}, phone: '', active: true },
            { id: 'd-11', name: 'د/ أحمد ذكي', field: 'كشف وجلسات', role: 'أخصائي علاج طبيعي (جلسات)', branches: ['المهندسين', 'طنطا', 'كفر الزيات', 'بسيون'], branchRoles: { 'بسيون': 'كشف وجلسات علاج طبيعي' }, phone: '', active: true }
        ];
        localStorage.setItem(KAYAN_STORAGE_KEYS.DOCTORS, JSON.stringify(demoDoctors));
    }

    // وضع التشغيل الفعلي: بدون أي بيانات تجريبية (فقط الـ 11 طبيب الأساسيين)
    if (!localStorage.getItem(KAYAN_STORAGE_KEYS.PATIENTS)) {
        localStorage.setItem(KAYAN_STORAGE_KEYS.PATIENTS, JSON.stringify([]));
    }
    if (!localStorage.getItem(KAYAN_STORAGE_KEYS.SESSIONS)) {
        localStorage.setItem(KAYAN_STORAGE_KEYS.SESSIONS, JSON.stringify([]));
    }
    if (!localStorage.getItem(KAYAN_STORAGE_KEYS.PACKAGES)) {
        localStorage.setItem(KAYAN_STORAGE_KEYS.PACKAGES, JSON.stringify([]));
    }
    if (!localStorage.getItem(KAYAN_STORAGE_KEYS.FIXED_APPTS)) {
        localStorage.setItem(KAYAN_STORAGE_KEYS.FIXED_APPTS, JSON.stringify([]));
    }
    if (!localStorage.getItem(KAYAN_STORAGE_KEYS.EXPENSES)) {
        localStorage.setItem(KAYAN_STORAGE_KEYS.EXPENSES, JSON.stringify([]));
    }
    if (!localStorage.getItem(KAYAN_STORAGE_KEYS.CRM)) {
        localStorage.setItem(KAYAN_STORAGE_KEYS.CRM, JSON.stringify([]));
    }
}

const KayanStore = {
    init() { seedInitialDataIfEmpty(); },
    getPatients() { seedInitialDataIfEmpty(); return JSON.parse(localStorage.getItem(KAYAN_STORAGE_KEYS.PATIENTS) || '[]'); },
    savePatients(list) { localStorage.setItem(KAYAN_STORAGE_KEYS.PATIENTS, JSON.stringify(list)); },
    getSessions() { seedInitialDataIfEmpty(); return JSON.parse(localStorage.getItem(KAYAN_STORAGE_KEYS.SESSIONS) || '[]'); },
    saveSessions(list) { localStorage.setItem(KAYAN_STORAGE_KEYS.SESSIONS, JSON.stringify(list)); },
    getPackages() { seedInitialDataIfEmpty(); return JSON.parse(localStorage.getItem(KAYAN_STORAGE_KEYS.PACKAGES) || '[]'); },
    savePackages(list) { localStorage.setItem(KAYAN_STORAGE_KEYS.PACKAGES, JSON.stringify(list)); },
    getFixedAppointments() { seedInitialDataIfEmpty(); return JSON.parse(localStorage.getItem(KAYAN_STORAGE_KEYS.FIXED_APPTS) || '[]'); },
    saveFixedAppointments(list) { localStorage.setItem(KAYAN_STORAGE_KEYS.FIXED_APPTS, JSON.stringify(list)); },
    getDoctors() { seedInitialDataIfEmpty(); return JSON.parse(localStorage.getItem(KAYAN_STORAGE_KEYS.DOCTORS) || '[]'); },
    saveDoctors(list) { localStorage.setItem(KAYAN_STORAGE_KEYS.DOCTORS, JSON.stringify(list)); },
    getExpenses() { seedInitialDataIfEmpty(); return JSON.parse(localStorage.getItem(KAYAN_STORAGE_KEYS.EXPENSES) || '[]'); },
    saveExpenses(list) { localStorage.setItem(KAYAN_STORAGE_KEYS.EXPENSES, JSON.stringify(list)); },
    getCRM() { seedInitialDataIfEmpty(); return JSON.parse(localStorage.getItem(KAYAN_STORAGE_KEYS.CRM) || '[]'); },
    saveCRM(list) { localStorage.setItem(KAYAN_STORAGE_KEYS.CRM, JSON.stringify(list)); },
    exportBackup() {
        const data = {
            exportedAt: new Date().toISOString(),
            doctors: this.getDoctors(),
            patients: this.getPatients(),
            sessions: this.getSessions(),
            packages: this.getPackages(),
            fixedAppointments: this.getFixedAppointments(),
            expenses: this.getExpenses(),
            crm: this.getCRM()
        };
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `kayan-backup-${getTodayISO()}.json`;
        a.click();
        URL.revokeObjectURL(url);
    }
};
