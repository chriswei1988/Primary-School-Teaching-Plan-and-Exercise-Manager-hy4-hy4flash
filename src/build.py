# -*- coding: utf-8 -*-
"""把三科知识点数据嵌入单个 HTML 文件，生成可离线使用的成品。"""
import io
import os

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)
DATA_DIR = os.path.join(BASE, 'data')
FILES = ['subject_yuwen.js', 'subject_shuxue.js', 'subject_yingyu.js',
         'question_bank_yuwen.js', 'question_bank_shuxue.js', 'question_bank_yingyu.js']

with io.open(os.path.join(BASE, 'app.html'), encoding='utf-8') as f:
    html = f.read()

chunks = []
for name in FILES:
    path = os.path.join(DATA_DIR, name)
    with io.open(path, encoding='utf-8') as f:
        code = f.read()
    if '</script' in code.lower():
        raise SystemExit('数据文件包含 </script，需处理: ' + name)
    chunks.append(code)

marker = '/* DATA_PLACEHOLDER */'
if marker not in html:
    raise SystemExit('未找到占位符')
html = html.replace(marker, '\n'.join(chunks), 1)

out = os.path.join(ROOT, '人教版小学知识点教案试题生成器.html')
with io.open(out, 'w', encoding='utf-8') as f:
    f.write(html)
print('已生成:', out)
print('文件大小: %.1f KB' % (os.path.getsize(out) / 1024.0))
