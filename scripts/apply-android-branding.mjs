import fs from 'node:fs';
import path from 'node:path';

const root=path.resolve('android/app/src/main');
const manifest=path.join(root,'AndroidManifest.xml');
if(!fs.existsSync(manifest)) throw new Error('AndroidManifest.xml not found');
let xml=fs.readFileSync(manifest,'utf8');
if(!xml.includes('android:icon=')) throw new Error('Manifest has no launcher icon attribute');
xml=xml.replace(/android:icon="[^"]+"/,'android:icon="@mipmap/ic_launcher"');
xml=xml.replace(/android:roundIcon="[^"]+"/,'android:roundIcon="@mipmap/ic_launcher"');
// Keep the activity in portrait on phones and tablets.
xml=xml.replace(/(<activity\\b[^>]*)(>)/, (match, before, close) => {
  if (/android:screenOrientation=/.test(before)) return before.replace(/android:screenOrientation="[^"]+"/, 'android:screenOrientation="portrait"') + close;
  return before + ' android:screenOrientation="portrait"' + close;
});
fs.writeFileSync(manifest,xml);

const dirs=['res/mipmap-anydpi','res/mipmap-anydpi-v26','res/drawable','res/values'];
for(const dir of dirs)fs.mkdirSync(path.join(root,dir),{recursive:true});
const write=(rel,data)=>fs.writeFileSync(path.join(root,rel),data);
write('res/mipmap-anydpi/ic_launcher.xml',
'<?xml version="1.0" encoding="utf-8"?>\n'+
'<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">\n'+
'<path android:fillColor="#09090B" android:pathData="M0,0h108v108h-108z"/>\n'+
'<path android:fillColor="#6D5CE7" android:pathData="M12,12h84v84h-84z"/>\n'+
'<path android:fillColor="#FFFFFF" android:pathData="M61,17L28,58h23l-4,34 34,-45L58,47z"/>\n</vector>');
write('res/drawable/multi_ai_icon_foreground.xml',
'<?xml version="1.0" encoding="utf-8"?>\n'+
'<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">\n'+
'<path android:fillColor="#FFFFFF" android:pathData="M61,17L28,58h23l-4,34 34,-45L58,47z"/>\n</vector>');
write('res/values/multi_ai_icon.xml',
'<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="multi_ai_icon_background">#6D5CE7</color></resources>');
write('res/mipmap-anydpi-v26/ic_launcher.xml',
'<?xml version="1.0" encoding="utf-8"?>\n'+
'<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'+
'<background android:drawable="@color/multi_ai_icon_background"/>\n'+
'<foreground android:drawable="@drawable/multi_ai_icon_foreground"/>\n</adaptive-icon>');
console.log('Applied Multi-AI launcher icon resources.');
