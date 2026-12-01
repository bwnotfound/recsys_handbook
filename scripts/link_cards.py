#!/usr/bin/env python3
"""给正文里第一次提到的模型或结构加上卡片链接。

用法（在仓库根目录）：
    python3 scripts/link_cards.py            # 直接修改文件
    python3 scripts/link_cards.py --dry-run  # 只打印会改哪些地方
    python3 scripts/link_cards.py --only-pages  # 只处理章节和延伸专题，不动卡片

规则：
- 卡片取自 docs/cards/ 下 front matter 里 card: true 的页面，名字取 aliases。
- 每个页面里，每张卡片只在第一次出现处加一个链接；页面已经链接过这张卡片就跳过。
- 第一次出现处如果本来是指向论文的链接，并且链接文字就是模型名，改为指向卡片。
  论文链接仍然在该页的“参考”一节和卡片的页眉里。
- 不处理：front matter、标题行、代码块和流程图、公式、图片行、容器的起止行、“参考”一节。
- 新增卡片以后重新运行即可，已有的链接不会被改动。
"""
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "docs")
CARDS = os.path.join(ROOT, "cards")

# 不参与自动链接的页面：目录页、自动生成的索引、记录历史说法的勘误页
SKIP_PAGES = {
    "index.md", "outline.md", "timeline.md", "cards/index.md",
    "appendix/sources.md", "appendix/companies.md", "appendix/changelog.md",
}
# 个别名字在某些页面里是另一个意思（7.2 里的 ETA 指到达时间预估；
# “模型产出的特征与版本”里的 STAR 是 LinkedIn 的系统，不是多场景的那张卡片）
SKIP_ALIAS = {
    ("eta", "scenarios/local-services.md"),
    ("star", "data-training/notes/upstream-features.md"),
}
# 正文里的其他写法
EXTRA_ALIASES = {"dcn-v2": ["DCN V2"]}

PROTECTED = re.compile(
    r"(`[^`]*`)"                        # 行内代码
    r"|(\$[^$]+\$)"                     # 行内公式
    r"|(\[[^\]]*\]\([^)]*\))"           # [文字](地址)
    r"|(\[[^\]]*\]\[[^\]]*\])"          # [文字][引用]
    r"|(<[^>]+>)"                       # HTML 标签和组件
)
LINK_TEXT = re.compile(r"^\[([^\]]*)\]")


def front_matter(text):
    if not text.startswith("---\n"):
        return {}, 0
    end = text.index("\n---\n", 4)
    meta = {}
    for line in text[4:end].split("\n"):
        m = re.match(r"^([a-z]+):\s*(.*)$", line)
        if m:
            meta[m.group(1)] = m.group(2).strip()
    return meta, end + 5


def load_cards():
    cards = []
    for name in sorted(os.listdir(CARDS)):
        if not name.endswith(".md") or name == "index.md":
            continue
        meta, _ = front_matter(open(os.path.join(CARDS, name), encoding="utf-8").read())
        if meta.get("card") != "true":
            continue
        slug = name[:-3]
        raw = meta.get("aliases", "").strip("[]")
        aliases = [a.strip().strip("'\"") for a in raw.split(",") if a.strip()] or [meta.get("title", slug)]
        aliases += EXTRA_ALIASES.get(slug, [])
        cards.append((slug, sorted(set(aliases), key=len, reverse=True)))
    return cards


def alias_pattern(aliases):
    body = "|".join(re.escape(a) for a in aliases)
    # 前后不能紧挨字母、数字、连字符等，避免匹配到 ES-DFM 里的 DFM、STAR+ 里的 STAR、TransAct V2 里的 TransAct
    return re.compile(r"(?<![A-Za-z0-9\-&])(" + body + r")(?![A-Za-z0-9\-&+²])(?! ?V\d)")


def link_line(line, pattern, aliases, target):
    """在一行里找第一次出现并加链接。返回新行，没找到返回 None。"""
    out, pos = [], 0
    for m in PROTECTED.finditer(line):
        plain = line[pos:m.start()]
        hit = pattern.search(plain)
        if hit:
            out.append(plain[:hit.start()] + f"[{hit.group(1)}]({target})" + plain[hit.end():])
            return "".join(out) + line[m.start():]
        out.append(plain)
        seg = m.group(0)
        is_link = m.group(3) or m.group(4)
        if is_link:
            text = LINK_TEXT.match(seg).group(1)
            if text.strip() in aliases and "cards/" not in seg:
                out.append(f"[{text}]({target})")
                return "".join(out) + line[m.end():]
        out.append(seg)
        pos = m.end()
    plain = line[pos:]
    hit = pattern.search(plain)
    if hit:
        out.append(plain[:hit.start()] + f"[{hit.group(1)}]({target})" + plain[hit.end():])
        return "".join(out)
    return None


def process(path, rel, cards, dry):
    text = open(path, encoding="utf-8").read()
    _, start = front_matter(text)
    head, lines = text[:start], text[start:].split("\n")
    is_card = rel.startswith("cards/")
    changes = []
    for slug, aliases in cards:
        if is_card and rel == f"cards/{slug}.md":
            continue
        if (slug, rel) in SKIP_ALIAS:
            continue
        target = os.path.relpath(os.path.join(CARDS, slug + ".md"), os.path.dirname(path)).replace(os.sep, "/")
        if not target.startswith("."):
            target = "./" + target
        if f"cards/{slug}.md" in text or (is_card and f"](./{slug}.md" in "\n".join(lines)):
            continue
        pattern = alias_pattern(aliases)
        in_code = in_math = False
        for i, line in enumerate(lines):
            s = line.strip()
            if s.startswith("```"):
                in_code = not in_code
                continue
            if s == "$$":
                in_math = not in_math
                continue
            if in_code or in_math:
                continue
            if s.startswith("## 参考"):
                break
            if s.startswith(("#", ":::", "![", "*图")):
                continue
            new = link_line(line, pattern, aliases, target)
            if new is not None:
                lines[i] = new
                changes.append((slug, i + 1))
                break
    if changes and not dry:
        open(path, "w", encoding="utf-8").write(head + "\n".join(lines))
    return changes


def main():
    dry = "--dry-run" in sys.argv
    # --only-pages：只处理章节和延伸专题，不动卡片本身
    only_pages = "--only-pages" in sys.argv
    cards = load_cards()
    total = 0
    for base, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d not in (".vitepress", "images", "public")]
        for name in sorted(files):
            if not name.endswith(".md"):
                continue
            path = os.path.join(base, name)
            rel = os.path.relpath(path, ROOT).replace(os.sep, "/")
            if rel in SKIP_PAGES or (only_pages and rel.startswith("cards/")):
                continue
            changes = process(path, rel, cards, dry)
            if changes:
                total += len(changes)
                print(f"{rel}: " + "、".join(slug for slug, _ in changes))
    print(f"{'将要' if dry else '已经'}添加 {total} 处链接，卡片 {len(cards)} 张。")


if __name__ == "__main__":
    main()
