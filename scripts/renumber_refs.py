#!/usr/bin/env python3
"""按大纲重算正文里对章节编号的引用。

调整章节顺序或插入新章节以后，正文里写死的“3.3 节”这类编号会过期。
这个脚本读 docs/.vitepress/outline.ts 里的章节顺序，找出所有指向章节页面的链接，
把链接文字里的编号改成当前的编号。链接指向哪个文件由链接目标决定，与原来的编号无关，
所以可以反复运行。

用法（在仓库根目录）：
    python3 scripts/renumber_refs.py            # 直接修改文件
    python3 scripts/renumber_refs.py --dry-run  # 只打印会改哪些地方

处理三种链接文字：
    [3.3 节](../data-training/consistency.md)
    [3.3](../data-training/consistency.md)
    [3.3 线上线下一致性](../consistency.md)      编号后面的文字保持原样

不带链接的编号改不了，脚本最后会把它们列出来，需要人工核对。
"""
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "docs")
OUTLINE = os.path.join(ROOT, ".vitepress", "outline.ts")


def chapter_numbers():
    """返回 {章节文件的绝对路径: 编号}。"""
    src = open(OUTLINE, encoding="utf-8").read()
    numbers = {}
    # 每个部分从 "dir: 'xxx'," 开始，到下一个部分之前结束
    parts = list(re.finditer(r"^    dir: '([\w-]+)',\n    no: (\d+|null),", src, re.M))
    for i, m in enumerate(parts):
        part_dir, no = m.group(1), m.group(2)
        end = parts[i + 1].start() if i + 1 < len(parts) else len(src)
        body = src[m.end():end]
        # 章节的 slug 缩进 8 个空格；延伸专题写在一行里，不会匹配到
        slugs = re.findall(r"^        slug: '([\w-]+)',", body, re.M)
        if no == "null":
            continue
        for k, slug in enumerate(slugs, 1):
            path = os.path.normpath(os.path.join(ROOT, part_dir, slug + ".md"))
            numbers[path] = f"{no}.{k}"
    return numbers


LINK = re.compile(r"\[(\d+\.\d+)((?: 节)?|(?: [^\]\n]*)?)\]\(([^)\s#]+\.md)(#[^)\s]*)?\)")
BARE = re.compile(r"(?<![\[\d.])(\d{1,2}\.\d{1,2}) 节")


def main():
    dry = "--dry-run" in sys.argv
    numbers = chapter_numbers()
    changed = 0
    bare = []
    for base, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d not in (".vitepress", "node_modules")]
        for name in files:
            if not name.endswith(".md"):
                continue
            path = os.path.join(base, name)
            text = open(path, encoding="utf-8").read()

            def fix(m):
                nonlocal changed
                target = os.path.normpath(os.path.join(base, m.group(3)))
                want = numbers.get(target)
                if want is None or want == m.group(1):
                    return m.group(0)
                changed += 1
                rel = os.path.relpath(path, ROOT)
                print(f"{rel}: [{m.group(1)}{m.group(2)}] -> [{want}{m.group(2)}]")
                return f"[{want}{m.group(2)}]({m.group(3)}{m.group(4) or ''})"

            new = LINK.sub(fix, text)
            for i, line in enumerate(new.split("\n"), 1):
                for b in BARE.finditer(line):
                    bare.append(f"{os.path.relpath(path, ROOT)}:{i}: {b.group(0)}")
            if new != text and not dry:
                open(path, "w", encoding="utf-8").write(new)
    print(f"\n{'会改' if dry else '已改'} {changed} 处")
    if bare:
        print(f"\n不带链接的编号 {len(bare)} 处，需要人工核对：")
        for b in bare:
            print("  " + b)


if __name__ == "__main__":
    main()
