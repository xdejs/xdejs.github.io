const fs=require('node:fs'),path=require('node:path');
process.chdir(path.join(__dirname,'..'));
const read=f=>fs.readFileSync(f,'utf8');
let html=read('index.html').replace(/<link rel="(manifest|apple-touch-icon)"[^>]+>/g,'')
 .replace(/<link rel="stylesheet".+>/,()=>'<style>'+read('style.css')+'</style>')
 .replace(/\.\/(ikurra|azterketa)\.svg/g,(_,name)=>'data:image/svg+xml;base64,'+fs.readFileSync(name+'.svg').toString('base64'))
 .replace(/<script src="\.\/(.+?)"><\/script>/g,(_,name)=>'<script>'+read(name)+'</script>')
 .replace('<body>',()=>'<body><script>window.AZTERGELA_BANK='+JSON.stringify(JSON.parse(read('preguntas.json'))).replaceAll('<','\\u003c')+'</script>');
fs.writeFileSync(process.argv[2]||'../Aztergela.html',html);
