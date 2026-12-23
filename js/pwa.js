// تسجيل تطبيق PWA وإظهار زر «تثبيت التطبيق» على الموبايل والكمبيوتر

let deferredInstallPrompt = null;

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('../sw.js').catch(err => {
            console.warn('Service Worker registration skipped:', err);
        });
    });
}

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;

    const target = document.getElementById('topbarActions') || document.querySelector('.login-card');
    if (!target || document.getElementById('pwaInstallBtn')) return;

    const btn = document.createElement('button');
    btn.id = 'pwaInstallBtn';
    btn.type = 'button';
    btn.className = 'btn-gold btn-sm';
    btn.style.marginTop = target.classList.contains('login-card') ? '12px' : '0';
    btn.textContent = '📲 تثبيت التطبيق';
    btn.addEventListener('click', async () => {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice.outcome === 'accepted') {
            btn.remove();
            if (typeof showToast === 'function') showToast('تم تثبيت تطبيق كيان بنجاح');
        }
        deferredInstallPrompt = null;
    });
    target.appendChild(btn);
});
