(function () {
  const loginView = document.getElementById('dev-login-view');
  const dashView = document.getElementById('dev-dashboard-view');
  const loginForm = document.getElementById('dev-login-form');
  const loginError = document.getElementById('dev-login-error');
  const logoutBtn = document.getElementById('dev-logout-btn');
  const roleBadge = document.getElementById('dev-role-badge');
  const toastEl = document.getElementById('dev-toast');

  let toastTimer = null;
  function showToast(msg, isError) {
    clearTimeout(toastTimer);
    toastEl.textContent = msg;
    toastEl.className = 'admin-toast ' + (isError ? 'is-err' : 'is-ok');
    toastEl.hidden = false;
    toastTimer = setTimeout(function () {
      toastEl.hidden = true;
    }, 3500);
  }

  async function api(url, options) {
    const res = await fetch(
      url,
      Object.assign(
        {
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          credentials: 'same-origin',
        },
        options || {}
      )
    );
    const data = await res.json().catch(function () {
      return {};
    });
    if (!res.ok) {
      if (res.status === 401) showLogin();
      throw new Error(data.error || 'حدث خطأ أثناء الاتصال بالخادم');
    }
    return data;
  }

  function showLogin() {
    loginView.hidden = false;
    dashView.hidden = true;
    logoutBtn.hidden = true;
    roleBadge.hidden = true;
  }

  function showDashboard() {
    loginView.hidden = true;
    dashView.hidden = false;
    logoutBtn.hidden = false;
    roleBadge.hidden = false;
  }

  async function loadSettings() {
    const data = await api('/api/developer/settings');
    const dev = data.developer || {};
    document.getElementById('dev-name').value = dev.name || '';
    document.getElementById('dev-arabicName').value = dev.arabicName || '';
    document.getElementById('dev-facebookHref').value = dev.facebookHref || '';
  }

  loginForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    loginError.hidden = true;
    const password = document.getElementById('dev-password').value;
    try {
      await api('/api/developer/login', {
        method: 'POST',
        body: JSON.stringify({ password: password }),
      });
      document.getElementById('dev-password').value = '';
      showDashboard();
      await loadSettings();
    } catch (err) {
      loginError.textContent = err.message;
      loginError.hidden = false;
    }
  });

  logoutBtn.addEventListener('click', async function () {
    await api('/api/developer/logout', { method: 'POST' }).catch(function () {});
    showLogin();
  });

  document.getElementById('dev-settings-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    try {
      await api('/api/developer/settings', {
        method: 'PUT',
        body: JSON.stringify({
          name: document.getElementById('dev-name').value.trim(),
          arabicName: document.getElementById('dev-arabicName').value.trim(),
          facebookHref: document.getElementById('dev-facebookHref').value.trim(),
        }),
      });
      showToast('تم حفظ بيانات شركة التطوير وتحديث الموقع بالكامل.');
      await loadSettings();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.getElementById('dev-change-pass-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    const cur = document.getElementById('dev-current-pass');
    const next = document.getElementById('dev-new-pass');
    try {
      await api('/api/developer/password', {
        method: 'PUT',
        body: JSON.stringify({
          currentPassword: cur.value,
          newPassword: next.value.trim(),
        }),
      });
      cur.value = '';
      next.value = '';
      showToast('تم تغيير كلمة مرور حساب المطور بنجاح.');
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.getElementById('dev-rebuild-btn').addEventListener('click', async function () {
    try {
      await api('/api/developer/rebuild', { method: 'POST' });
      showToast('تمت إعادة بناء جميع صفحات الـ SEO بنجاح.');
    } catch (err) {
      showToast(err.message, true);
    }
  });

  api('/api/developer/me')
    .then(function () {
      showDashboard();
      return loadSettings();
    })
    .catch(function () {
      showLogin();
    });
})();
