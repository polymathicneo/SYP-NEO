const fs = require('fs');
const s = fs.readFileSync('public/js/seats.js','utf8');
console.log('backticks', (s.match(/`/g)||[]).length);
console.log('single', (s.match(/'/g)||[]).length);
console.log('double', (s.match(/"/g)||[]).length);
