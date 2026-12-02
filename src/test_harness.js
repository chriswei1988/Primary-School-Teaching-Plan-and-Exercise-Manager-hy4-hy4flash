/* 轻量 DOM 模拟，验证生成逻辑可运行 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

function el(id){
  const listeners = {};
  const e = {
    id, innerHTML:'', textContent:'', value:'', checked:true, dataset:{},
    style:{}, listeners,
    classList:{ _s:new Set(), add(x){this._s.add(x);}, remove(x){this._s.delete(x);},
      toggle(x,v){ if(v===undefined){this._s.has(x)?this._s.delete(x):this._s.add(x);} else {v?this._s.add(x):this._s.delete(x);} },
      contains(x){return this._s.has(x);} },
    addEventListener(t,fn){ (listeners[t]=listeners[t]||[]).push(fn); },
    appendChild(){}, removeChild(){}, select(){}, click(){}, closest(){return null;},
    fire(t,ev){ (listeners[t]||[]).forEach(fn=>fn(ev||{})); }
  };
  return e;
}
const els = {};
const get = id => els[id] || (els[id]=el(id));
const qtypeValues = ['fill','judge','choice','short','apply','reading','cloze'];
const qtypes = qtypeValues.map(v=>{const x=el('qtype_'+v);x.value=v;x.checked=(v!=='reading'&&v!=='cloze');return x;});
const qcountDefaults = {fill:4,judge:3,choice:4,short:2,apply:2,reading:0,cloze:0};
const qcounts = qtypeValues.map(v=>{const x=el('qcount_'+v);x.dataset={type:v};x.value=String(qcountDefaults[v]);return x;});
const tabBtns = ['select','lesson','exam'].map(t=>{const x=el('tab_'+t);x.dataset.tab=t;return x;});
const panes = ['select','lesson','exam'].map(t=>{const x=el('pane_'+t);x.id='pane-'+t;return x;});
const document = {
  getElementById:get,
  querySelector(sel){ return get('sel_'+sel); },
  querySelectorAll(sel){
    if(sel==='.qtype:checked') return qtypes;
    if(sel==='.qcount') return qcounts;
    if(sel==='.tabs button') return tabBtns;
    if(sel==='.pane') return panes;
    return [];
  },
  createElement(tag){ const x=el('new_'+tag); if(tag==='textarea')x.value=''; return x; },
  body:{appendChild(){},removeChild(){}},
  execCommand(){return true;}
};
const sandbox = {
  window:{
    KB_DATA:{}, scrollTo(){}, print(){},
    localStorage:{ getItem(){return null;}, setItem(){} },
    navigator:{}, Blob:function(){}, URL:{createObjectURL(){return 'blob:x';},revokeObjectURL(){}},
    setTimeout(){}, clearTimeout(){}, confirm(){return true;}
  },
  document,
  localStorage: { getItem(){return null;}, setItem(){} },
  navigator:{}, Blob:function(){}, URL:{createObjectURL(){return 'blob:x';},revokeObjectURL(){}},
  setTimeout(){}, clearTimeout(){}, confirm(){return true;},
  console, Math, JSON, Array, Object, String, Number, parseInt, Date
};
sandbox.window.document = document;
vm.createContext(sandbox);
const src = path.join(__dirname,'..','人教版小学知识点教案试题生成器.html');
const html = fs.readFileSync(src,'utf8');
const blocks = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
vm.runInContext(blocks[0], sandbox, {filename:'data.js'});
vm.runInContext(blocks[1], sandbox, {filename:'app.js'});

// 触发：全选本册 -> 生成教案 -> 生成试卷
get('lessonTitle').value = '';
get('lessonType').value = '新授课';
get('lessonPeriod').value = '1课时（40分钟）';
get('lessonMethod').value = '情境教学与合作探究';
get('examTitle').value = '';
get('examCount').value = '15';
get('examLevel').value = '中等';
get('showAnswer').checked = true;
get('selectBook').fire('click');
get('genLesson').fire('click');
get('genExam').fire('click');
const lesson = get('lessonPaper').innerHTML;
const exam = get('examPaper').innerHTML;
const checks = [
  ['教案含教学目标', lesson.indexOf('教学目标')>=0],
  ['教案含教学过程', lesson.indexOf('教学过程')>=0],
  ['教案含板书设计', lesson.indexOf('板书设计')>=0],
  ['试卷含参考答案', exam.indexOf('参考答案与解析')>=0],
  ['答案另起一页', exam.indexOf('answer-page')>=0],
  ['题目含书写横线', exam.indexOf('write-lines')>=0],
  ['试卷含选择题选项', exam.indexOf('A．')>=0],
  ['试卷有题目', (exam.match(/class="q q-/g)||[]).length>=10],
  ['各题型题量按设置生成', qtypeValues.every(v=>(exam.match(new RegExp('class="q q-'+v+'"','g'))||[]).length===qcountDefaults[v])]
];
let ok = true;
checks.forEach(([name,pass])=>{ console.log((pass?'PASS':'FAIL')+' '+name); if(!pass)ok=false; });

// 多次重新生成，检查随机性、题库命中与卷内题干不重复
const versions = new Set();
let bankHits = 0, dupFound = false, lineBad = false;
for (let k=0;k<6;k++){
  get('genExam').fire('click');
  const html = get('examPaper').innerHTML;
  const stems = [...html.matchAll(/<li class="q q-\w+"><div class="stem">([\s\S]*?)（\d+分）<\/div>/g)].map(m=>m[1]);
  const blocks = [...html.matchAll(/<li class="q q-(\w+)">([\s\S]*?)<\/li>/g)];
  const noLineOK = blocks.every(b=>['fill','judge','choice'].indexOf(b[1])<0 || b[2].indexOf('write-lines')<0);
  if(!noLineOK) lineBad = true;
  versions.add(stems.join('||'));
  if (new Set(stems).size !== stems.length) dupFound = true;
  (sandbox.window.KB_BANK||[]).forEach(q=>{ if(html.indexOf(q.stem.slice(0,18))>=0) bankHits++; });
}
console.log((versions.size>=5?'PASS':'FAIL')+' 多次生成题目不重复');
console.log((!dupFound?'PASS':'FAIL')+' 同一份卷内题干不重复');
console.log((!lineBad?'PASS':'FAIL')+' 填空/选择/判断不带书写横线');
console.log((bankHits>0?'PASS':'FAIL')+' 题库真题被使用（命中 '+bankHits+' 次）');
if(versions.size<5||dupFound||lineBad||bankHits===0)ok=false;

// 语文/英语新增阅读理解和完形填空题
qtypes.forEach(x=>{if(x.value==='reading'||x.value==='cloze')x.checked=true;});
qcounts.forEach(x=>{if(x.dataset.type==='reading'||x.dataset.type==='cloze')x.value='1';});
get('genExam').fire('click');
const readExam = get('examPaper').innerHTML;
console.log((readExam.indexOf('class="q q-reading"')>=0?'PASS':'FAIL')+' 生成阅读理解题');
console.log((readExam.indexOf('class="q q-cloze"')>=0?'PASS':'FAIL')+' 生成完形填空题');
if(readExam.indexOf('class="q q-reading"')<0||readExam.indexOf('class="q q-cloze"')<0)ok=false;
qtypes.forEach(x=>{if(x.value==='reading'||x.value==='cloze')x.checked=false;});
qcounts.forEach(x=>{if(x.dataset.type==='reading'||x.dataset.type==='cloze')x.value='0';});

// 按所选知识点生成 10 套卷
get('examMode').value = 'selected';
get('examPointSet').value = 'all';
get('genExam').fire('click');
const pointTen = get('examPaper').innerHTML;
const pointSetTitles = [...pointTen.matchAll(/（第(\d+)套）/g)].map(m=>m[1]);
const pointAnswerPages = (pointTen.match(/answer-page/g)||[]).length;
console.log((new Set(pointSetTitles).size===10?'PASS':'FAIL')+' 知识点模式生成10套卷（识别 '+new Set(pointSetTitles).size+' 套）');
console.log((pointAnswerPages===10?'PASS':'FAIL')+' 知识点10套卷各有答案页（'+pointAnswerPages+' 页）');
if(new Set(pointSetTitles).size!==10||pointAnswerPages!==10)ok=false;
get('examPointSet').value = '1';

// 单元 10 套卷模式
get('examMode').value = 'unit';
get('examUnit').value = '0';
get('examSet').value = 'all';
get('genExam').fire('click');
const ten = get('examPaper').innerHTML;
const setTitles = [...ten.matchAll(/（第(\d+)套）/g)].map(m=>m[1]);
const uniqueSets = new Set(setTitles);
const answerPages = (ten.match(/answer-page/g)||[]).length;
console.log((uniqueSets.size===10?'PASS':'FAIL')+' 单元模式生成10套卷（识别 '+uniqueSets.size+' 套）');
console.log((answerPages===10?'PASS':'FAIL')+' 每套卷均含独立答案页（'+answerPages+' 页）');
const allStems = [...ten.matchAll(/<li class="q q-\w+"><div class="stem">([\s\S]*?)（\d+分）<\/div>/g)].map(m=>m[1]);
const firstOfSet = [];
for(let i=0;i<10;i++) firstOfSet.push(allStems[i*15]||'');
const uniqueFirst = new Set(firstOfSet).size;
console.log((uniqueFirst>=8?'PASS':'FAIL')+' 10套卷首题内容不同（'+uniqueFirst+' 种）');
let unitDup=false;
for(let i=0;i<10;i++){const chunk=allStems.slice(i*15,(i+1)*15);if(new Set(chunk).size!==chunk.length)unitDup=true;}
console.log((!unitDup?'PASS':'FAIL')+' 每套卷内题干不重复');
if(uniqueSets.size!==10||answerPages!==10||uniqueFirst<8||unitDup)ok=false;

// 三科知识点互斥
function switchSubject(s){get('subjectSeg').fire('click',{target:{closest:()=>({dataset:{s:s}})}});}
switchSubject('语文');
get('selectBook').fire('click');
const beforeSwitch = get('selList').innerHTML;
switchSubject('数学');
const afterSwitch = get('selList').innerHTML;
const exclusiveOK = beforeSwitch.indexOf('尚未选择知识点')<0 && afterSwitch.indexOf('尚未选择知识点')>=0;
console.log((exclusiveOK?'PASS':'FAIL')+' 切换学科清空其他学科已选知识点');
if(!exclusiveOK)ok=false;
console.log('教案长度:',lesson.length,'试卷长度:',exam.length,'不同试卷版本:',versions.size,'10套总长度:',ten.length);
if(!ok) process.exit(1);
