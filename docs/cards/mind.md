---
title: MIND
card: true
kind: model
group: 上下游
org: 阿里
year: 2019
venue: CIKM 2019
paper: https://arxiv.org/abs/1904.08030
summary: 用胶囊网络的动态路由把行为序列聚成多个兴趣向量，每个向量各自做近邻检索。
aliases: [MIND]
prev: [youtube-dnn]
---

# MIND

MIND（Multi-Interest Network with Dynamic routing）是阿里天猫团队在 2019 年提出的召回模型，发表于 CIKM 2019。它不再给用户一个向量，而是用胶囊网络的动态路由把行为序列聚成多个兴趣向量，线上每个向量各做一次近邻检索，再合并候选。论文称它已承接天猫首页的主要流量。它是多兴趣召回的原型，后面的 [KuaiFormer](./kuaiformer.md) 把多兴趣放进了 Transformer。

## 要解决的问题

天猫用户每天与上百件商品交互，商品分属多个类目。[YouTube DNN](./youtube-dnn.md) 把用户表示成一个向量，要表达大量不同的兴趣，维度必须很大。[DIN](./din.md) 用注意力让用户向量随候选变化，但要对每个候选重算，只能用在排序阶段。MIND 要的是一次算出多个用户向量，又能直接用于全库检索。

## 结构

输入有三组：用户画像、行为序列和标签物品。物品的多个 ID（商品、类目、品牌）查表后平均池化成一个物品向量。行为向量送入多兴趣提取层，得到 $K$ 个兴趣胶囊，与用户画像向量拼接后经若干层 ReLU，得到用户的 $K$ 个向量 $\mathbf V_u\in\mathbb R^{d\times K}$。

![MIND 的整体结构，左侧为服务，右侧为训练](./images/mind/MIND_model_architecture.png)
*图：MIND 结构，训练时多兴趣向量经标签感知注意力，服务时直接取多个向量做近邻检索。来源：MIND 论文。*

服务时候选物品的得分取各兴趣的最大内积：

$$
f_{score}(\mathbf V_u,\mathbf e_i)=\max_{1\le k\le K}\ \mathbf e_i^{\top}\mathbf v_u^{k}
$$

训练时目标是全库 softmax，实际用 sampled softmax：

$$
\Pr(i|u)=\frac{\exp(\mathbf v_u^{\top}\mathbf e_i)}{\sum_{j\in\mathcal I}\exp(\mathbf v_u^{\top}\mathbf e_j)}
$$

| 符号 | 含义 |
|---|---|
| $\mathbf e_i$ | 物品 $i$ 的向量 |
| $\mathbf v_u^k$ | 用户第 $k$ 个兴趣向量 |
| $\mathbf v_u$ | 标签感知注意力对 $K$ 个兴趣加权后的用户向量 |

$K=1$ 时 MIND 退化为 YouTube DNN。

::: details 深入：B2I 动态路由
把每条行为看作低层胶囊，兴趣看作高层胶囊。路由 logit 为 $b_{ij}=\mathbf u_j^{\top}\mathbf S\mathbf e_i$，权重 $w_{ij}$ 对 logit 做 softmax，兴趣向量 $\mathbf z_j=\sum_i w_{ij}\mathbf S\mathbf e_i$，再经 squash 函数 $\frac{\|z\|^2}{1+\|z\|^2}\frac{z}{\|z\|}$ 压缩长度，然后 $b_{ij}\mathrel{+}=\mathbf u_j^{\top}\mathbf S\mathbf e_i$，迭代数次。与原始图像胶囊路由相比有三处改动。所有行为与兴趣共用一个双线性矩阵 $\mathbf S$，因为行为长度可变，且兴趣要在同一向量空间。路由 logit 用高斯随机初始化，零初始化会让各兴趣完全相同，作用类似 K-means 的随机中心。兴趣数按用户动态确定：$K'_u=\max(1,\min(K,\log_2|\mathcal I_u|))$，行为少的用户省算力。
:::

::: details 深入：标签感知注意力
训练时，标签物品作为 query，兴趣胶囊既作 key 也作 value：$\mathbf v_u=\mathbf V_u\,\mathrm{softmax}(\mathrm{pow}(\mathbf V_u^{\top}\mathbf e_i,p))$。$p$ 控制集中程度，$p=0$ 时是各兴趣平均，与标签无关，效果最差；$p$ 趋于无穷是只选最相似的一个兴趣，实验中收敛最快、效果最好。服务时没有标签，这一层不使用，每个兴趣向量单独检索。
:::

## 公开的数字

- **数据。** Amazon Books：35.1 万用户、39.4 万商品、627 万样本。TmallData：随机抽 200 万用户 10 天的行为，93.5 万商品、6377 个类目、5093 万样本。按 19:1 划分训练和测试，每个用户随机取一个交互物品作目标，之前的行为作输入。
- **配置。** 最优超参：Books 上 $K=3$、$d=36$，Tmall 上 $K=5$、$d=64$。路由随机初始化的 $\sigma=1$，取 0.1、1、5 的结果几乎重合。
- **离线。** HitRate，Tmall：HR@10 为 YouTube DNN 0.0589，MIND 0.0972（相对 +65.03%）；HR@100 为 0.1648 对 0.2699（+63.77%）。Books 的 HR@10 为 0.0231 对 0.0309（+33.77%）。<Badge type="info" text="仅离线" />
- **线上。** 天猫首页一周 A/B，对照是 item-CF（承接主要流量）和 YouTube DNN，每路取 1000 个候选交给同一个排序模块。论文只给了 CTR 曲线，没有给具体数字。兴趣数从 1 增到 5 时 CTR 上升，5 以后几乎持平，作者据此认为天猫用户的最优兴趣数是 5 到 7。动态兴趣数与 7 个固定兴趣效果相当，但服务开销更小。
- **成本。** 用户兴趣抽取加召回在 15 毫秒内完成，从十亿级商品里取数千候选，取前 1000 个给排序。训练用 100 块 GPU，约 8 小时，模型每天更新。

## 局限与后续

作者提出的后续方向是加入行为发生的时间信息，以及参照 K-means++ 改进路由的初始化。

KuaiFormer 的论文认为 MIND 与 ComiRec 都不是原生 Transformer，也没有处理长序列的开销，并在快手数据上用 Transformer 加可学习 query token 取代路由。MIND 线上收益部分只给了曲线，这一点读论文时要注意。
