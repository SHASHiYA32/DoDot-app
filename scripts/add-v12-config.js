// Turns on voice memos and dark mode in app.json, bumps the version, keeps everything else.
const fs = require('fs');
const file = require('path').join(__dirname, '..', 'app.json');
const app = JSON.parse(fs.readFileSync(file, 'utf8'));
const e = app.expo;
e.version = '1.2.0';
e.userInterfaceStyle = 'automatic'; // "light" would lock the app out of dark mode
e.android = e.android || {};
e.android.blockedPermissions = (e.android.blockedPermissions || []).filter((p) => p !== 'android.permission.RECORD_AUDIO');
e.plugins = (e.plugins || []).filter((p) => [].concat(p)[0] !== 'expo-audio');
e.plugins.push(['expo-audio', { microphonePermission: 'DoDot records voice memos for your diary.' }]);
fs.writeFileSync(file, JSON.stringify(app, null, 2) + '\n');
console.log('app.json is ready for 1.2.0 (voice memos + dark mode)');
