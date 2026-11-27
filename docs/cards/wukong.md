---
title: Wukong
card: true
kind: model
group: 主干与规模
org: Meta
year: 2024
venue: ICML 2024
paper: https://arxiv.org/abs/2403.02545
summary: 用堆叠的因子分解机块和线性压缩块捕捉任意阶特征交互，并通过加深加宽建立推荐模型的 scaling law。
aliases: [Wukong]
prev: [fm, dcn-v2]
---

# Wukong

Wukong 是 Meta 在 2024 年 3 月公开的特征交叉主干，论文标题为 Towards a Scaling Law for Large-Scale Recommendation。它沿着 [FM](./fm.md) 的路线，把因子分解机一层层堆叠，使第 $i$ 层覆盖 1 到 $2^i$ 阶的交互，再靠加深、加宽放大模型。它在 146B 样本的内部数据集上报告了跨两个数量级计算量的缩放，没有线上结果。

## 要解决的问题

此前放大推荐模型主要靠“稀疏扩展”，即加大 Embedding 表的行数和维度，参数已到万亿，绝大部分是 Embedding。原文指出两点缺陷：它不能增强模型捕捉越来越多特征之间复杂交互的能力；新一代加速器的提升在算力上，Embedding 查表用不上，基础设施成本高、利用率低。

作者想放大交互部分（“稠密扩展”），但现有模型做不到：DLRM 抓不到高阶交互；[DCN-V2](./dcn-v2.md) 和 AutoInt+ 放大后收益递减；即使加了残差、LayerNorm 和梯度裁剪，放大后训练仍不稳定。

## 结构

输入的类别特征和稠密特征先过 Embedding 层，统一成维度为 $d$ 的 Embedding。重要特征生成多个，不重要的用更小维度，分组拼接后经 MLP 变成 $d$ 维；稠密特征经 MLP 映射到同样维度。得到 $X_0\in\mathbb R^{n\times d}$，每个 Embedding 当作整体，而不是展平成 $nd$ 维。

交互堆叠由 $l$ 个相同的层组成，每层并行一个 FMB 和一个 LCB，输出拼接后加残差，再做 LayerNorm：

$$
X_{i+1}=\mathrm{LN}\big(\mathrm{concat}(\mathrm{FMB}_i(X_i),\mathrm{LCB}_i(X_i))+X_i\big)
$$

| 符号 | 含义 |
|---|---|
| $X_i$ | 第 $i$ 层输入，$n_i$ 个 $d$ 维 Embedding |
| FMB | 因子分解机块，抓交互 |
| LCB | 线性压缩块，只重组、不提高阶数 |

第一层输入和输出的 Embedding 数通常不同，此时残差也要线性压缩到同样形状。堆叠之后接一个 MLP 输出预测。论文没有专门写损失，评估指标是 AUC 与 LogLoss。

::: details 深入：FMB 与 LCB 如何覆盖任意阶
FMB 对输入做两两点积，基础版 $\mathrm{FM}(X)=XX^\top$，展平、LayerNorm 后过 MLP，变换成 $n_F$ 个新的 $d$ 维 Embedding：$\mathrm{FMB}(X)=\mathrm{reshape}(\mathrm{MLP}(\mathrm{LN}(\mathrm{flatten}(\mathrm{FM}(X)))))$。LCB 是 $W_LX_i$，$W_L\in\mathbb R^{n_L\times n_i}$，直接传递低阶信息。若第 $i$ 层输入含 1 到 $2^{i-1}$ 阶，FM 把 $o_1$ 阶和 $o_2$ 阶的项组合成 $o_1+o_2$ 阶，输出便含 1 到 $2^i$ 阶，类似二进制幂运算。MLP 在这里不负责学交互，只把交互结果变回 Embedding 给下一层用。
:::

::: details 深入：低秩 FM 与金字塔
点积矩阵的计算和存储随 Embedding 数平方增长，几千个特征时不可行。论文利用点积矩阵低秩的性质，先把 $n$ 个 Embedding 压缩到 $k$ 个，复杂度降为 $O(nkd)$，投影矩阵还可以由输入经 MLP 生成。这一节的公式在 arXiv 页面源里是残缺的，具体写法没有核到。LCB 同时让每层的 Embedding 数收窄，形成金字塔。把这些做法移植到 AutoInt+ 上，逐位 MLP 代替 FFN 做 V 投影，LogLoss 改善 0.34%；放大后的 AutoInt+ 比 Wukong 差 0.08%，且多 90% 的 FLOPs。
:::

## 公开的数字

- **数据。** 内部数据集 1460 亿样本、720 个特征，两个任务（点击一类的兴趣、点赞关注一类的转化）；公开数据集六个，Criteo Terabyte 约 40 亿样本。
- **配置。** 内部实验的 Embedding 维度 160，Embedding 表固定 627B 参数，全局批 262,144，128 或 256 张 H100，在线训练。每层的 $n_F,n_L,k$ 取值论文放在附录里。
- **离线。** 公开数据集上六个 AUC 均为最高，Criteo 上 AUC .8106、LogLoss .1225，DCNv2 为 .8096、.1227。内部数据集上，相对基础 DLRM 的 LogLoss 改善，Wukong 在各复杂度水平都高出基线 0.2% 以上，约每 4 倍复杂度改善 0.1%，跨两个数量级、超过 100 GFLOP/example，参数到 6370 亿以上。最强的基线 DCNv2 需要 40 倍复杂度才能追上。
- **基线放大的表现。** DLRM 在 31 GFLOP/example 后、FinalMLP 在 36 GFLOP/example 后饱和；AutoInt+、DCNv2 训练不稳；[MaskNet](./masknet.md) 内存溢出。
- **线上。** 论文只报告离线指标，称线上验证过但没有给数字。 <Badge type="info" text="仅离线" />

## 局限与后续

作者承认没有测到缩放的真正极限，也没有解释它与同样是堆叠点积结构的 Transformer 的关系，服务放大后的模型是挑战，设想用蒸馏。后来 [RankMixer](./rankmixer.md) 的对比表里，Wukong 以 1.22 亿参数、442 G FLOPs 得到完播 AUC +0.29%，同规模的 RankMixer 是 +0.64%、233 G。Meta 之后的 [Kunlun](./kunlun.md) 也属于这条主干与规模的线。各家的缩放曲线对照见[各家的 scaling 曲线对照](../ranking/notes/scaling-curves.md)。
