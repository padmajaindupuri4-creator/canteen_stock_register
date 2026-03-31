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
            res.on('end', () => resolve({ status: res.statusCode, data: JSON.parse(data) }));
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
        if (loginRes.status !== 200) throw new Error(`Login failed: ${loginRes.data.message}`);
        const token = loginRes.data.token;
        console.log('Login successful');

        console.log('2. Recording sale for Rice (ID 1)...');
        const saleData = JSON.stringify({ item_id: 1, quantity_sold: 5 });
        const saleRes = await postRequest('http://localhost:5000/api/sales', { 'Authorization': `Bearer ${token}` }, saleData);
        
        if (saleRes.status === 201) {
            console.log('SUCCESS: Sale recorded successfully!');
        } else {
            console.error(`FAILURE: Sale recording failed with status ${saleRes.status}:`, saleRes.data);
        }
    } catch (error) {
        console.error('Error:', error.message);
    }
}

run();
