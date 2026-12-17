// Points app.json at the new icons and keeps everything else.
const fs = require('fs');
const file = require('path').join(__dirname, '..', 'app.json');
const app = JSON.parse(fs.readFileSync(file, 'utf8'));
const e = app.expo;
const nameOf = (p) => [].concat(p)[0];
e.icon = './assets/icon.png';
e.android = e.android || {};
e.android.adaptiveIcon = {
  backgroundColor: '#17132A',
  foregroundImage: './assets/android-icon-foreground.png',
  backgroundImage: './assets/android-icon-background.png',
  monochromeImage: './assets/android-icon-monochrome.png',
};
e.plugins = (e.plugins || []).filter((p) => !['expo-notifications', 'expo-splash-screen'].includes(nameOf(p)));
e.plugins.push(['expo-notifications', { icon: './assets/notification-icon.png', color: '#FF5A3C' }]);
e.plugins.push(['expo-splash-screen', { image: './assets/splash-icon.png', imageWidth: 200, backgroundColor: '#F4F2F8' }]);
fs.writeFileSync(file, JSON.stringify(app, null, 2) + '\n');
console.log('app.json now uses the DoDot icons');
