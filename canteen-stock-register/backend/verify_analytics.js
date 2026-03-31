const http = require('http');

const loginData = JSON.stringify({ username: 'admin', password: 'admin123' });

const getRequest = (url, headers) => {
    return new Promise((resolve, reject) => {
        const parsedUrl = new URL(url);
        const options = {
            hostname: parsedUrl.hostname,
            port: parsedUrl.port,
            path: parsedUrl.pathname,
            method: 'GET',
            headers: {
                ...headers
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
        req.end();
    });
};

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

        console.log('2. Checking Analytics Predictions...');
        const predRes = await getRequest('http://localhost:5000/api/analytics/predictions', { 'Authorization': `Bearer ${token}` });
        
        console.log('Response Status:', predRes.status);
        console.log('Response Data keys:', Object.keys(predRes.data));
        console.log('Weights:', predRes.data.weights);
        
        if (predRes.data.weights && predRes.data.weights.w1_recent) {
            console.log('SUCCESS: Weights are returned correctly.');
        } else {
            console.error('FAILURE: Weights are missing or malformed.');
        }
    } catch (error) {
        console.error('Error:', error.message);
    }
}

run();
