const fs = require('fs');
const vm = require('vm');
const path = require('path');
const files = ['question_bank_yuwen.js','question_bank_shuxue.js','question_bank_yingyu.js'];
const sandbox = { window: {} };
vm.createContext(sandbox);
for (const f of files) {
  const p = path.join(__dirname,'data',f);
  if (!fs.existsSync(p)) { console.error('缺少文件:',f); process.exit(1); }
  try { vm.runInContext(fs.readFileSync(p,'utf8'), sandbox, {filename:f}); }
  catch(e){ console.error('语法错误',f,e.message); process.exit(1); }
}
const bank = sandbox.window.KB_BANK || [];
const errors = [], warns = [];
const stats = {};
const types = ['fill','judge','choice','short','apply','reading','cloze'];
const seen = new Set();
bank.forEach((q,i)=>{
  const w = `第${i+1}题 [${q.subject}/${q.grade}/${q.type}]`;
  if (!q.subject || !q.grade || !q.stem || !q.answer) errors.push(`${w} 字段缺失`);
  if (types.indexOf(q.type)<0) errors.push(`${w} 题型非法: ${q.type}`);
  if (['1','2','3','4','5','6'].indexOf(String(q.grade))<0) errors.push(`${w} 年级非法`);
  if (!Array.isArray(q.tags) || !q.tags.length) warns.push(`${w} tags 为空`);
  if (q.type==='choice' && (!Array.isArray(q.options) || q.options.length!==4)) errors.push(`${w} 选择题选项不是4个`);
  if (q.type!=='choice' && Array.isArray(q.options) && q.options.length) warns.push(`${w} 非选择题带选项`);
  if (seen.has(q.stem)) errors.push(`${w} 题干重复`);
  seen.add(q.stem);
  stats[q.subject] = stats[q.subject]||{total:0};
  stats[q.subject].total++;
  stats[q.subject][q.type] = (stats[q.subject][q.type]||0)+1;
});
console.log('题库总量:',bank.length);
console.log('分科统计:',JSON.stringify(stats,null,2));
console.log('错误数:',errors.length,'警告数:',warns.length);
errors.slice(0,40).forEach(e=>console.log('  [错误]',e));
warns.slice(0,20).forEach(e=>console.log('  [警告]',e));
if(errors.length)process.exit(2);
