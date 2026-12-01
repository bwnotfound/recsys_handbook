---
title: 各场景的特征
module: 数据与训练 · 特征
note: true
verified: '2026-12'
---

# 各场景的特征

本文是 [3.2 特征的产出与取用](../feature-production.md) 的延伸专题。

## 要回答的问题

各类业务的精排通常用哪几组特征，哪几组是各家都有的，每个场景有什么特有的特征。公开的证据说哪一类最重要。

## 先说资料的边界

完整的特征清单几乎没有人公开。各家说的“特征数”口径也不一样：Twitter 数的是特征的名字，Airbnb 数的是输入层的维度，Facebook 只给了一个下限。不同公司的数字不能放在一起比。

单个特征的消融更少。电商、到店、酒旅几个方向，我没有找到公开的逐特征消融。下面只写有出处的部分，其余的标为通行做法。

## 各家都有的几组

把公开的清单拆开，反复出现的是下面七组。

| 组 | 例子 |
|---|---|
| 用户画像 | 年龄段、城市、会员等级 |
| 用户行为 | 长期的行为序列，最近几分钟到几小时的实时序列 |
| 候选的属性 | 类目、价格、内容标签 |
| 上下文 | 时间、位置、设备、页面 |
| 物品的统计 | 热度、历史点击率和转化率 |
| 用户与物品之间的交叉统计 | 用户对这个物品、这个商家、这个类目的历史点击和下单 |
| 其他模型的输出 | 预训练的向量，上游模型的预估值 |

## 几份公开的清单

| 来源 | 怎样分组 |
|---|---|
| Twitter 开源的排序模型 | 三大类：聚合特征、非聚合特征、向量。聚合特征有十几组，对象包括用户、作者、推文、话题，以及用户与作者、用户与话题这些成对的实体。长窗口 50 天，短窗口典型的是 30 分钟。向量是 3 个 200 维的关系图向量 |
| 阿里 [DIN](../../cards/din.md) | 四类：用户画像、用户行为（商品、店铺、类目三个 ID 的序列）、广告、上下文 |
| 美团 [MTGR](../../cards/mtgr.md) | 五块：用户画像、历史序列、近实时序列、候选、交叉特征 |
| 外卖平台 Wolt | 四组：序列模型的输出分、店铺的内容（评分、转化率、留存率、菜单大小）、上下文（配送距离、配送费）、用户与店铺的交互（最近的点击次数、平均客单、尝新的比例） |
| Airbnb 搜索（2018 年） | 输入层 195 维，多数是房源的简单属性，例如价格、设施、历史订单数 |

Wolt 的[论文][wolt]是一个值得看的结构。它用 Transformer 处理购买序列，输出一个分数，再把这个分数作为一个特征，与店铺、上下文、交互三组特征一起交给树模型排序。序列模型和人工特征各管一部分。

## 哪一类贡献最大

| 场景 | 证据 | 口径 |
|---|---|---|
| 广告 | 重要性最高的十个特征全部是历史统计。去掉历史统计掉 4.5%，去掉上下文特征不到 1% | Facebook 2014，离线 |
| 外卖 | 去掉用户与候选的交叉统计，点击率 AUC 从 0.7631 降到 0.7495，低于原有模型 | MTGR，离线 |
| 首页信息流 | 去掉实时行为序列掉 8.59%，去掉每天更新的用户向量掉 2.46% | Pinterest，离线 |
| 职场信息流 | 候选的热度特征贡献 2.5% 的 AUC，用户之间亲密度的计数去掉后降 0.3% | LinkedIn，离线 |
| 住宿 | 新房源去掉互动类的统计特征，NDCG 降 4.5% | Airbnb，离线 |

几条证据方向一致：历史统计和交叉统计是最重的一类，实时的行为序列次之。<Badge type="warning" text="判断" />

看这类排名要留意评估的方法。Airbnb 的文章说，逐个去掉特征重训，差异与离线指标平常的波动差不多；打乱取值的办法给出过不合理的排名。方法的对照见 [3.3 节](../feature-processing.md)。

## 各场景特有的

**外卖和本地生活。** 距离、配送费、预计时长、餐段、地理块。Wolt 的清单里有配送距离和配送费。饿了么 2023 年的一篇论文专门研究时空特征，结论是这类特征不是加得越多越好，要逐个挑选，见 [7.2 节](../../scenarios/local-services.md)。

