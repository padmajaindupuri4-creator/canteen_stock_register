const fs = require('fs');
const path = require('path');

const frontendDir = path.join(__dirname, 'frontend');
const files = fs.readdirSync(frontendDir).filter(f => f.endsWith('.html'));

const PWA_HEAD = `
    <!-- PWA Settings -->
    <link rel="manifest" href="manifest.json">
    <meta name="theme-color" content="#0a0f1d">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
`;

const SW_SCRIPT = `
    <!-- Register Service Worker -->
    <script>
        if ('serviceWorker' in navigator) {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('service-worker.js')
                    .then(reg => console.log('SW registered'))
                    .catch(err => console.error('SW error', err));
            });
        }
    </script>
</body>
`;

for (let file of files) {
    const filePath = path.join(frontendDir, file);
    let content = fs.readFileSync(filePath, 'utf8');

    // 1. Add viewport correctly
    content = content.replace(/<meta name="viewport".*?>/, '<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">');

    // 2. Add manifest if not present
    if (!content.includes('manifest.json')) {
        content = content.replace('</head>', PWA_HEAD + '\n</head>');
    }

    // 3. Add SW registration before body ends
    if (!content.includes('navigator.serviceWorker.register')) {
        content = content.replace('</body>', SW_SCRIPT);
    }

    fs.writeFileSync(filePath, content, 'utf8');
    console.log('Updated ' + file);
}
