/**
 * Core Application Logic & UI Helpers
 */

// Show UI alert message
const showAlert = (message, type = 'success') => {
    // Look for existing alert container or create one
    let alertContainer = document.getElementById('alert-container');
    
    if (!alertContainer) {
        alertContainer = document.createElement('div');
        alertContainer.id = 'alert-container';
        alertContainer.style.position = 'fixed';
        alertContainer.style.top = '20px';
        alertContainer.style.right = '20px';
        alertContainer.style.zIndex = '9999';
        document.body.appendChild(alertContainer);
    }

    const alertEl = document.createElement('div');
    alertEl.className = `alert alert-${type} animate-fade-in`;
    alertEl.innerHTML = message;
    alertEl.style.display = 'block';
    alertEl.style.minWidth = '300px';

    alertContainer.appendChild(alertEl);

    // Remove after 3 seconds
    setTimeout(() => {
        alertEl.style.opacity = '0';
        alertEl.style.transition = 'opacity 0.3s ease';
        setTimeout(() => alertEl.remove(), 300);
    }, 3000);
};

// Check authentication status and redirect if needed
const checkAuth = () => {
    const token = window.api.getToken();
    const user = window.api.getUser();
    
    // Pages that don't require auth
    const publicPages = ['index.html', 'signup.html', ''];
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';

    const isPublic = publicPages.includes(currentPage);

    if (!token && !isPublic) {
        window.location.href = 'index.html';
        return false;
    }

    if (token && isPublic) {
        window.location.href = 'dashboard.html';
        return false;
    }

    // Role-based protection check
    if (user && user.role !== 'Admin') {
        const adminPages = ['sales.html', 'logs.html'];
        if (adminPages.includes(currentPage)) {
            window.location.href = 'dashboard.html';
            return false;
        }
    }

    return true;
};

// Setup Navigation UI based on Role
const renderNavigation = () => {
    const user = window.api.getUser();
    const navContainer = document.getElementById('main-nav');
    
    if (!navContainer || !user) return;

    const currentPage = window.location.pathname.split('/').pop();

    let linksHTML = `
        <a href="dashboard.html" class="${currentPage === 'dashboard.html' ? 'active' : ''}">Dashboard</a>
        <a href="stock.html" class="${currentPage === 'stock.html' ? 'active' : ''}">Stock</a>
        <a href="predictions.html" class="${currentPage === 'predictions.html' ? 'active' : ''}">Predictions</a>
    `;

    // Add admin-only links
    if (user.role === 'Admin') {
        linksHTML += `
            <a href="sales.html" class="${currentPage === 'sales.html' ? 'active' : ''}">Record Sales</a>
            <a href="logs.html" class="${currentPage === 'logs.html' ? 'active' : ''}">Activity Logs</a>
        `;
    }

    navContainer.innerHTML = `
        <div class="brand" style="padding: 1rem 0; text-align: left;">
            <img src="images/full_logo.png" alt="Vignan's Institute of Information Technology" style="width: auto; height: 55px; max-width: 100%; object-fit: contain;">
        </div>
        <div class="nav-links">
            ${linksHTML}
        </div>
        </div>
        <div class="voice-assistant-panel" style="margin-top: 1rem; padding: 1rem; background: rgba(255,255,255,0.05); border-radius: 12px; border: 1px solid rgba(255,255,255,0.1);">
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.5rem;">
                <span style="font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.05em; color: #94a3b8;">Voice Assistant</span>
                <span id="voice-status" style="font-size: 0.7rem; color: #64748b;">Ready</span>
            </div>
            <button id="voice-mic-btn" onclick="window.voice.start()" class="btn" style="width: 100%; height: 40px; border-radius: 20px; background: var(--primary); color: white; display: flex; align-items: center; justify-content: center; gap: 0.5rem; transition: all 0.3s ease;">
                <span style="font-size: 1.2rem;">🎤</span>
                <span>Start Listening</span>
            </button>
            <div style="display: flex; justify-content: center; gap: 1rem; margin-top: 0.5rem;">
                <p style="font-size: 0.65rem; color: #64748b; text-align: center;">Try "prepare 40 dosa"</p>
                <a href="#" onclick="window.app.showVoiceHelp(event)" style="font-size: 0.65rem; color: var(--primary); text-decoration: underline;">How use it?</a>
            </div>
            <!-- Command Insight Log -->
            <div id="voice-insight-log" style="margin-top: 0.75rem; background: rgba(0,0,0,0.2); border-radius: 4px; padding: 5px; min-height: 60px; max-height: 60px; overflow: hidden; border: 1px solid rgba(255,255,255,0.05);">
                <div style="font-size: 0.55rem; color: #94a3b8; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 2px;">AI Insight Console</div>
            </div>
        </div>

        <style>
            @keyframes bounce {
                0%, 20%, 50%, 80%, 100% {transform: translateY(0);}
                40% {transform: translateY(-10px);}
                60% {transform: translateY(-5px);}
            }
            .bounce { animation: bounce 0.6s ease; }
        </style>
        <div style="margin-top: auto; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 1.5rem; display: flex; flex-direction: column; gap: 1rem;">
            <div style="font-size: 0.85rem; color: var(--sidebar-text); display: flex; align-items: center; gap: 0.5rem;">
                <div style="width: 32px; height: 32px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 600; color: #ffffff;">
                    ${user.name.charAt(0).toUpperCase()}
                </div>
                <div>
                    <div style="font-weight: 600; color: #ffffff;">${user.name}</div>
                    <div style="font-size: 0.75rem; color: #cbd5e1;">${user.role}</div>
                </div>
            </div>
            <button onclick="window.api.Auth.logout()" class="btn" style="background: rgba(239, 68, 68, 0.1); color: #fca5a5; width: 100%; border: 1px solid rgba(239, 68, 68, 0.2); font-weight: 500; text-align: left; justify-content: flex-start; padding: 0.5rem 1rem; transition: background 0.2s ease;">Logout</button>
        </div>
    `;
};

// Format Date string
const formatDate = (dateString) => {
    const options = { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
    return new Date(dateString).toLocaleDateString(undefined, options);
};

// Initialize app when DOM loads
document.addEventListener('DOMContentLoaded', () => {
    if (checkAuth()) {
        renderNavigation();
    }
});

// Expose helpers globally
window.app = {
    showAlert,
    formatDate,
    toggleSidebar: () => {
        const sidebar = document.getElementById('main-nav');
        const overlay = document.querySelector('.sidebar-overlay');
        if (sidebar) sidebar.classList.toggle('open');
        if (overlay) overlay.classList.toggle('open');
    },
    showVoiceHelp: (e) => {
        if (e) e.preventDefault();
        const helpText = `
            <strong>How to use Voice Assistant:</strong><br><br>
            1. Click 🎤 <strong>Start Listening</strong>.<br>
            2. When it says "Listening...", speak clearly:<br>
            • "prepare 20 dosa" (Updates stock & sales)<br>
            • "can I prepare 100 dosa" (Checks ingredients)<br>
            • "how much tomorrow" (Shows predictions)<br>
            • "what should I cook now" (Get suggestions)<br><br>
            <em>Note: Ensure microphone permission is granted.</em>
        `;
        showAlert(helpText, 'primary');
    }
};
