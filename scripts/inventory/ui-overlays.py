#!/usr/bin/env python3
"""Snapshot static Vue overlay candidates reachable from the application entry."""
from pathlib import Path
import re

root = Path(__file__).resolve().parents[2]
src = root / 'src'
seen, pending = set(), [src / 'main.js']
imports = re.compile(r'''(?:from\s*|import\s*\(?\s*)["'](\.[^"']+)["']''')
while pending:
    path = pending.pop().resolve()
    if path in seen or not path.is_file():
        continue
    seen.add(path)
    for specifier in imports.findall(path.read_text()):
        target = (path.parent / specifier).resolve()
        for candidate in (target, target.with_suffix('.js'), target.with_suffix('.vue'), target / 'index.js'):
            if candidate.is_file():
                pending.append(candidate)

def classify(path, content):
    name = path.name
    if name in {'VisitConfigView.vue', 'Phase1VisitView.vue'}:
        return '按类型互斥显示，需分别核对'
    if name == 'RecruitmentCriteriaMaintainView.vue' and content.count('<el-form-item') >= 8:
        return '标准配置（8 项），待人工确认'
    if '<el-upload' in content:
        return '单文件操作，核对是否含完整文件管理'
    if '<el-table ' in content or '<el-tabs' in content:
        return '表格／预览，需核对是否含持续编辑'
    return '短表单、确认或预览，需人工核对'

rows = []
for path in sorted(seen):
    if path.suffix != '.vue':
        continue
    source = path.read_text()
    for match in re.finditer(r'<el-(dialog|drawer)\b', source):
        end = source.find(f'</el-{match.group(1)}>', match.end())
        fragment = source[match.start():end if end >= 0 else match.end()]
        opening_tag = fragment.split('>', 1)[0]
        title = re.search(r'(?<![:\w-])title="([^"]+)"', opening_tag)
        name = title.group(1) if title else '动态标题（查看源码）'
        name = name.replace('|', '\\|').replace('\n', ' ')
        line = source[:match.start()].count('\n') + 1
        relative = path.relative_to(root).as_posix()
        rows.append((relative, line, match.group(1), name, classify(path, fragment)))

header = '''# 当前静态弹层盘点

由 `python3 scripts/inventory/ui-overlays.py` 从 `src/main.js` 跟踪相对静态导入生成，记录源码中可达的 Element Plus Dialog / Drawer。此表是候选清单，**不是运行时覆盖证明或迁移完成声明**：条件分支、动态组件、运行时权限与间接引用仍需结合页面验收。路径行号以生成时源码为准。

机构、伦理和人遗批件登记已使用 `ApprovalDocDialog` 的页面模式，不属于下列字面量弹层；该共享组件仍保留弹窗模式以兼容其他调用方。单文件选择与完整文件管理需要区分；表格可能是只读预览，也可能包含编辑操作，均不能仅凭标签数量判断。

| 源码 | 类型 | 标题 | 静态初筛（需人工确认） |
| --- | --- | --- | --- |
'''
lines = [f'| [{path}:{line}](../{path}#L{line}) | {kind} | {title} | {status} |' for path, line, kind, title, status in rows]
(root / 'docs/ui-overlay-inventory.md').write_text(header + '\n'.join(lines) + f'\n\n静态候选：{len(rows)} 处；缺少运行时入口和权限验证的项不能视为已验收。\n')
print(f'Wrote {len(rows)} static overlay candidates')
