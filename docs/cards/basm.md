---
title: BASM
card: true
kind: model
group: 本地生活
org: 阿里（饿了么）
year: 2022
venue: arXiv
paper: https://arxiv.org/abs/2211.12033
summary: 用时空上下文在 Embedding、语义变换和偏置塔三处生成动态参数，让外卖点击率模型随时段和城市自适应。
aliases: [BASM]
prev: [star]
---

# BASM

BASM（Bottom-up Adaptive Spatiotemporal Model）是饿了么团队在 2022 年 11 月公开的外卖点击率模型，论文署名阿里巴巴集团。它把时间段、地理位置等时空上下文当作生成动态参数的条件，在底层 Embedding、中间语义层和顶部分类塔三处分别做自适应，而不是像 [STAR](./star.md) 那样预先划分场景、各配一套参数。论文称它已部署在饿了么首页推荐。本地生活场景的整体背景见[本地生活场景](../scenarios/local-services.md)。

## 要解决的问题

外卖场景里，不同小时、不同城市的曝光量和点击率分布差别很大。静态参数的模型（[Wide&Deep](./wide-deep.md)、[DIN](./din.md)、AutoInt）把所有样本混在一起训练一套参数，学不出这种差异。

动态参数的方法也有缺口。STAR 需要预先枚举场景，论文里按早餐、午餐、下午茶、晚餐、夜宵划成 5 个；M2M、APG 没有专门利用时空因素，也没有处理时空造成的点击率差异。作者认为时空场景是连续的、无法枚举，应该让时空特征直接决定参数。

## 结构

输入分为五个 field：用户特征、用户行为序列、候选商品、时空上下文（时段、小时、geohash、城市等）、手选的交叉特征。行为序列先经多头 [target attention](./target-attention.md) 聚合成向量，基座模型是 DIN 的变体。三个模块自底向上依次作用，最后是 sigmoid 输出，损失是二分类交叉熵。

![BASM 整体结构](./images/basm/BASM.png)
*图：BASM 的结构，自下而上是时空感知 Embedding 层、语义变换层和偏置塔。来源：BASM 论文。*

**时空感知 Embedding 层（StAEL）。** 给每个 field 一个由时空上下文决定的权重，再乘到该 field 的 Embedding 上：

$$
h_j=\alpha_j x_j,\qquad \alpha_j=2\,\sigma\big(W_p[x_j;x_c]+b_p\big)
$$

| 符号 | 含义 |
|---|---|
| $x_j$ | 第 $j$ 个 field 的 Embedding 拼接 |
| $x_c$ | 时空上下文的 Embedding |
| $\alpha_j$ | 该 field 在当前时空下的权重 |
| $W_p,b_p$ | 门控注意力参数 |

乘 2 使权重落在 0 到 2，大于 1 表示增强，小于 1 表示削弱。论文给的例子是饭点更看重价格，下午茶更看重商家类目。热力图显示午晚高峰时用户侧 field 的权重更高，早餐和夜间时商品侧与上下文 field 的权重更高。

**时空语义变换层（StSTL）。** 把各 field 拼接后的向量 $\hat h$ 过一个参数随上下文变化的线性层：

$$
W_{stl}=\mathrm{Reshape}\big(W_w[h_c;h_{ui}]+b_w\big),\quad h^*_{stl}=W_{stl}\hat h+b_{stl}
$$

这里 $h_c$ 是时空上下文表示，$h_{ui}$ 是用当前时段和 geohash 过滤用户历史行为后得到的表示，$b_{stl}$ 由另一个线性映射同样生成。参数由元网络（meta network）生成，这个思路来自 [CAN](./can.md) 等工作。

**时空自适应偏置塔（StABT）。** 分类塔每层是 FC 加 BN，尺寸为 1024、512、256。FC 和 BN 的参数都由 $h_c$ 调制。

::: details 深入：偏置塔的 Fusion FC 与 Fusion BN
作者所说的时空偏置，是指不同时间和地点的点击率本来就有高有低。FC 的权重用 $h_c$ 生成的调制量逐元素相乘：$W_{bias}=\sigma(W_{dfc}h_c+b)$，第 $m$ 层的输出为 $\sigma\big((W_{bias}\odot W_t)h+(b_{bias}+b_t)\big)$，$W_t,b_t$ 是原本的 MLP 参数。

BN 同理。原始 BN 假设输入同分布，而各时空场景的分布不同，统计量被所有样本混在一起。论文让 $h_c$ 生成 $\gamma_{bias}$ 和 $\beta_{bias}$，式子为 $\gamma_{bias}\gamma\frac{X-\mu}{\sqrt{\sigma^2+\epsilon}}+\beta+\beta_{bias}$。去掉整个偏置塔，Ele.me 的 AUC 从 0.7373 降到 0.7349，是三个模块里降幅最大的。
:::

::: details 深入：TAUC 与 CAUC
论文同时提出两个评估指标，分别在每个时段、每个城市内算 AUC，再按曝光量加权平均：$\mathrm{TAUC}=\sum_t imp_t\,AUC_t/\sum_t imp_t$，CAUC 同理按城市。它们衡量模型在各时空切片内部的排序能力。表里 TAUC、CAUC 都略低于全局 AUC，BASM 在两个指标上也都最高。离线评估见[离线评估](../evaluation/offline-eval.md)。
:::

## 公开的数字

- **数据。** Ele.me 日志 23.8 亿样本、417 个特征、8109 万用户，行为序列平均长度 42.86，训练 45 天，测试次日。公开集为天池的时空推荐数据，1.77 亿样本，7 天训练、1 天测试。
- **配置。** TensorFlow 1.4，AdagradDecay，学习率从 0.001 经 100 万步升到 0.012，LeakyReLU，batch 1024，使用 warm-up，结果取 5 次平均。
- **离线。** Ele.me 上 AUC：Wide&Deep 0.7037，DIN 0.7327，STAR 0.7331，M2M 0.7333，APG 0.7339，BASM 0.7373；TAUC 0.7360、CAUC 0.7348。公开集 AUC：STAR 0.6671，M2M 0.6686，APG 0.6634，BASM 0.6732。消融（Ele.me AUC）：去掉 StAEL 为 0.7363，去掉 StSTL 为 0.7355（Logloss 升到 0.1547），去掉 StABT 为 0.7349。
- **线上。** 2022 年 8 月在饿了么首页推荐跑了一周，对照组是基座模型（DIN 变体，对长、短、实时三条序列做多头 target attention）。CTR 日均从 4.61 升到 4.91，相对提升 6.51%，七天每天都为正，最小 4.83%，最大 8.69%。按时段和城市拆开看，都是提升的，曝光占比小的时段和城市提升更大。论文没有给流量比例。
- **成本。** 每个 epoch 的训练时间和内存：DIN 183 分钟、14.2G，STAR 301 分钟、35.3G，M2M 299 分钟、34.3G，APG 567 分钟、48.2G，BASM 256 分钟、32.1G。论文说通过结构设计和矩阵分解降低了参数量，没有展开分解的细节。

## 局限与后续

论文没有单独写局限，只在结论里说它可以推广到其他多分布场景。后续的 [FIN](./fin.md) 论文评价 BASM 只能处理长度有限的行为序列，FIN 改为在时空条件下从终身序列里检索子序列。
