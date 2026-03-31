const fs = require('fs');
const path = require('path');

const frontendDir = path.join(__dirname, 'frontend');
const files = fs.readdirSync(frontendDir).filter(f => f.endsWith('.html') && f !== 'index.html' && f !== 'signup.html');

const MOBILE_HEADER = `
        <div class="sidebar-overlay" onclick="window.app.toggleSidebar()"></div>

        <!-- Main Content Area -->
        <main class="main-content">
            <div class="mobile-header">
                <div style="font-weight: 700; font-size: 1.2rem; color: var(--text-main);">Manager 10.0</div>
                <button class="hamburger-btn" onclick="window.app.toggleSidebar()">☰</button>
            </div>
`;

for (let file of files) {
    const filePath = path.join(frontendDir, file);
    let content = fs.readFileSync(filePath, 'utf8');

    // Skip if already applied
    if (content.includes('mobile-header')) continue;

    // Replace the opening of main-content
    content = content.replace('<!-- Main Content Area -->\r\n        <main class="main-content">', MOBILE_HEADER);
    content = content.replace('<!-- Main Content Area -->\n        <main class="main-content">', MOBILE_HEADER);

    fs.writeFileSync(filePath, content, 'utf8');
    console.log('Injected mobile layout into ' + file);
}
