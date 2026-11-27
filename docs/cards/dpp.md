---
title: DPP
card: true
kind: model
group: 上下游
org: Hulu
year: 2017
venue: NeurIPS 2018
paper: https://arxiv.org/abs/1709.05135
summary: 用行列式点过程在相关分与相似度矩阵上做贪心 MAP 推理，Cholesky 增量更新使其快到可实时重排。
aliases: [DPP]
prev: []
---

# DPP

Hulu 的 Laming Chen 等人在 2017 年把 Fast Greedy MAP Inference for Determinantal Point Process to Improve Recommendation Diversity 放到 arXiv，2018 年发表于 NeurIPS。行列式点过程（DPP）本是描述粒子排斥的概率模型，用来选“相关又互不相似”的子集很自然，但 MAP 推理代价高。这篇论文给出贪心 MAP 的精确快速实现，并推广到只要求窗口内多样的情形。它是重排里多样性做法的常用基线，位置见[重排与混排](../pipeline/re-ranking.md)。

## 要解决的问题

DPP 给子集 $Y$ 的概率正比于 $\det(L_Y)$，$L$ 是半正定核矩阵。行列式在向量相互接近时变小，所以相似的物品同时入选的概率低。找概率最高的子集（MAP）是 NP-hard。常用的贪心在已知实现里是 $O(M^4)$（$M$ 为候选数），有人用近似把它降到 $O(M^3)$，但损失精度。推荐场景还有第二个需求：物品以序列展示，用户一次只注意附近几条，远处的物品不必互相多样。

已有的多样性方法（MMR、MSD 等）只用两两不相似度，描述不了“一个物品是另外两个的线性组合”这类关系，而 DPP 在整个子集的特征空间里度量多样性。

## 结构

**核矩阵。** 输入三样东西：候选集、每个候选的相关分 $r_i\ge0$（来自现有排序模型）、物品相似度矩阵 $S$（半正定，取值 0 到 1）。核为 $L=\mathrm{Diag}(r)\,S\,\mathrm{Diag}(r)$，于是

$$
\log\det(L_R)=\sum_{i\in R}\log r_i^2+\log\det(S_R)
$$

第一项是相关性，第二项在所选物品的向量两两正交时最大，是多样性。原始 DPP 无法调节两者的权重，论文改为

$$
\log P(R)\propto\theta\sum_{i\in R}r_i+(1-\theta)\log\det(S_R)
$$

| 符号 | 含义 |
|---|---|
| $R$ | 推荐列表 |
| $r_i$ | 物品 $i$ 的相关分 |
| $S_R$ | $R$ 内物品的相似度子矩阵 |
| $\theta\in[0,1]$ | 相关与多样的权衡，$\theta=1$ 即纯按相关分排序 |

相似度要落在 0 到 1，否则 $f_i=-f_j$ 这对最相反的向量行列式也是 0。论文取 $S_{ij}=(1+\langle f_i,f_j\rangle)/2$，$f$ 是归一化的物品向量，这样 $S$ 仍是半正定的。

**贪心与 Cholesky 增量更新。** 每步选使 $\log\det$ 增量最大的物品。设已选集合的 $L_Y=VV^\top$ 为 Cholesky 分解，则对候选 $i$：

$$
V c_i^\top=L_{Y,i},\qquad d_i^2=L_{ii}-\|c_i\|^2,\qquad \det(L_{Y\cup\{i\}})=\det(L_Y)\,d_i^2
$$

所以贪心只需每步选 $d_i^2$ 最大的物品。选中 $j$ 后，其余候选增量更新：$e_i=(L_{ji}-\langle c_j,c_i\rangle)/d_j$，$c_i\leftarrow[c_i\ e_i]$，$d_i^2\leftarrow d_i^2-e_i^2$。第 $k$ 步每个候选只做长度 $k$ 的内积，选 $N$ 个物品共 $O(N^2M)$，无约束时 $O(M^3)$，额外空间 $O(NM)$。当 $d_j^2$ 小于一个很小的 $\varepsilon$ 时停止，避免除以接近 0 的 $d_j$。

::: details 深入：滑窗版本
只要求最近 $w-1$ 个已选物品与新物品多样，优化目标改成 $\log\det(L_{Y^w\cup\{i\}})-\log\det(L_{Y^w})$，$Y^w$ 是最近加入的 $w-1$ 个物品。已选数达到 $w$ 后，每加入一个新物品要删掉最早的一个，此时就地更新 $V$、$c_i$、$d_i$，每步 $O(wM)$，选 $N\ge w$ 个共 $O(wNM)$。更新公式的推导在论文补充材料里。窗口大小对应一屏能同时看到的条数。
:::

::: details 深入：相关分和相似度从哪里来
论文不学核。相关分取自现有模型的输出，相似度来自物品属性、交互关系或两者的混合。Netflix 与 Million Song 实验里 $S$ 由基于物品的协同过滤学出，Hulu 线上用每天训练的矩阵分解向量。多样性的好坏取决于 $S$ 的质量，这一部分论文没有改进。
:::

## 公开的数字

- **数据。** Netflix Prize（评分不低于 4 视为正例，436,674 用户、11,551 部电影、56,406,404 条）和 Million Song Dataset（播放次数大于 1 视为正例，213,949 用户、20,716 首歌、8,500,651 条）。每个用户留一个交互作测试，候选集是画像物品各自 50 个最相似物品的并集，中位数分别为 735 和 811。
- **配置。** 短序列推荐 $N=20$；长序列 $N=100$、窗口 $w=10$。实验在 2.2 GHz Intel Core i7、16 GB 的笔记本上用 Python 向量化实现。
- **离线。** 合成数据上本文的精确算法比 Schur 补加惰性求值的 Lazy 快约 100 倍，近似法约 3 倍，近似法的 log-probability 比损失约 0.2%。在同样的 MRR 范围下，DPP 的相关与多样权衡优于 MMR、MSD 和 Entropy；Cover 在 Netflix 上最好，在 Million Song 上最差。Netflix 上 DPP 平均 0.73 ms、99 分位 1.75 ms，MMR 平均 0.23 ms，Entropy 和 Cover 分别约 200 ms 与 120 ms。Netflix 上 $\theta$ 约 0.7 时 MRR 最高。<Badge type="info" text="仅离线" />
- **线上。** Hulu 电影推荐，4 周 A/B。对照组是随机 5% 用户，展示在线打分最高的 8 部电影；DPP 组为另 5% 用户，MMR 组为再 5% 用户。相对对照，观看影片数 DPP +1.33%、MMR +0.84%，观看时长 DPP +1.52%、MMR +0.86%。论文把场景只写作“movie recommender system”。

## 局限与后续

论文的未来方向是自动学习权衡参数 $\theta$，目前要靠调参。它只管单个列表内的多样，不是促进长尾的聚合多样性。核矩阵依赖外部的相似度，$S$ 不准则多样性不准。

后来有方法把序列当作时间序列，用滑窗奇异谱分解度量多样性来替代 DPP，见[重排与混排](../pipeline/re-ranking.md)。
