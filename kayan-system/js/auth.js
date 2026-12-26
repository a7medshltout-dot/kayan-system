// إدارة تسجيل الدخول والجلسات وعزل الصلاحيات الكامل
// 1. السكرتارية (branch): صفحتها المستقلة فقط (secretary.html) + تأكيد حضور حجوزات فرعها فقط
// 2. خدمة العملاء (crm): صفحتها المستقلة فقط (crm.html) موحّدة لكل الفروع الأربعة
// 3. المدير العام (admin): لوحة KPI + إدارة الأطباء + مراقبة السكرتارية وخدمة العملاء

function getCurrentUser() {
    try {
        const raw = localStorage.getItem(KAYAN_STORAGE_KEYS.USER);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

function setCurrentUser(user) {
    localStorage.setItem(KAYAN_STORAGE_KEYS.USER, JSON.stringify(user));
}

function isReadOnlyAdmin(user) {
    return (user || getCurrentUser())?.role === 'admin';
}

function getPageRedirectForRole(role) {
    if (role === 'branch') return 'secretary.html';
    if (role === 'crm') return 'crm.html';
    return 'dashboard.html';
}

function requireAuth() {
    const user = getCurrentUser();
    if (!user) {
        window.location.href = 'index.html';
        return null;
    }
    return user;
}

// حارس صلاحيات صارم يمنع أي قسم من فتح صفحة قسم تاني
function requireRole(allowedRoles) {
    const user = requireAuth();
    if (!user) return null;
    if (!allowedRoles.includes(user.role)) {
        window.location.href = getPageRedirectForRole(user.role);
        return null;
    }
    return user;
}

async function logoutUser() {
    try {
        if (supabaseClient) {
            await supabaseClient.auth.signOut();
        }
    } catch (e) {
        console.warn('Supabase signOut skipped:', e);
    }
    localStorage.removeItem(KAYAN_STORAGE_KEYS.USER);
    window.location.href = 'index.html';
}

// بناء القائمة الجانبية ديناميكياً حسب الصلاحية (كل قسم يشوف صفحته فقط)
function renderRoleSidebar(user) {
    const nav = document.querySelector('.sidebar-nav');
    if (!nav || !user) return;

    const currentPage = (window.location.pathname.split('/').pop() || '').toLowerCase();
    let links = [];

    if (user.role === 'branch') {
        links = [
            { href: 'secretary.html', icon: '🗂️', label: `إدارة فرع ${user.branch}` }
        ];
    } else if (user.role === 'crm') {
        links = [
            { href: 'crm.html', icon: '📞', label: 'خدمة العملاء (كل الفروع)' }
        ];
    } else {
        links = [
            { href: 'dashboard.html', icon: '📊', label: 'KPI وتقارير الفروع' },
            { href: 'settings.html', icon: '⚙️', label: 'إضافة وإدارة الأطباء' },
            { href: 'secretary.html', icon: '🗂️', label: 'مراقبة السكرتارية' },
            { href: 'crm.html', icon: '📞', label: 'مراقبة خدمة العملاء' }
        ];
    }

    nav.innerHTML = links.map(l => `
        <a href="${l.href}" class="nav-link ${currentPage === l.href ? 'active' : ''}">
            <span class="nav-icon">${l.icon}</span>
            <span>${l.label}</span>
        </a>
    `).join('');
}

function hydrateUserShell(user) {
    if (!user) return;

    renderRoleSidebar(user);

    const nameEl = document.getElementById('sidebarUserName');
    const roleEl = document.getElementById('sidebarUserRole');
    if (nameEl) nameEl.textContent = user.name || user.email;
    if (roleEl) roleEl.textContent = user.title || (user.branch ? `فرع ${user.branch}` : user.role);

    const topbarActions = document.getElementById('topbarActions');
    if (topbarActions && isReadOnlyAdmin(user) && !document.getElementById('readonlyBadge')) {
        const badge = document.createElement('span');
        badge.id = 'readonlyBadge';
        badge.className = 'badge badge-readonly';
        badge.textContent = '👁 مراقبة وتحليل KPI';
        topbarActions.prepend(badge);
    }

    if (topbarActions && user.role === 'branch' && !document.getElementById('branchBadge')) {
        const badge = document.createElement('span');
        badge.id = 'branchBadge';
        badge.className = 'badge badge-branch';
        badge.textContent = `📍 فرع ${user.branch}`;
        topbarActions.prepend(badge);
    }

    if (topbarActions && user.role === 'crm' && !document.getElementById('crmAllBadge')) {
        const badge = document.createElement('span');
        badge.id = 'crmAllBadge';
        badge.className = 'badge badge-nutrition';
        badge.textContent = '🌐 كل الفروع الأربعة';
        topbarActions.prepend(badge);
    }

    if (isReadOnlyAdmin(user)) {
        document.querySelectorAll('[data-write-only="true"]').forEach(el => {
            el.style.display = 'none';
        });
    }

    const menuBtn = document.getElementById('mobileMenuBtn');
    const sidebar = document.getElementById('sidebar');
    if (menuBtn && sidebar) {
        menuBtn.addEventListener('click', () => sidebar.classList.toggle('open'));
    }

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logoutUser);
    }
}

function initLoginPage() {
    const form = document.getElementById('loginForm');
    if (!form) return;

    const existing = getCurrentUser();
    if (existing && existing.authMode === 'supabase') {
        window.location.href = getPageRedirectForRole(existing.role);
        return;
    }

    const emailInput = document.getElementById('email');
    const passInput = document.getElementById('password');
    const alertBox = document.getElementById('alertBox');
    const loginBtn = document.getElementById('loginBtn');

    function showAlert(msg, type = 'error') {
        if (!alertBox) return;
        alertBox.className = `alert ${type}`;
        alertBox.textContent = msg;
    }

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = emailInput.value.trim().toLowerCase();
        const password = passInput.value;

        if (!email || !password) {
            showAlert('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
            return;
        }

        if (!supabaseClient) {
            showAlert('تعذر الاتصال بخادم التحقق (Supabase). تأكد من اتصال الإنترنت ثم أعد المحاولة.');
            return;
        }

        loginBtn.disabled = true;
        loginBtn.textContent = 'جارٍ التحقق...';

        try {
            const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
            if (error || !data?.user) {
                showAlert('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
                return;
            }

            const meta = KAYAN_DEMO_ACCOUNTS[email] || {
                name: data.user.user_metadata?.name || email.split('@')[0],
                role: data.user.user_metadata?.role || 'branch',
                branch: data.user.user_metadata?.branch || 'المهندسين',
                title: data.user.user_metadata?.title || 'سكرتارية فرع'
            };

            setCurrentUser({ id: data.user.id, email: data.user.email, ...meta, authMode: 'supabase' });
            KayanStore.init();
            showAlert('تم تسجيل الدخول بنجاح، جارٍ التحويل...', 'success');
            setTimeout(() => window.location.href = getPageRedirectForRole(meta.role), 300);
        } catch (err) {
            console.error(err);
            showAlert('حدث خطأ أثناء تسجيل الدخول. تأكد من الاتصال بالإنترنت.');
        } finally {
            loginBtn.disabled = false;
            loginBtn.textContent = 'دخول للسيستم';
        }
    });
}

document.addEventListener('DOMContentLoaded', initLoginPage);