**住宿。** 价格是 Airbnb 写得最详细的一个特征。他们为了让模型对价格的反应更可解释，试过把价格从网络的输入里拿掉、改用专门的结构处理，结果搜索结果的均价下降 5.7%，订单下降 1.5%。文章的解释是价格与其他特征有大量的交互，隔离开以后模型学不到。位置特征用的是房源相对地图中心的偏移，见 [3.3 节](../feature-processing.md)。新房源缺少的统计特征用邻近房源的估计值代替。

**电商。** 价格、销量、评价、库存这些特征是通行的做法。<Badge type="tip" text="共识" /> 它们各自值多少，我没有找到公开的消融。价格怎样进入排序分见 [7.6 节](../../scenarios/ecommerce.md)。

**短视频。** 特有的一类是端上的信号：曝光的位置、视频已经缓冲的长度、网络状况。见 [7.5 节](../../scenarios/video.md)。

**Push。** 同一个特征对不同的预估目标作用可以相反。LinkedIn 的通知[论文][linkedin-push]说，角标上的未读数、距离上一次通知的时间，对“会不会点这条通知”的模型通常不是强信号，对“用户接下来会不会来访”的模型是很强的预测因子。

**内容信息流。** Twitter 的清单里有内容的新鲜度、作者与用户是否互相关注、两跳关系上的互动这些特征。清单没有给重要性。

## 换成大模型以后还留多少

公开的结论不一致。美团的 MTGR 保留全部人工特征。LinkedIn 去掉了约八成，留下计数类的特征。Airbnb 2026 年的 JourneyFormer 把特征从几百个降到不足一百个，只用原始的属性和 ID，不再用人工的统计，线上预订的用户数提升 0.55%。

没有哪篇论文在同一个模型上比较过“全部保留”和“去掉大部分”。候选数、序列的长度、统计特征的维护成本各家不同，结论未必能相互套用。见 [2.2 节](../../ranking/features-embedding.md)。

## 实践上怎么用

资料明确支持的：

- 用户与候选之间的交叉统计、物品的热度，在多个场景里都是贡献最大的一类。
- 特征的作用随预估目标而变，评估重要性要针对具体的目标。
- 场景特征要逐个验证，一起全加上不一定有收益。

下面是我的推断。<Badge type="warning" text="判断" />

- 以完单为目标的物品 Feed，最接近的公开参照是外卖和住宿：用户与商家、用户与品类的历史下单统计，价格，距离或预计时长，新物品的估计统计。
- 价格类的特征直接输入并允许它与其他特征交互，不要为了可解释而隔离。
- 评估一个场景特征时同时看点击和完单两个目标。影响“来不来”的特征不一定影响“点不点”。

## 存疑

- Twitter 清单里各组特征的个数我没有逐个数，上文只引用了分组和窗口。
- 饿了么论文里单个时空特征的消融数字，表格的行列对应我没有核对，这里没有引用。
- JourneyFormer 对原模型特征数的说法前后不一致，一处写约 900 个，一处写几百个。

## 参考

- [Practical Lessons from Predicting Clicks on Ads at Facebook][fb]，ADKDD 2014
- [Deep Interest Network for Click-Through Rate Prediction][din]，阿里，KDD 2018
- [Applying Deep Learning to Airbnb Search][airbnb18]，KDD 2019
- [A State Transition Model for Mobile Notifications via Survival Analysis][linkedin-push]，LinkedIn，WSDM 2019
- [Improving Deep Learning for Airbnb Search][airbnb20]，KDD 2020
- [TransAct][transact]，Pinterest，KDD 2023
- [MTGR][mtgr]，美团，CIKM 2025
- [Feed SR][feedsr]，LinkedIn，CIKM 2026
- [JourneyFormer][journeyformer]，Airbnb，KDD 2026
- [Balancing Trial and Reorder][wolt]：A Hybrid Sequential Transformer-GBDT Ranker for On-Demand Delivery，Wolt，arXiv 2026
- Twitter，[排序模型的特征说明][twfeat]，2023 年开源

[fb]: https://quinonero.net/Publications/predicting-clicks-facebook.pdf
[din]: https://arxiv.org/abs/1706.06978
[airbnb18]: https://arxiv.org/abs/1810.09591
[linkedin-push]: https://arxiv.org/abs/2207.03099
[airbnb20]: https://arxiv.org/abs/2002.05515
[transact]: https://arxiv.org/abs/2306.00248
[mtgr]: https://arxiv.org/abs/2505.18654
[feedsr]: https://arxiv.org/abs/2602.12354
[journeyformer]: https://arxiv.org/abs/2606.19108
[wolt]: https://arxiv.org/abs/2609.16407
[twfeat]: https://github.com/twitter/the-algorithm-ml/blob/main/projects/home/recap/FEATURES.md
