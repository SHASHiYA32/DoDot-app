// Adds what reminders need to YOUR app.json and keeps everything else (project id, updates).
const fs = require('fs');
const file = require('path').join(__dirname, '..', 'app.json');
const app = JSON.parse(fs.readFileSync(file, 'utf8'));
const e = app.expo;
e.version = '1.1.0';
e.plugins = e.plugins || [];
if (!e.plugins.some((p) => [].concat(p)[0] === 'expo-notifications')) e.plugins.push('expo-notifications');
e.android = e.android || {};
e.android.permissions = [...new Set([...(e.android.permissions || []), 'android.permission.SCHEDULE_EXACT_ALARM', 'android.permission.USE_EXACT_ALARM'])];
fs.writeFileSync(file, JSON.stringify(app, null, 2) + '\n');
console.log('app.json updated for version 1.1.0');
