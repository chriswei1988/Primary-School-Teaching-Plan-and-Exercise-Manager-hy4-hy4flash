const fs = require('fs');
const vm = require('vm');
const path = require('path');

const dir = __dirname;
const files = ['subject_yuwen.js','subject_shuxue.js','subject_yingyu.js'];
const sandbox = { window: {} };
vm.createContext(sandbox);
for (const f of files) {
  const p = path.join(dir,'data',f);
  const code = fs.readFileSync(p,'utf8');
  try { vm.runInContext(code, sandbox, {filename:f}); }
  catch(e){ console.error('语法错误', f, e.message); process.exit(1); }
}
const data = sandbox.window.KB_DATA || {};
let errors = [], warns = [], total = 0;
const stats = {};
for (const subj of Object.keys(data)) {
  stats[subj] = {units:0, points:0};
  const gs = data[subj].grades || {};
  for (const g of ['1','2','3','4','5','6']) {
    if (!gs[g]) { errors.push(`${subj} 缺少 ${g}年级`); continue; }
    for (const sem of ['上','下']) {
      const units = gs[g][sem];
      if (!Array.isArray(units) || units.length < 5) { errors.push(`${subj} ${g}${sem} 单元数不足`); continue; }
      stats[subj].units += units.length;
      units.forEach((u,ui)=>{
        if (!u.unit) errors.push(`${subj} ${g}${sem} 第${ui+1}单元缺名称`);
        const pts = u.points || [];
        if (pts.length < 2) errors.push(`${subj} ${g}${sem} ${u.unit} 知识点不足`);
        pts.forEach((p,pi)=>{
          total++; stats[subj].points++;
          const where = `${subj} ${g}${sem} ${u.unit} #${pi+1}`;
          if (!p.title || !p.concept || !p.key || !p.example) errors.push(`${where} 字段缺失`);
          if (!Array.isArray(p.skills) || p.skills.length < 1) warns.push(`${where} skills 为空`);
          if (p.key && p.concept) {
            if (p.concept.indexOf(p.key) < 0) errors.push(`${where} key 不在 concept 中: ${p.key}`);
            else if (p.concept.split(p.key).length !== 2) warns.push(`${where} key 出现多次: ${p.key}`);
          }
          if (p.concept && p.concept.length > 90) warns.push(`${where} concept 过长`);
          if (/[\r\n]/.test(p.concept||'')) errors.push(`${where} concept 含换行`);
        });
      });
    }
  }
}
console.log('总知识点数:', total);
console.log('分科统计:', JSON.stringify(stats,null,2));
console.log('错误数:', errors.length, '警告数:', warns.length);
errors.slice(0,60).forEach(e=>console.log('  [错误]',e));
warns.slice(0,30).forEach(e=>console.log('  [警告]',e));
if (errors.length) process.exit(2);
