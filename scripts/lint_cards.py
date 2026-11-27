#!/usr/bin/env python3
"""检查 docs/cards/ 下的卡片：front matter、固定小节、链接和图片是否存在、文风禁用词。

用法（在仓库根目录）：python3 scripts/lint_cards.py
"""
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "docs")
CARDS = os.path.join(ROOT, "cards")
GROUPS = {"行为序列", "特征交叉", "主干与规模", "多任务", "转化预估", "多场景", "校准与损失", "特征与训练", "经典基线", "上下游", "偏差与探索", "本地生活", "生成式推荐", "LLM 与推荐", "通用结构"}
SECTIONS = ["## 要解决的问题", "## 结构", "## 公开的数字", "## 局限与后续"]
BANNED = ["值得注意的是", "总的来说", "可以说", "换句话说", "本质上", "核心在于", "至关重要", "赋能", "痛点", "巧妙", "优雅", "——", "总而言之", "综上所述", "不仅如此", "毋庸置疑", "众所周知"]
NOT_BUT = re.compile(r"不是[^。；，\n]{1,30}，?而是")
LINK = re.compile(r"\]\((\.{1,2}/[^)#\s]+)(#[^)]*)?\)")


def check(name):
    path = os.path.join(CARDS, name)
    text = open(path, encoding="utf-8").read()
    problems = []
    if not text.startswith("---\n"):
        return ["没有 front matter"], 0
    end = text.index("\n---\n", 4)
    meta = dict(re.findall(r"^([a-z]+):\s*(.*)$", text[4:end], re.M))
    body = text[end + 5:]
    kind = meta.get("kind", "")
    need = ["title", "card", "kind", "group", "summary", "aliases"] + (["org", "year", "venue", "paper"] if kind == "model" else [])
    for k in need:
        if not meta.get(k):
            problems.append(f"front matter 缺 {k}")
    if meta.get("group") not in GROUPS:
        problems.append(f"分组不在表里：{meta.get('group')}")
    if kind == "model":
        for s in SECTIONS:
            if s not in body:
                problems.append(f"缺小节 {s[3:]}")
    for w in BANNED:
        if w in body:
            problems.append(f"禁用词：{w}")
    if NOT_BUT.search(body):
        problems.append("句式：不是…而是…")
    prose = re.sub(r"<[^>]+>", "", body)
    prose = re.sub(r"`[^`\n]*`", "", prose)
    prose = re.sub(r"\$\$.*?\$\$", "", prose, flags=re.S)
    prose = re.sub(r"\$[^$\n]+\$", "", prose)
    if re.search(r'"[^"\n]{1,60}"', prose):
        problems.append("用了英文直引号")
    for m in LINK.finditer(body):
        target = os.path.normpath(os.path.join(CARDS, m.group(1)))
        if not os.path.exists(target):
            problems.append(f"链接指向不存在的文件：{m.group(1)}")
    for m in re.finditer(r"^## (参考|存疑|出现在)", body, re.M):
        problems.append(f"不该有的小节：{m.group(1)}")
    hanzi = len(re.findall(r"[一-鿿]", prose))
    return problems, hanzi


def main():
    bad = 0
    for name in sorted(os.listdir(CARDS)):
        if not name.endswith(".md") or name == "index.md":
            continue
        problems, hanzi = check(name)
        flag = "  " if not problems else "✗ "
        print(f"{flag}{name[:-3]:<30} {hanzi:>5} 字  " + "；".join(problems))
        bad += bool(problems)
    print(f"共 {bad} 张有问题。")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
