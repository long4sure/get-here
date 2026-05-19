const SUPABASE_URL = 'https://npvmpiwmlbeiqrhwsdjp.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5wdm1waXdtbGJlaXFyaHdzZGpwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMTU4MjEsImV4cCI6MjA5NDY5MTgyMX0.5D3bfhshiegRj_FxAv9-oG3m-ysvEH106dgN3B5Qdms';

const analyticsClient = (SUPABASE_URL && SUPABASE_ANON_KEY && window.supabase && window.supabase.createClient)
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

function isAnalyticsConfigured() {
  return analyticsClient !== null;
}

function formatDateTime(value) {
  try {
    return new Date(value).toLocaleString('en-PH', {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: false
    });
  } catch (error) {
    return value || '—';
  }
}

async function trackPageVisit(page = window.location.pathname) {
  if (!analyticsClient) return;
  try {
    await analyticsClient.from('page_visits').insert({
      page,
      url: window.location.href,
      referrer: document.referrer || null,
      user_agent: navigator.userAgent || null,
      source: 'public_site'
    });
  } catch (error) {
    console.warn('Analytics visit tracking failed:', error.message || error);
  }
}

async function trackDownloadEvent(fileName, downloadUrl = '') {
  if (!analyticsClient) return;
  try {
    await analyticsClient.from('download_events').insert({
      file_name: fileName,
      page: window.location.pathname,
      url: downloadUrl || window.location.href,
      user_agent: navigator.userAgent || null
    });
  } catch (error) {
    console.warn('Analytics download tracking failed:', error.message || error);
  }
}

function attachDownloadTracking(selector = 'a[href*="LMS_Portable.zip"]') {
  document.querySelectorAll(selector).forEach(anchor => {
    if (anchor.dataset.analyticsAttached) return;
    anchor.dataset.analyticsAttached = '1';

    anchor.addEventListener('click', () => {
      const fileName = anchor.dataset.analyticsDownload || anchor.href.split('/').pop() || 'download';
      trackDownloadEvent(fileName, anchor.href);
    });
  });
}

async function getAnalyticsUser() {
  if (!analyticsClient) return null;
  const { data, error } = await analyticsClient.auth.getUser();
  if (error) {
    console.warn('Supabase auth getUser failed:', error.message || error);
    return null;
  }
  return (data && data.user) ? data.user : null;
}

async function signInAnalytics(email, password) {
  if (!analyticsClient) return { error: { message: 'Supabase analytics is not configured.' } };
  return analyticsClient.auth.signInWithPassword({ email, password });
}

async function signOutAnalytics() {
  if (!analyticsClient) return;
  await analyticsClient.auth.signOut();
  window.location.reload();
}

async function loadAnalyticsDashboard() {
  if (!analyticsClient) return;
  const visitRes = await analyticsClient
    .from('page_visits')
    .select('page,url,referrer,user_agent,created_at')
    .order('created_at', { ascending: false })
    .limit(500);

  const downloadRes = await analyticsClient
    .from('download_events')
    .select('file_name,page,url,user_agent,created_at')
    .order('created_at', { ascending: false })
    .limit(500);

  const visits = visitRes.data || [];
  const downloads = downloadRes.data || [];

  const visitorCountEl = document.getElementById('analytics-visit-count');
  const downloadCountEl = document.getElementById('analytics-download-count');
  const pagesTable = document.getElementById('analytics-pages-table');
  const filesTable = document.getElementById('analytics-files-table');
  const recentVisits = document.getElementById('analytics-recent-visits');
  const recentDownloads = document.getElementById('analytics-recent-downloads');

  if (visitorCountEl) visitorCountEl.textContent = visits.length;
  if (downloadCountEl) downloadCountEl.textContent = downloads.length;

  const pageCounts = visits.reduce((acc, item) => {
    acc[item.page] = (acc[item.page] || 0) + 1;
    return acc;
  }, {});

  const fileCounts = downloads.reduce((acc, item) => {
    acc[item.file_name] = (acc[item.file_name] || 0) + 1;
    return acc;
  }, {});

  const topPages = Object.entries(pageCounts).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const topFiles = Object.entries(fileCounts).sort((a, b) => b[1] - a[1]).slice(0, 10);

  if (pagesTable) {
    pagesTable.innerHTML = topPages.length
      ? topPages.map(([path, count]) => `<tr><td>${path}</td><td>${count}</td></tr>`).join('')
      : '<tr><td colspan="2">No page visits recorded yet.</td></tr>';
  }

  if (filesTable) {
    filesTable.innerHTML = topFiles.length
      ? topFiles.map(([file, count]) => `<tr><td>${file}</td><td>${count}</td></tr>`).join('')
      : '<tr><td colspan="2">No download events recorded yet.</td></tr>';
  }

  if (recentVisits) {
    recentVisits.innerHTML = visits.length
      ? visits.slice(0, 10).map(item => `
        <tr>
          <td>${formatDateTime(item.created_at)}</td>
          <td>${item.page}</td>
          <td>${item.referrer || 'direct'}</td>
        </tr>
      `).join('')
      : '<tr><td colspan="3">No recent page visits.</td></tr>';
  }

  if (recentDownloads) {
    recentDownloads.innerHTML = downloads.length
      ? downloads.slice(0, 10).map(item => `
        <tr>
          <td>${formatDateTime(item.created_at)}</td>
          <td>${item.file_name}</td>
          <td>${item.page || 'unknown'}</td>
        </tr>
      `).join('')
      : '<tr><td colspan="3">No recent downloads.</td></tr>';
  }
}

