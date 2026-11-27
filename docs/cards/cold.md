---
title: COLD
card: true
kind: model
group: 上下游
org: 阿里
year: 2020
venue: DLP-KDD 2020
paper: https://arxiv.org/abs/2007.16122
summary: 粗排用带交叉特征的深度网络，用 SE block 选特征组控制算力，配合 GPU 与在线学习。
aliases: [COLD]
prev: []
---

# COLD

COLD（Computing power cost-aware Online and Lightweight Deep pre-ranking system）是阿里展示广告在 2020 年 7 月公开的粗排系统，DLP-KDD 2020 论文。它把粗排看成模型与算力的联合设计，允许使用带用户与广告交叉特征的深度网络，用 SE block 选出特征组来控制算力，并用并行、列式计算、float16 等工程手段降低耗时。论文把它称为粗排的第四代，自 2019 年起在阿里展示广告的几乎所有产品上服务主流量。

## 要解决的问题

阿里展示广告里，进入粗排的候选约一万个，粗排选出几百个交给精排，延迟限制在 10 到 20 毫秒。长期以来粗排被看作精排的简化版，做法是限制模型结构来省算力。论文把粗排分为四代：按广告统计的近期点击率，LR，向量内积的 DNN（用户向量与广告向量离线算好，线上只做内积），以及 COLD。

向量内积 DNN 有三个问题。表达能力受限于内积形式，不能使用交叉特征。用户和广告向量要枚举全部用户和广告离线预计算，对上亿用户和千万广告要几小时，难以适应分布变化，比如双 11。两套向量索引每天要同时切换，两套索引存在不同的在线系统里，切换延迟也会损害效果。论文认为根源是前三代都把算力当成固定约束，模型设计与算力优化互相脱节。

## 结构

模型沿用线上精排早期版本的 GwEN（即 [DIN](./din.md) 论文里的 baseModel）：各特征组的 Embedding 拼接后输入全连接网络，包括交叉特征。实验里的网络是 $D_{in}\times1024\times512\times256\times128\times64\times2$ 的七层结构，Embedding 16 维。特征组经 SE block 加权并选出 top-K 组，再拼接送入网络，输出点击率。训练与服务都在线，由 GPU（T4）打分，不再预计算向量。

![粗排四代模型](./images/cold/4g.svg)
*图：粗排的四代模型，最右为 COLD，用 SE block 对用户、广告、交叉特征分组加权。来源：COLD 论文。*

::: details 深入：用 SE block 选特征组
设有 $M$ 个特征组，Embedding 为 $e_i$。SE block 给每个特征组一个重要性权重：

$$
\boldsymbol s=\sigma\big(\boldsymbol W[e_1,\dots,e_M]+b\big),\qquad v_i=s_i\cdot e_i
$$

$\boldsymbol s\in\mathbb R^M$，$v_i$ 是加权后的 Embedding。训练后按 $\boldsymbol s$ 排序，取权重最高的 $K$ 组，离线测量 GAUC、QPS 和 RT，试几个 $K$，在满足系统约束的前提下选 GAUC 最好的版本。算力成本由此变成可以调的量。论文说剪枝、NAS 也可用，没有试。
:::

::: details 深入：float16 与 linear-log 算子
T4 上 float16 矩阵乘的理论峰值是 float32 的 8 倍，但部分特征组做 sum pooling，输入值可能超出 float16 的范围。BN 的滑动方差也可能很大，需要混合精度。COLD 改用无参数的归一化：直接取对数不能处理负数，且在 0 附近发散，所以设计了分段函数

$$
\mathrm{linear\_log}(x)=\begin{cases}-\log(-x)-1,&x<-1\\ x,&-1\le x\le 1\\ \log(x)+1,&x>1\end{cases}
$$

它放在网络第一层，处处一阶连续。论文称加上它后精度与原模型一致。float16 之后内核执行变快，瓶颈变成内核启动，再用 CUDA MPS 降低启动开销，吞吐翻倍。
:::

## 公开的数字

- **数据。** 阿里线上展示广告日志，训练样本 90 多亿。
- **配置。** 对照的向量内积模型的全连接层为 $200\times200\times10$，Embedding 同为 16 维，用相同的用户和广告特征，但没有交叉特征。离线与精排的一致性用 top-k 召回率衡量，对照精排为 [DIEN](./dien.md)，论文没有给出 $k$ 与 $m$ 的取值。
- **离线。** GAUC/召回率：向量内积 DNN 0.6232/88%，COLD 0.6391/96%，DIEN 0.6511/100%。COLD 变体的 GAUC/QPS：无交叉特征 0.6281/6860，线上用的部分交叉特征版 0.6391/6700，全部特征 0.6467/2570。
- **线上。** 对照组是线上的向量内积 DNN。平日 CTR +6.1%，RPM +6.5%；双 11 期间 CTR +9.1%，RPM +10.8%。流量比例论文没有给出。
- **成本。** QPS/RT：向量内积 DNN（CPU）60000+/2ms，COLD（T4）6700/9.3ms，DIEN（T4）629/16.9ms。GPU 精度：float32 2800，float16 3400，float16 加 MPS 6700。做一次可靠的 A/B 实验从几天降到几小时。

## 局限与后续

作者自述特征组数量是靠几次启发式尝试定下来的，产品版本是人工凭经验选的折中，没有自动搜索。粗排的训练样本只来自曝光，样本选择偏差论文没有处理。

COLD 常作为后续粗排工作的基线。[FSCD](./fscd.md)、AutoFAS 把特征与结构的选择自动化，并用精排分数做蒸馏，美团的搜索粗排还补采未曝光的负样本。这些做法见[粗排与全链路一致性](../pipeline/pre-ranking.md)。
