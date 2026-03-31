const https = require('https');
const fs = require('fs');

const options = {
    hostname: 'vignaniit.edu.in',
    port: 443,
    path: '/images/Vignan_logo.png',
    method: 'GET',
    headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
    }
};

const req = https.request(options, (res) => {
    if (res.statusCode === 200) {
        const file = fs.createWriteStream('vignan_logo.png');
        res.pipe(file);
        file.on('finish', () => {
            file.close();
            console.log('Download complete.');
        });
    } else {
        console.log(`Failed format or status: ${res.statusCode}`);
    }
});

req.on('error', (e) => {
    console.error(e);
});

req.end();