function showAnalyticsStatus(message, type = 'info') {
  const status = document.getElementById('analytics-status');
  if (!status) return;
  status.textContent = message;
  status.className = `alert alert-${type}`;
  status.style.display = 'block';
}

function hideAnalyticsStatus() {
  const status = document.getElementById('analytics-status');
  if (!status) return;
  status.style.display = 'none';
}

function showAnalyticsSection(id) {
  document.querySelectorAll('.analytics-panel').forEach(el => el.style.display = 'none');
  const section = document.getElementById(id);
  if (section) section.style.display = 'block';
}

async function initAnalyticsPage() {
  if (!analyticsClient) {
    showAnalyticsStatus('Supabase analytics is not configured. Add your Supabase project URL and anon key in js/analytics.js.', 'error');
    showAnalyticsSection('analytics-missing-config');
    return;
  }

  const result = await analyticsClient.auth.getUser();
  const data = result && result.data ? result.data : null;
  const error = result && result.error ? result.error : null;
  if (error) {
    console.warn('Auth check failed:', error.message || error);
  }

  var user = data && data.user ? data.user : null;
  if (user) {
    var analyticsUserEmailEl = document.getElementById('analytics-user-email');
    if (analyticsUserEmailEl) {
      analyticsUserEmailEl.textContent = user.email || 'Admin';
    }
    showAnalyticsSection('analytics-dashboard');
    await loadAnalyticsDashboard();
    analyticsClient.auth.onAuthStateChange(function() {
      window.location.reload();
    });
  } else {
    showAnalyticsSection('analytics-login');
  }
}

async function submitAnalyticsLogin(event) {
  if (event && typeof event.preventDefault === 'function') {
    event.preventDefault();
  }
  hideAnalyticsStatus();
  var emailInput = document.getElementById('analytics-email');
  var passwordInput = document.getElementById('analytics-password');
  var email = emailInput && emailInput.value ? emailInput.value.trim() : '';
  var password = passwordInput && passwordInput.value ? passwordInput.value.trim() : '';
  if (!email || !password) {
    showAnalyticsStatus('Please enter both email and password.', 'error');
    return;
  }

  const { error } = await signInAnalytics(email, password);
  if (error) {
    showAnalyticsStatus(error.message || 'Login failed. Check credentials and try again.', 'error');
    return;
  }

  window.location.reload();
}

async function loadAnalyticsAssets() {
  if (!analyticsClient) return;
  var loginForm = document.getElementById('analytics-login-form');
  if (loginForm && typeof loginForm.addEventListener === 'function') {
    loginForm.addEventListener('submit', submitAnalyticsLogin);
  }
  var signoutButton = document.getElementById('analytics-signout');
  if (signoutButton && typeof signoutButton.addEventListener === 'function') {
    signoutButton.addEventListener('click', signOutAnalytics);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  attachDownloadTracking();
  if (document.getElementById('analytics-login-form')) {
    initAnalyticsPage();
    loadAnalyticsAssets();
  } else {
    trackPageVisit();
  }
});
