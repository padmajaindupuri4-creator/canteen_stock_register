const http = require('http');

const loginData = JSON.stringify({ username: 'admin', password: 'admin123' });

const postRequest = (url, headers, body) => {
    return new Promise((resolve, reject) => {
        const parsedUrl = new URL(url);
        const options = {
            hostname: parsedUrl.hostname,
            port: parsedUrl.port,
            path: parsedUrl.pathname,
            method: 'POST',
            headers: {
                ...headers,
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(body)
            }
        };

        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                try {
                    resolve({ status: res.statusCode, data: JSON.parse(data) });
                } catch (e) {
                    resolve({ status: res.statusCode, data: data });
                }
            });
        });

        req.on('error', (err) => reject(err));
        req.write(body);
        req.end();
    });
};

async function run() {
    try {
        console.log('1. Logging in...');
        const loginRes = await postRequest('http://localhost:5000/api/auth/login', {}, loginData);
        const token = loginRes.data.token;

        console.log('2. Simulating Voice Command: "prepare 10 dosa"...');
        const voiceData = JSON.stringify({
            intent: { action: 'record', item: 'dosa', quantity: 10 },
            raw_text: 'prepare 10 dosa'
        });
        const voiceRes = await postRequest('http://localhost:5000/api/voice', { 'Authorization': `Bearer ${token}` }, voiceData);
        
        console.log('Response Status:', voiceRes.status);
        console.log('Voice Response:', voiceRes.data.voice_response);
        
        if (voiceRes.status === 200) {
            console.log('SUCCESS: Voice intent processed.');
        } else {
            console.error('FAILURE:', voiceRes.data);
        }
    } catch (error) {
        console.error('Error:', error.message);
    }
}

run();
