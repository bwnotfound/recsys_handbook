---
title: ETA
card: true
kind: model
group: 行为序列
org: 阿里
year: 2021
venue: arXiv
paper: https://arxiv.org/abs/2108.04468
summary: 用 SimHash 指纹和汉明距离在 CTR 模型自己的 Embedding 上检索长序列，使检索与主模型端到端一致。
aliases: [ETA]
prev: [sim]
---

# ETA

ETA（End-to-end Target Attention）是阿里团队在 2021 年提出的长序列点击率模型。它保留 [SIM](./sim.md) 的两阶段形式，把第一阶段的检索换成 SimHash 加汉明距离，直接作用在 CTR 模型当前的 Embedding 上，不再需要预训练和离线倒排索引。论文称这是最早以端到端方式把长期行为序列放进 CTR 模型的工作。

## 要解决的问题

SIM 和 UBR4CTR 的第一阶段用辅助任务检索 top-k，第二阶段再对 k 个行为做目标注意力。论文认为检索用的信息与主模型 “divergent or outdated”：SIM(hard) 和 UBR4CTR 用类目等属性选行为，与 CTR 目标不一致；SIM(soft) 用预训练 Embedding 建离线倒排索引，而 CTR 模型多是在线学习，Embedding 持续更新，索引里的向量会过时。

直接用 CTR 模型自己的 Embedding 做内积检索，复杂度是 $O(L\cdot B\cdot d)$，$L$ 是序列长度，$B$ 是一次请求里的候选数，$d$ 是 Embedding 维度。论文给的在线量级是 $B$ 约 1000，$d$ 约 128，无法上线。

## 结构

模型输入是长期行为 $H_{lu}$、短期行为 $H_{su}$、用户画像、目标物品和上下文。各部分分别变成隐向量后拼接，经 MLP 和 sigmoid 输出点击概率，损失是交叉熵。短期行为直接做多头目标注意力。长期行为经过长期兴趣抽取单元：

1. 对每个行为的 Embedding $\mathbf{e}_i$ 和目标的 $\mathbf{e}_t$ 做 SimHash，得到整数指纹 $\mathbf{h}_i,\mathbf{h}_t$。
2. 计算汉明距离，取距离最小的 $k$ 个行为（原文写成 “largest”，按上下文应为最小，疑为笔误）。
3. 对这 $k$ 个行为的原始 Embedding 做多头目标注意力，得到长期兴趣向量。

$$
\mathrm{LTI}(\mathbf{E}_t,\mathbf{E}_s)=\mathrm{TA}(\mathbf{E}_t,\mathbf{E}_s'),\qquad \mathbf{e}_i\in\mathrm{topk}\big(\mathrm{HammingDistance}(\mathbf{h}_i,\mathbf{h}_t)\big)
$$

| 符号 | 含义 |
|---|---|
| $\mathbf{E}_s$ | 长期行为的 Embedding 矩阵，$L\times d$ |
| $\mathbf{E}_s'$ | 选出的 $k$ 行，$k\times d$ |
| $\mathrm{TA}$ | 多头目标注意力，目标作 Q，行为作 K 和 V |

检索不产生梯度。SimHash 的随机矩阵 $H\in\mathbb{R}^{d\times m}$ 在训练开始时随机生成并固定，Embedding 一更新，指纹随之更新，检索始终用最新的 Embedding。梯度只通过被选中的 $k$ 个行为的原始 Embedding 回传。

::: details 深入：SimHash 与汉明距离
SimHash 是一种局部敏感哈希。对 $d$ 维向量 $\mathbf{e}$ 乘固定随机矩阵 $H$ 的第 $i$ 列，投影大于 0 则第 $i$ 位为 1，否则为 0。$m$ 列得到 $m$ 位指纹。相近的向量大概率得到相同的位，所以内积相似度可以用汉明距离代替。随机矩阵的取值只需要围绕 0 分布，对具体选择不敏感，实现与 Reformer 相同。

两个 $m$ 位整数做异或再数 1 的个数就是汉明距离，视为 $O(1)$，检索总复杂度降到 $O(L\cdot B)$。指纹可以存成整数，随 Embedding 表一起保存，推理时只是查表。
:::

::: details 深入：几种检索方式的比较
论文表 2 的取值是 $L=1024$、$B=1024$、$d=128$、$m=4$、$M=300$（$M$ 为每个用户属性倒排索引的大小）。

| 检索输入 | 方法 | 与 CTR 目标的差距 | 复杂度 |
|---|---|---|---|
| 属性 | 离线倒排（SIM hard、UBR4CTR） | 大 | $O(B\log M)$ |
| 预训练 Embedding | 离线倒排加欧氏距离（SIM soft） | 中 | $O(B\cdot M\cdot d)$ |
| SimHash 指纹 | 汉明距离（ETA） | 小 | $O(B\cdot L\cdot m)$ |
| CTR 模型 Embedding | 内积 | 无 | $O(B\cdot L\cdot d)$，无法上线 |

指纹位数越长，AUC 越高，超过 Embedding 维度的 2 倍后收益很小（图 3）。表 2 写 $m=4$，与图 3 以 Embedding 大小的倍数标位长的写法对不上，指纹实际位数论文没有给出。
:::

## 公开的数字

- **数据。** Taobao 公开数据（98.8 万用户，每用户约 101 次交互，短期 16 条、长期 256 条）。工业数据来自阿里的一个电商 App，论文没有写具体业务：4 亿用户、7 亿商品、1420 亿样本，平均序列长度 938，含曝光未点击的真实负样本，短期 48 条、长期 1024 条，$k=48$。训练用最近两周，测试用次日。论文说工业数据将公开。
- **离线。** Taobao 上 AUC：[DIN](./din.md) 0.8626，SIM(hard) 0.8675，带时间信息 0.8708，ETA 0.8721，带时间信息 0.8746。工业数据上 AUC 与推理时间：DIN 0.7279 / 11ms，DIN 加长序列平均池化 0.7311 / 14ms，SIM(hard) 0.7327 / 21ms，ETA 0.7361 / 19ms，UBR4CTR 0.7318 / 41ms。
- **消融。** 工业数据上，对 1024 条全长做目标注意力是 0.7371 / 35ms，ETA 少约 0.1% AUC，推理时间少 46%。把 SimHash 换成内积检索是 0.7368 / 32ms，AUC 多 0.07%，时间多 68%。长度取 256、512、2048 时 AUC 为 0.7339、0.7348、0.7394，时间为 14、16、23ms。
- **线上。** 对照是没有长期序列的 DIN 类方法，指标为 CLICK 和 CTR。SIM(hard) 加时间信息：CTR +4.53%，GMV +6.6%，推理 21ms。ETA 加时间信息：CTR +6.33%，GMV +9.7%，推理 19ms。ETA 相对 SIM 多出的 1.8% CTR 和 3.1% GMV 是两者之差（百分点）。论文称已服务主流量，A/B 的流量比例和时长没有给出。

## 局限与后续

- **损失。** 论文承认 top-k 检索比对全长直接做注意力少一点 AUC，序列越长推理越慢，需要按时延选长度。
- **检索与注意力仍然是两套计算。** 后来的 [TWIN 与 TWIN V2](./twin.md) 评价说，ETA 与 [SDIM](./sdim.md) 虽然端到端、两阶段共享 Embedding，但检索的网络结构和参数与 ESU 仍不一致，并让两阶段使用同一套目标注意力。
