---
title: LiRank
card: true
kind: model
group: 主干与规模
org: LinkedIn
year: 2024
venue: KDD 2024
paper: https://arxiv.org/abs/2402.06859
summary: LinkedIn 把 DCNv2、Transformer 序列、校准层等技术组装成生产排序模型的工程总结，逐项给出离线和线上增量。
aliases: [LiRank]
prev: []
---

# LiRank

LiRank 是 LinkedIn 在 2024 年 2 月公开的排序系统论文，发表于 KDD 2024，覆盖 Feed、Jobs 和 Ads 三个业务。它不提出单一模型，而是讲怎样把已有的结构做成能上线的大排序模型：Residual DCN、校准层、稠密门控、序列建模、增量训练，以及词表压缩、量化和训练提速。论文汇报的合并线上结果是 Feed 会员访问次数 +0.5%，Jobs 合格申请数 +1.76%，Ads CTR +4.3%。

## 要解决的问题

论文说，直接把 DCNv2、Transformer 等结构放进生产排序，常遇到几种情况：第一次尝试没有收益，过拟合，训练发散，不同业务的收益不一样。论文要给出把这些结构组合起来并调出收益的做法。

## 结构

Feed 模型是 point-wise 的多任务模型，预测点赞、评论、转发、投票、长停留、点击等概率，线性组合成帖子得分，分成 click 塔和 contribution 塔。稀疏 ID（浏览者、作者、话题）查 embedding 表后与稠密特征拼接，进入全连接层。Ads CTR 模型按“可计费点击”的定义分成 3 个头，每个头有独立的 MLP 或 [DCNv2](./dcn-v2.md) 交互块。

![Feed 排序 contribution 塔的结构](./images/lirank/FeedContributionTower.png)
*图：Feed contribution 塔，ID 特征查表后与稠密特征拼接，接带 BatchNorm 的全连接层。来源：LiRank 论文。*

以下各项的数字，除注明线上外都是离线。Feed 离线用 replay 指标（contribution），Ads 和 Jobs 用 AUC，均为相对基线的增量，论文没有说明 Feed 的表格是各项单独相对基线还是逐项累计。<Badge type="info" text="仅离线" />

- **Residual DCN。** DCNv2 只留 2 层，用低秩矩阵，并用 embedding 查表替代 one-hot 输入，输入维度降低近 30%，可以在 CPU 上部署。在低秩 cross 里加注意力，并联一路带注意力的和一路普通的。Feed 上低秩 DCNv2 为 +1.26%，Residual DCN 为 +2.15%，CPU 用量 +17%。
- **Isotonic 校准层。** 与主网络联合训练的保序分段函数。Feed +1.08%；Ads 的 AUC +1.39%，O/E 比 +1.84%。
- **稠密门控与大 MLP。** 在隐层加门控，MLP 最大加到 4 层、每层 3500。Large MLP +1.23%（CPU +17%），Dense Gating +1.00%。论文说收益只在有个性化 embedding 时才出现，Jobs 上调参后门控没有收益。
- **成员历史建模。** 采用 [TransAct](./transact.md) 一类做法：行为、动作和当前候选的 embedding 拼接（early fusion）后过 Transformer，取 max-pooling 作特征。取 2 层、序列长 50。Feed +1.66%，p90 时延 +52%，CPU +44%。Ads 的 AUC +2.20%，是所有 Ads 变体里最大的。序列长度 25、50、100 对应 +1.31%、+1.57%、+1.66%。
- **多任务。** 按正例率分组：+0.75%，参数几乎不增。[MMoE](./mmoe.md) +1.19%，[PLE](./ple.md) +1.34%，参数增加 3 到 10 倍，论文认为难以线上部署。
- **增量训练。** 不只热启动，还加上以 Fisher 信息近似的对角 Hessian 为权重的正则，并同时用冷启动模型和上一版模型初始化。Feed +1.02%，Ads 的 AUC +0.18%，训练时间都减少 96%。
- **探索与利用。** 对最后一层权重做贝叶斯线性回归，用于 Thompson Sampling。线上 professional DAU +0.06%。配合 RO（Root Object）残差模型，线上 engaged DAU +0.17%。
- **Dwell 建模。** 预测停留是否超过某个分位数，分位数按位置、内容类型、平台聚类确定。线上总时长 +0.8%，单帖时长 +1%，会员访问 +0.2%。
- **词表压缩与量化。** QR hashing 加抗碰撞哈希，免去静态词表，Jobs 的参数量减少 5 倍而无损失。8-bit 行级量化使 embedding 表缩小 70% 以上，Ads 线上 CTR +0.9%，作者推测是量化起到平滑作用。
- **训练提速。** 4D 模型并行把训练从 70 小时降到 20 小时，Avro 数据读取、异步数据转换、数据预取分别再减少 50%、20%、15% 的端到端时间。

::: details 深入：Isotonic 校准层
把预测概率先转成 logit，按固定间隔 $step$ 分桶，每个桶一个可训练权重 $w_i$，用 ReLU 保证非负，所以输出对输入单调：

$$
y_{cali}=\sum_{i=0}^{k}\mathrm{ReLU}(e_i+w_i)\cdot v_i+b,\qquad v_i=\begin{cases}step,&i<k\\ y-step\cdot k,&i=k\end{cases}
$$

$y$ 是输入的 logit，$k$ 是它落入的桶，$e_i$ 是由设备、渠道、物品 ID 等校准特征得到的 embedding 向量元素，可选。它作为网络的一层与主模型联合训练，不需要训练后再做一次保序回归，也可以带特征做分组校准。相关做法见 [Isotonic Layer](./isotonic-layer.md) 和[保序回归](./isotonic-regression.md)。
:::

::: details 深入：Feed 的离线评估
Feed 没有靠 AUC，而是用 replay：拿一小部分会话，用当前模型排序后把前 N 个随机打乱，作为线上随机展示。新模型离线重排同样的会话，只统计新模型和随机模型在第 1 位上排了同一物品的曝光，计算其中有贡献（点赞、评论等）的比例。论文称这个指标与线上结果相关。
:::

## 公开的数字

- **配置。** Feed 稀疏 ID 的 embedding 为 30 维。基线 MLP 为 4 层、每层 100。词表为 40 亿时，QR hashing 约 1000 倍压缩，两张表合计约 400 万行。
- **线上。** Feed 会员访问次数 +0.5%，Jobs 合格申请数 +1.76%（Job Search +0.89%，JYMBII +0.87%），Ads CTR +4.3%，均为多项技术合并上线后的相对变化。论文没有逐项说明对照组和流量。单项的线上数字只有上面注明的几项。
- **Jobs 离线。** AUC：Job Search +1.63%，JYMBII +2.10%。JYMBII 上各结构相对基线：[Wide&Deep](./wide-deep.md) +0.37%，DeepFM +0.39%，FinalMLP +2.17%，DCNv2 +2.23%。
- **训练稳定性。** 加 DCNv2 后训练常发散，把学习率预热从训练步数的 5% 加到 50% 后恢复稳定，再把学习率提高 3 倍补上因步数不足造成的差距。

## 局限与后续

论文没有单独的局限节。增量是在 LinkedIn 自己的三个业务上测得，同一项技术在不同业务里差别很大，各项离线增量不能直接相加。外部读者想参考的话，TransAct 的原论文和[序列的 token 里放什么](../ranking/notes/token-content-time.md)提供了更完整的序列做法，DCNv2 的取舍见 [2.3 节](../ranking/feature-interaction.md)。
