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
            res.on('end', () => resolve({ status: res.statusCode, data: data ? JSON.parse(data) : {} }));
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

        console.log('2. Recording sale for 10 plates of Dosa (ID 15)...');
        // Rice mapping is 0.10 per Dosa. 10 Dosa should subtract 1.0kg Rice.
        const saleData = JSON.stringify({ item_id: 15, quantity_sold: 10 });
        const saleRes = await postRequest('http://localhost:5000/api/sales', { 'Authorization': `Bearer ${token}` }, saleData);
        
        if (saleRes.status === 201) {
            console.log('SUCCESS: Dosa sale recorded!');
        } else {
            console.error(`FAILURE: Status ${saleRes.status}:`, saleRes.data);
        }
    } catch (error) {
        console.error('Error:', error.message);
    }
}

run();
