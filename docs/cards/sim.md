---
title: SIM
card: true
kind: model
group: 行为序列
org: 阿里
year: 2020
venue: CIKM 2020
paper: https://arxiv.org/abs/2006.05639
summary: 先按候选从上万条行为里检索出相关的几百条，再对它们做精确的注意力。
aliases: [SIM]
prev: [mimn]
---

# SIM

SIM（Search-based Interest Model）是阿里在 2020 年公开的长序列点击率模型，应用于展示广告和手淘首页的“猜你喜欢”。它把长序列建模拆成两级检索：通用搜索单元（General Search Unit，GSU）按候选从全部历史里选出相关的子序列，精确搜索单元（Exact Search Unit，ESU）对子序列做注意力。这种“先粗后精”的两阶段结构后来被多个工作沿用，见[两阶段检索](../ranking/notes/two-stage-retrieval.md)。

## 要解决的问题

[MIMN](./mimn.md) 能处理到 1000 条行为。SIM 论文指出，序列再增加十倍以上（约 1 万）时，MIMN 难以针对具体候选抓住兴趣，原因是把全部历史编码进固定大小的记忆矩阵，记忆里混入大量噪声，而且 MIMN 丢掉了候选的信息。[DIN](./din.md) 的目标注意力能利用候选，但计算和存储在超长序列上不可接受。论文引用的数据是，淘宝 23% 的用户在 5 个月内点击过超过 1000 件商品。

## 结构

![SIM 的两阶段结构](./images/sim/sim_model_2.png)
*图：SIM 的两阶段结构。左侧是 soft search 的训练，中间是 GSU 的两种检索方式，右侧是 ESU。来源：SIM 论文。*

GSU 给行为序列 $B=[b_1;\dots;b_T]$ 里每个行为打一个与候选的相关分 $r_i$，取分数最高的 $K$ 个，组成子序列 $B^*$。论文给了两种打分方式：

$$
r_i=\begin{cases}\mathrm{Sign}(C_i=C_a) & \text{hard-search}\\ (W_b\mathbf{e}_i)\odot(W_a\mathbf{e}_a)^T & \text{soft-search}\end{cases}
$$

| 符号 | 含义 |
|---|---|
| $C_a,C_i$ | 候选与第 $i$ 个行为的类目 |
| $\mathbf{e}_a,\mathbf{e}_i$ | 候选与第 $i$ 个行为的 Embedding |
| $W_a,W_b$ | soft-search 的投影参数 |

hard-search 没有参数，只留下与候选同类目的行为。soft-search 用 Embedding 做最大内积检索（MIPS），用亚线性的 ALSH 算法在上万条里取 top-K。

ESU 对 $B^*$ 做多头注意力。每个行为的表示是它的 Embedding 与它和候选的时间间隔 Embedding 的拼接，$\mathbf{z}_j=\mathrm{concat}(\mathbf{e}^*_j,\mathbf{e}^t_j)$。第 $i$ 个头 $\mathrm{att}^i=\mathrm{Softmax}(W_{bi}\mathbf{z}_b\odot W_{ai}\mathbf{e}_a)$，输出 $\mathrm{head}_i=\mathrm{att}^i\mathbf{z}_b$，拼接各头得到长期兴趣 $U_{lt}$，与其他特征一起进入 MLP。论文说 ESU 也可以直接用 DIN 或 [DIEN](./dien.md)。

两级联合训练，总损失为 $Loss=\alpha Loss_{GSU}+\beta Loss_{ESU}$，都是交叉熵。soft-search 时 $\alpha=\beta=1$，hard-search 无参数，$\alpha=0$。

::: details 深入：soft-search 为什么要单独训练
长期行为与短期行为的分布不同，用短期兴趣模型学到的参数做长期检索，会误导检索。所以 soft-search 的参数用长期行为上的辅助 CTR 任务训练：用 $U_r=\sum_i r_i\mathbf{e}_i$ 与候选 Embedding 拼接送入 MLP。GSU 与 ESU 共享 Embedding，top-K 用最新的参数生成。行为长到无法整段输入时，随机采样子序列。
:::

::: details 深入：hard-search 与用户行为树
线上部署的是 hard-search。原因是论文观察到 soft 取出的 top-K 与 hard 很相似，电商里同类目的商品大多相近；统计 100 万样本、10 万用户，hard 留下的行为覆盖了 soft 的 75%。soft 的离线 AUC 略高，但需要在线做最近邻检索，成本更大。

索引叫用户行为树（User Behavior Tree，UBT），是两级的 Key-Key-Value 结构：第一级是用户 ID，第二级是类目 ID，值是该类目下的行为。它是分布式系统，规模达 22TB，离线构建、每天更新，在线查询的耗时可以忽略。线上每个候选的类目对应一次查询，一次请求里数百个候选通常涉及不到 20 个类目，每个类目的子序列截断到 200 条。
:::

::: details 深入：用 $d_{category}$ 检查提升来自哪里
论文定义了指标 $d_{category}$：一个点击样本距离用户上一次点击同类目商品的天数，没有则记为 −1。对线上点击样本统计，SIM 的平均值是 13.3，DIEN 是 11.2；有过同类行为的比例 $p(d>-1)$，SIM 0.94，DIEN 0.91。短期部分（14 天以内）两者几乎没有差别。作者据此认为 SIM 的提升来自对长期兴趣的利用。
:::

## 公开的数字

- **数据。** 工业数据是阿里展示广告：2.9 亿用户、6 亿广告、12.2 billion 样本。训练 49 天，测试后一天。长期行为取前 180 天，短期取前 14 天；超过 30% 的样本序列长度超过 10000，最长 54000，原文称是 MIMN 的 54 倍。另有 Amazon Books 和 Taobao 公开数据。
- **配置。** Adam，学习率 0.001 起指数衰减，MLP 200、80、2，Embedding 4 维。
- **离线。** 工业数据 AUC：DIEN 0.6452，MIMN 0.6541，SIM(hard) 0.6604，SIM(soft) 0.6625，带时间间隔的 SIM(hard) 0.6624。Taobao 公开数据 AUC：DIN 0.9214，MIMN 0.9278，SIM(soft) 0.9416，加时间间隔 0.9501。消融里只保留第一阶段、对检索结果做平均池化时，Taobao 上 hard 为 0.9330、soft 为 0.9357，完整的 SIM 为 0.9332 和 0.9416；Amazon 上分别是 0.7365、0.7342 和 0.7413、0.7510。
- **线上。** 2020 年 1 月 7 日到 2 月 7 日，手淘首页“猜你喜欢”，对照是 MIMN（当时的线上模型）：CTR +7.1%，RPM +4.4%。摘要称自 2019 年起部署。
- **成本。** 时延要求 30ms 以内。序列超过一万条时，时延只比截断到 1000 的 MIMN 多 5ms。

## 局限与后续

- **两阶段不一致。** 后来的 [ETA](./eta.md) 指出，SIM 的检索依据（类目或预训练 Embedding）与主模型不一致，预训练 Embedding 还会过时。[TWIN 与 TWIN V2](./twin.md) 进一步指出 GSU 与 ESU 的相关性度量不一致。
- **检索共用一套公式。** 作者自述搜索单元对所有用户共用同一公式和参数，未来想做按用户个性化的模型。
