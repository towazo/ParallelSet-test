import { writeFile, mkdir } from 'node:fs/promises';
const origin='https://24cocktails.com';
async function get(path,json=true){const r=await fetch(origin+path,{signal:AbortSignal.timeout(60000)});if(!r.ok)throw new Error(`${path}: HTTP ${r.status}`);return json?r.json():r.text()}
const [text,meta,ja,names,search]=await Promise.all([get('/llms/recipes.jsonl',false),get('/data/meta.json'),get('/data/i18n/ja/ingredients.json'),get('/data/i18n/ja/names.json'),get('/api/v1/search?limit=1&lang=ja')]);
const normalize=s=>s.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
const byName=new Map(); const ambiguous=new Set();
for(const [key,value] of Object.entries(meta.ings)){const name=normalize(value.en);if(byName.has(name)&&byName.get(name)!==key)ambiguous.add(name);byName.set(name,key)}
const exported=text.trim().split(/\r?\n/).map(JSON.parse);
const recipes=exported.filter(r=>Array.isArray(r.measures)&&r.measures.length).map(r=>({slug:r.slug,name:names[r.slug]||r.name,base:r.base,abv:r.abv,method:r.method,glass:r.glass,garnish:r.garnish,url:r.url,steps:Array.isArray(r.steps)?r.steps:[],ingredients:r.measures.map(i=>({key:!ambiguous.has(normalize(i.ingredient))&&byName.get(normalize(i.ingredient))||`raw:${normalize(i.ingredient)}`,name:i.ingredient,amount:i.amount??'',optional:!!i.optional}))}));
const keys=[...new Set(recipes.flatMap(r=>r.ingredients.map(i=>i.key)))];
const ingredients=Object.fromEntries(keys.filter(k=>meta.ings[k]).map(k=>[k,{name:ja[k]||meta.ings[k].en,category:meta.ings[k].cat||'unknown'}]));
await mkdir('public/data',{recursive:true});
await writeFile('public/data/api-snapshot.json',JSON.stringify({fetchedAt:new Date().toISOString(),total:search.total,exported:exported.length,source:origin+'/llms/recipes.jsonl',ingredients,recipes})+'\n');
console.log(`Exported ${exported.length}; structured ${recipes.length}; ingredient keys ${keys.length}`);

