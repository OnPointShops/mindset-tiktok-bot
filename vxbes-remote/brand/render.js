const {chromium}=require('playwright');const fs=require('fs');
const SP='/tmp/claude-0/-home-user-mindset-tiktok-bot/425527b9-489b-53dd-8407-858942a901fd/scratchpad',B='/home/user/mindset-tiktok-bot/vxbes-remote';
(async()=>{const b=await chromium.launch();
async function shot(file,w,h,out,opaque){const p=await b.newPage({viewport:{width:w,height:h}});
 let html=fs.readFileSync(file,'utf8');
 if(file.endsWith('.svg')) html='<html><body style="margin:0;background:transparent">'+html.replace(/width="\d+" height="\d+"/,'width="'+w+'" height="'+h+'"')+'</body></html>';
 await p.setContent(html);await p.waitForTimeout(150);
 await p.screenshot({path:out,omitBackground:!opaque,clip:{x:0,y:0,width:w,height:h}});await p.close();}
await shot(SP+'/icon.svg',192,192,B+'/app/icons/icon-192.png');
await shot(SP+'/icon.svg',512,512,B+'/app/icons/icon-512.png');
await shot(SP+'/icon-mask.svg',512,512,B+'/app/icons/icon-maskable-512.png',true);
await shot(SP+'/icon-apple.svg',180,180,B+'/app/icons/apple-touch-icon.png',true);
await shot(SP+'/icon-small.svg',32,32,B+'/app/icons/favicon-32.png');
await shot(SP+'/og.html',1200,630,B+'/website/media/og-image.png',true);
await shot(B+'/brand/logo.svg',902,248,SP+'/logo-prev.png',true);
await shot(B+'/brand/logo-mark.svg',512,512,SP+'/mark-prev.png');
await b.close();})();
