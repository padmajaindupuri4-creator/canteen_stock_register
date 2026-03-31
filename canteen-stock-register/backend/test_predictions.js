const http = require('http');

console.log('Testing predictions API...');

const req = http.request({
    hostname: 'localhost',
    port: 5000,
    path: '/api/analytics/predictions',
    method: 'GET',
    headers: { 'Authorization': 'Bearer test' } // Backend might just need any valid-looking token or might reject it. But wait, token verification needs a valid token.
}, res => {
    let data = '';
    res.on('data', chunk => data += chunk);
    res.on('end', () => console.log('STATUS:', res.statusCode, '\nBODY:', data));
});
req.on('error', e => console.error('REQUEST ERROR:', e));
req.end();
