const fs = require('fs');

function checkImage(filename) {
    const buffer = fs.readFileSync(filename);
    
    // PNG signature checking
    if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47) {
        // IHDR chunk starts at byte 16
        const width = buffer.readUInt32BE(16);
        const height = buffer.readUInt32BE(20);
        console.log(`${filename}: ${width}x${height}`);
    } else {
        console.log(`${filename}: Not a PNG`);
    }
}

checkImage('dashboard-logo.png');
checkImage('vignan_logo.png');
checkImage('icon.png');
