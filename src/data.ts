export type Ingredient={key:string;name:string;amount:string;category:string;optional:boolean};
export type Recipe={id:string;name:string;base:string;baseIngredient:string;ingredients:string[];items?:Ingredient[];method:string;abv:string;glass:string;garnish:string;url?:string;steps?:string[];stepSource?:'export'|'api';sourceIngredientNames?:string[]};
export type ApiRecipe={slug:string;name:string;base:string;ingredients:{key:string;name:string;amount:string;optional:boolean}[];method:string;abv:number;glass:string;garnish:string;url:string;steps?:string[]};
const bases:Record<string,string>={gin:'ジン',rum:'ラム',vodka:'ウォッカ',tequila:'テキーラ',brandy:'ブランデー',whiskey:'ウイスキー',other:'その他',na:'ノンアルコール'};
const primary:Record<string,string[]>={gin:['gin'],rum:['rum_white','rum_dark','rum_gold','rum_spiced'],vodka:['vodka','ketel_one_vodka'],tequila:['tequila'],brandy:['brandy','cognac','r_my_martin_1738_cognac'],whiskey:['whiskey','scotch','bourbon','bourbon_whiskey']};
// 同じ材料の表記差だけを統一。銘柄や異なる糖類・果汁は統合しない。
const keys:Record<string,string>={lemon_juice_freshly_squeezed:'lemon_juice',fresh_lime_juice:'lime_juice'};
const explicit:Record<string,string>={ketel_one_vodka:'スピリッツ',de_kuyper_triple_sec_40:'リキュール',r_my_martin_1738_cognac:'スピリッツ',sugar_syrup_65_0_brix_2_sugar_to_1_water_rich_syrup:'糖類・シロップ',angostura_aromatic_bitters:'ビターズ',pasteurised_egg_white:'乳製品・卵',egg_white:'乳製品・卵',sugar:'糖類・シロップ',tonic:'炭酸飲料',soda:'炭酸飲料',cola:'炭酸飲料',to_3_ounces_chilled_cola:'炭酸飲料',lime_wedge:'果汁・果物',lemon_peel:'果汁・果物',maraschino_cherry:'果汁・果物',olive:'果汁・果物'};
const cats:Record<string,string>={spirit:'スピリッツ',liqueur:'リキュール',fortified:'ワイン系酒類',wine:'ワイン系酒類',fruit:'果汁・果物',juice:'果汁・果物',syrup:'糖類・シロップ',spice:'ハーブ・スパイス',dairy:'乳製品・卵',bitter:'ビターズ'};
// 一括APIで確認した個別材料。材料IDは統合せず、分類と表示名だけを補う。
Object.assign(explicit,{'raw:sugar syrup':'糖類・シロップ','raw:sweet vermouth':'ワイン系酒類',thomas_henry_soda_water:'炭酸飲料',honey_syrup_3_honey_to_1_water:'糖類・シロップ',orange_cura_ao_liqueur:'リキュール',martini_rosso_sweet_vermouth:'ワイン系酒類',thomas_henry_ginger_ale:'炭酸飲料',cola_e_g_coca_cola_pepsi_cola:'炭酸飲料',tawny_port:'ワイン系酒類',egg_white_yolk:'乳製品・卵',brut_champagne:'ワイン系酒類',powdered_sugar_ground_in_mortar_and_pestle_or_use_5ml_of_2_1_sugar_syrup_per_spoon:'糖類・シロップ'});
const displayNames:Record<string,string>={'raw:sugar syrup':'シュガーシロップ','raw:sweet vermouth':'スイートベルモット',thomas_henry_soda_water:'トーマス・ヘンリー・ソーダウォーター'};
export type Metadata=Record<string,{name:string;category:string}>;
export type ApiSnapshot={recipes:ApiRecipe[];ingredients:Metadata;fetchedAt:string;total:number;exported:number};
export function normalizeAbv(value:unknown){
 if((typeof value!=='number'&&typeof value!=='string')||(typeof value==='string'&&!value.trim()))return '';
 const n=Number(value);return Number.isFinite(n)&&n>=0&&n<=100?String(n):'';
}
export function formatAbv(value:unknown){const abv=normalizeAbv(value);return abv?`${abv}%`:'不明'}
export function adaptRecipe(raw:ApiRecipe,metadata:Metadata={}):Recipe {
 if(!raw.slug||!raw.name||!Array.isArray(raw.ingredients)||!raw.ingredients.length||raw.ingredients.some(i=>!i.key||!i.name))throw new Error('レシピ形式が不正です');
 const matches=raw.ingredients.filter(i=>primary[raw.base]?.includes(i.key));
 if(matches.length!==1||!bases[raw.base])throw new Error(`${raw.slug}: 主ベースを一意に特定できません`);
 const items=raw.ingredients.map(i=>{const key=keys[i.key]??i.key;const meta=metadata[key];return {key,name:displayNames[key]??meta?.name??i.name,amount:i.amount??'',category:explicit[key]??cats[meta?.category]??'未分類',optional:!!i.optional}});
 return {id:raw.slug,name:raw.name,base:bases[raw.base],baseIngredient:matches[0].key,items,ingredients:items.map(i=>`${i.name} ${i.amount}`.trim()),method:raw.method,abv:String(raw.abv),glass:raw.glass,garnish:raw.garnish,url:raw.url,steps:Array.isArray(raw.steps)&&raw.steps.every(s=>typeof s==='string'&&s.trim())?raw.steps:[],stepSource:'export',sourceIngredientNames:raw.ingredients.map(i=>i.name)};
}
export type Dataset={recipes:Recipe[];total:number;exported:number;excluded:number;mode:'live'|'snapshot';fetchedAt:string;error?:string};
export function adaptNativeRecipe(raw:ApiRecipe,metadata:Metadata={}):Recipe{
 const text=(value:unknown)=>typeof value==='string'?value.trim():'';
 if(!raw||!text(raw.slug)||!text(raw.name)||!Array.isArray(raw.ingredients)||!raw.ingredients.length||raw.ingredients.some(i=>!i||!text(i.key)||!text(i.name)))throw new Error('レシピ形式が不正です');
 const items=raw.ingredients.map(i=>{const key=keys[i.key]??i.key;return {key,name:displayNames[key]??(text(metadata[key]?.name)||i.name),amount:typeof i.amount==='number'?String(i.amount):text(i.amount),optional:!!i.optional,category:'未使用'}});
 const base=text(raw.base);
 return {id:raw.slug,name:raw.name,base:bases[base]??(base||'未記載'),baseIngredient:'',items,ingredients:items.map(i=>`${i.name} ${i.amount}`.trim()),method:text(raw.method),abv:normalizeAbv(raw.abv),glass:text(raw.glass),garnish:text(raw.garnish),url:text(raw.url),steps:Array.isArray(raw.steps)&&raw.steps.every(s=>typeof s==='string'&&s.trim())?raw.steps:[],stepSource:'export',sourceIngredientNames:raw.ingredients.map(i=>i.name)};
}
export function datasetFromSnapshot(snapshot:ApiSnapshot):Dataset{
 if(!snapshot||!Array.isArray(snapshot.recipes))throw new Error('レシピデータの形式が不正です');
 const eligible:Recipe[]=[];
 for(const raw of snapshot.recipes){try{eligible.push(adaptNativeRecipe(raw,snapshot.ingredients??{}))}catch{/* 形式不正のみ除外。ベース材料の推定は行わない */}}
 return {recipes:[...new Map(eligible.map(r=>[r.id,r])).values()],total:snapshot.total,exported:snapshot.exported,excluded:snapshot.exported-eligible.length,mode:'snapshot',fetchedAt:snapshot.fetchedAt};
}
async function load():Promise<Dataset>{
 const response=await fetch(`${import.meta.env?.BASE_URL??'/'}data/api-snapshot.json`);
 if(!response.ok)throw new Error('レシピデータを読み込めませんでした');
 // The saved official bulk export already includes its total. Do not block the
 // first graph on an unrelated external count request (previously up to 12s).
 const dataset=datasetFromSnapshot(await response.json());
 if(!dataset.recipes.length)throw new Error('表示できるレシピがありません。データファイルを確認してください。');
 return dataset;
}
let pending:Promise<Dataset>|undefined;
export function loadDataset(){return pending??=load().catch(error=>{pending=undefined;throw error})}
