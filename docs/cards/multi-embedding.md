---
title: Multi-Embedding
card: true
kind: model
group: 特征与训练
org: 腾讯
year: 2023
venue: ICML 2024
paper: https://arxiv.org/abs/2310.04400
summary: 放大 embedding 时不加维度，改为增加独立的 embedding 集合，每个集合配独立的交互模块，缓解 embedding collapse。
aliases: [Multi-Embedding, 多套 Embedding]
prev: []
---

# Multi-Embedding

Multi-Embedding（ME）来自论文 On the Embedding Collapse when Scaling up Recommendation Models，清华与腾讯合作，2023 年 10 月公开，发表于 ICML 2024。论文发现，把推荐模型的 embedding 维度加大，效果不涨甚至下降，原因是学到的 embedding 矩阵近似低秩，称为 embedding collapse。ME 的做法是增加独立 embedding 集合的数量，每个集合有自己的特征交互模块。腾讯广告线上的 pCTR 模型已采用这种范式，线上情况在另一篇论文 arXiv 2403.00793 里。

## 要解决的问题

主流推荐模型的 embedding 维度常取 10 左右。论文称在 Criteo 上的 DCNv2 基线里，embedding 占参数的 92% 以上，把 cross 层数或 MLP 层数加倍则没有收益，所以放大的对象只能是 embedding。但是加大维度并不起作用（图 1a）。对学到的 embedding 矩阵做奇异值分解，多数奇异值很小，矩阵只占据低维子空间。腾讯广告那篇论文提到，线上生产模型 99.99% 以上的参数是特征 embedding，把维度从 64 加到 192 也没有明显收益。

## 结构

论文先做了分析。它定义信息丰度 $\mathrm{IA}(\mathbf{E})=\lVert\boldsymbol\sigma\rVert_1/\lVert\boldsymbol\sigma\rVert_\infty$，即奇异值之和除以最大奇异值，学到的矩阵 IA 很低。论文提出两点结论。第一，特征交互导致 collapse：基数很小的 field（如性别）的 embedding 只能张成很低维的空间，与它交互的其他 field 也被拖向低维。第二，反过来把交互压制掉也不行：给 DCNv2 的投影矩阵加正则后 IA 变高，但模型过拟合，AUC 不随规模提升；不做显式二阶交互的 DNN 也是如此。所以要在保留交互的前提下减轻 collapse。

![单 embedding 与多 embedding 的结构对比](./images/multi-embedding/me_arch_final.png)
*图：左为单 embedding，右为多 embedding，每个集合有独立的特征交互。来源：Multi-Embedding 论文。*

$$
\mathbf{e}_i^{(m)}=\big(\mathbf{E}_i^{(m)}\big)^{\!\top}\mathbf{1}_{x_i},\quad h^{(m)}=I^{(m)}\big(\mathbf{e}_1^{(m)},\dots,\mathbf{e}_N^{(m)}\big),\quad h=\frac1M\sum_{m=1}^{M}h^{(m)},\quad \hat y=F(h)
$$

| 符号 | 含义 |
|---|---|
| $\mathbf{E}_i^{(m)}$ | 第 $i$ 个 field 在第 $m$ 套 embedding 里的表 |
| $I^{(m)}$ | 第 $m$ 套专用的特征交互模块 |
| $M$ | embedding 集合的数量 |
| $F$ | 汇总之后的预测部分，如 MLP |

每套 embedding 只与自己的交互模块配合，输出取平均。要求交互模块里有非线性，否则多套 embedding 等价于一套，这一点论文在附录里证明。对于只有线性交互的模型（如 DNN、IPNN），论文在交互之后加一个非线性投影，并相应少一层后处理 MLP 以对齐参数量。

::: details 深入：为什么交互模块要分开
论文用两个变体验证：所有 embedding 集合共用同一个交互模块，或对各集合的投影矩阵加相似约束。两者的扩展性和集合之间的多样性都比完全分开的 ME 差。多样性用集合间的主角余弦衡量，$\mathrm{div}=1-\frac1K\lVert\cos\boldsymbol\phi\rVert_1$，值大说明各集合张成的空间不重叠，合起来的信息丰度更高。图 9 里，ME 中 sub-embedding 的 IA 受交互对象影响的相关系数为 0.52，单 embedding 为 0.68。
:::

::: details 深入：线上的异构专家与多张表
线上的做法比论文里的统一结构更灵活。腾讯广告把它叫作 Heterogeneous Mixture-of-Experts with Multi-Embedding：专家是不同种类的交互模块（GwPFM、IPNN、DCN V2、FlatDNN），每个专家带一个门控，几张 embedding 表由一个或几个专家共用。例如朋友圈 pCTR 模型由 GwPFM、IPNN 和 FlatDNN 三个专家与两张表组成，GwPFM 与 FlatDNN 共用第一张表，IPNN 用第二张。这与 DHEN 只用一张共享表不同。GwPFM 是 [FFM](./fm.md) 的简化变体，FFM 本身也可看作每个特征有多个 embedding。
:::

## 公开的数字

- **数据。** Criteo（4580 万样本，39 个 field）和 Avazu（4040 万样本，22 个 field），随机按 8:1:1 划分。
- **配置。** 基础 embedding 为 10 维，NFwFM 为 50 维，比较 1、2、3、4、10 倍规模，每个实验重复 3 次取平均，Adam，batch 2048，学习率 0.001，单张 RTX 3090。
- **离线。** 测试 AUC，单 embedding（SE）从基础规模放大到 10 倍：Criteo 上 DNN 从 0.81228 降到 0.81142，xDeepFM 从 0.81217 降到 0.81116，[DCN-V2](./dcn-v2.md) 仅从 0.81339 升到 0.81357。多 embedding 的 DCN-V2 在 2 到 10 倍规模为 0.81348、0.81361、0.81382、0.81385，最优总是出现在最大规模。DCNv2 和 NFwFM 在 10 倍规模比单 embedding 多 0.00099（Criteo）和 0.00223（Avazu）。所有模型和数据集平均，最大规模的 ME 比基线高 0.00110 AUC，作者认为这个量级在领域内是显著的。<Badge type="info" text="仅离线" />
- **线上。** 2023 年 1 月的 A/B 之后，ME 在腾讯广告平台上线。微信朋友圈点击预测模型从单 embedding 换成上述异构专家加多表结构，GMV 提升 3.9%，论文称每年带来数亿美元收入。对照组是原单 embedding 模型，两篇论文都没有给出流量比例和实验周期。腾讯广告那篇论文称几乎所有 pCTR 模型都采用了这种范式。
- **成本。** 论文说 ME 不引入明显的计算资源或超参数，没有给出时延和 FLOPs。

## 局限与后续

论文的分析与离线实验都在 Criteo、Avazu 两个公开数据集上，线上细节来自腾讯广告的整体介绍。数据量也会影响 collapse，论文在子集实验里发现，多数情形下信息丰度并不随数据增多而上升，说明主要原因仍是交互机制。同一团队把这个思路延伸到多任务，给不同任务各配 embedding，见 [STEM](./stem.md)。embedding 维度怎么取，见[embedding 维度](../ranking/notes/embedding-dimension.md)。
