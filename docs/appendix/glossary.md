---
title: 术语表
---

# 术语表

按主题分组。每个术语给出常见的英文说法和一句话解释，最后一列是讲到它的章节和延伸专题。同一个概念在多处出现时都列出来。

## 链路

| 术语 | 英文 | 解释 | 详见 |
|---|---|---|---|
| 召回 | retrieval, matching | 从全部物品里选出上万条候选 | [导读](../intro/landscape.md)、[1.1](../pipeline/retrieval.md) |
| 粗排 | pre-ranking | 用轻量模型把上万条候选减到几百条 | [1.2](../pipeline/pre-ranking.md) |
| 精排 | ranking | 对几百条候选逐条预估各目标的概率 | [2.1](../ranking/basics.md) |
| 重排 | re-ranking | 考虑候选之间的相互影响，决定最终列表 | [1.3](../pipeline/re-ranking.md) |
| 混排 | blending | 把不同来源的结果合成一个列表 | [1.3](../pipeline/re-ranking.md) |
| 级联 | cascade | 召回、粗排、精排、重排逐级筛选的结构 | [导读](../intro/landscape.md)、[4.1](../systems/architecture.md) |

## 模型结构

| 术语 | 英文 | 解释 | 详见 |
|---|---|---|---|
| Embedding | embedding | 把离散的 ID 映射成向量 | [2.2](../ranking/features-embedding.md)、[维度怎么定](../ranking/notes/embedding-dimension.md)、[准入与淘汰](../ranking/notes/admission-eviction.md) |
| 特征交叉 | feature interaction | 两个或多个特征组合后才有的信息 | [2.3](../ranking/feature-interaction.md)、[人工交叉与自动交叉](../ranking/notes/manual-cross-features.md) |
| 双塔 | two-tower | 用户和物品各用一个网络算出向量，再做内积 | [1.1](../pipeline/retrieval.md)、[1.2](../pipeline/pre-ranking.md) |
| logit | logit | 进入 sigmoid 之前的分数 | |
| token | token | 送入 Transformer 的一个输入单元，可以是一条行为或一组特征 | [2.13](../ranking/scaling.md)、[每个特征独立的参数](../ranking/notes/per-token-params.md) |
| 主干 | backbone | 模型里承担主要计算的部分 | [2.13](../ranking/scaling.md)、[RankMixer 一系的细节](../ranking/notes/token-mixing-details.md) |
| [target attention](../cards/target-attention.md) | target attention | 用候选物品给每条历史行为打权重 | [2.4](../ranking/sequence-basics.md)、[具体形式](../ranking/notes/target-attention-form.md) |
| self-attention | self-attention | 序列内部各元素之间互相计算权重 | [2.4](../ranking/sequence-basics.md)、[短序列上有没有用](../ranking/notes/self-attention-short.md) |
| cross attention | cross attention | 一组元素对另一组元素计算权重，例如候选对历史行为 | [2.5](../ranking/long-sequence.md) |
| [KV cache](../cards/user-side-reuse.md) | KV cache | 把 attention 的中间结果缓存起来，避免重复计算 | [长序列的工程手段](../ranking/notes/long-seq-engineering.md)、[4.3](../systems/inference.md) |

## 行为序列

| 术语 | 英文 | 解释 | 详见 |
|---|---|---|---|
| 行为序列 | behavior sequence | 用户按时间排列的历史行为 | [2.4](../ranking/sequence-basics.md)、[token 里放什么](../ranking/notes/token-content-time.md)、[多种行为怎样组织](../ranking/notes/multi-behavior.md) |
| pooling | pooling | 把一组向量合并成一个，如取平均 | [2.4](../ranking/sequence-basics.md) |
| 长序列、终身序列 | long sequence, lifelong sequence | 上千到十万条以上的行为序列 | [2.5](../ranking/long-sequence.md)、[长度与收益](../ranking/notes/sequence-length-gains.md) |
| GSU、ESU | general / exact search unit | [SIM](../cards/sim.md) 的两个阶段，先检索出相关行为，再做 target attention | [2.5](../ranking/long-sequence.md)、[两阶段检索的细节](../ranking/notes/two-stage-retrieval.md) |

## 多任务与多场景

| 术语 | 英文 | 解释 | 详见 |
|---|---|---|---|
| 多任务学习 | multi-task learning | 一个模型同时预估多个目标 | [2.6](../ranking/multi-task.md) |
| 专家 | expert | 多任务模型里被各任务共用或专用的子网络 | [2.6](../ranking/multi-task.md)、[专家与门控的失效](../ranking/notes/expert-gate-failures.md) |
| 门控 | gate | 根据输入生成权重，用来组合或缩放其他部分的输出 | [2.6](../ranking/multi-task.md)、[2.10](../ranking/multi-scenario.md) |
| 负迁移 | negative transfer | 任务或场景一起训练后效果反而变差 | [怎样诊断](../ranking/notes/negative-transfer.md)、[合并还是拆开](../ranking/notes/merge-or-split.md) |
| 跷跷板现象 | seesaw phenomenon | 一个任务变好的同时另一个任务变差 | [2.6](../ranking/multi-task.md)、[怎样诊断](../ranking/notes/negative-transfer.md) |
| 多目标融合 | multi-objective fusion | 把多个预估分合成一个排序分，业内也叫融分 | [2.7](../ranking/fusion.md)、[公式与搜参](../ranking/notes/fusion-details.md) |
| 多场景建模 | multi-scenario modeling | 一个模型服务多个页面、点位或业务 | [2.10](../ranking/multi-scenario.md)、[小场景怎样起步](../ranking/notes/small-scenario-startup.md) |

## 转化与校准

| 术语 | 英文 | 解释 | 详见 |
|---|---|---|---|
| CTR | click-through rate | 点击率，曝光后被点击的概率 | [2.1](../ranking/basics.md) |
| CVR | conversion rate | 转化率，点击后发生转化的概率 | [2.8](../ranking/conversion.md) |
| CTCVR | click-through & conversion rate | 曝光后既点击又转化的概率，等于 CTR 乘以 CVR | [2.8](../ranking/conversion.md)、[ESMM 的问题](../ranking/notes/esmm-issues.md) |
| GMV | gross merchandise volume | 成交总额 | |
| eCPM | effective cost per mille | 千次展示的预期收入，常用作广告的排序分 | |
| RPM | revenue per mille | 千次展示的实际收入 | |
| 样本选择偏差 | sample selection bias | 训练样本与线上要打分的样本分布不同 | [2.8](../ranking/conversion.md)、[2.14](../ranking/playbook.md)、[5.3](../evaluation/bias.md) |
| 延迟反馈 | delayed feedback | 转化在点击之后很久才发生，训练时标签还不完整 | [2.9](../ranking/delayed-feedback.md)、[各方法对照](../ranking/notes/delayed-feedback-losses.md) |
| 归因窗 | attribution window | 转化可以归到某次点击上的最长时间 | [观察窗与归因窗](../ranking/notes/conversion-windows.md) |
| 观察窗 | observation window | 样本进入训练之前等待反馈的时间 | [观察窗与归因窗](../ranking/notes/conversion-windows.md) |
| 校准 | calibration | 预估值在数值上与真实概率一致 | [2.11](../ranking/calibration.md)、[破坏校准的做法](../ranking/notes/calibration-breakers.md)、[分场景的校准](../ranking/notes/partitioned-norm.md) |
| 校准比 | PCOC | 预估值之和除以实际值之和，等于 1 表示整体无偏 | [2.11](../ranking/calibration.md)、[校准指标](../ranking/notes/calibration-metrics.md) |
| [保序回归](../cards/isotonic-regression.md) | isotonic regression | 一种不改变大小顺序的校准方法 | [2.11](../ranking/calibration.md)、[分组校准的细节](../ranking/notes/calibration-binning.md) |

## 数据与训练

| 术语 | 英文 | 解释 | 详见 |
|---|---|---|---|
| 负采样 | negative sampling | 只保留一部分负样本来训练，预估值之后要还原 | [2.11](../ranking/calibration.md)、[3.4](../data-training/samples.md)、[不平衡下的损失](../ranking/notes/imbalance.md) |
| 流式训练 | streaming training, online learning | 样本产生后很快进入训练，模型持续更新 | [3.5](../data-training/online-learning.md) |
| 特征穿越 | feature leakage | 特征里混入了样本发生时刻之后的信息 | [3.6](../data-training/consistency.md)、[2.14](../ranking/playbook.md) |
| 事件时间 | event time | 事情实际发生的时刻。区别于日志到达服务端的时刻和数据在线上可以读到的时刻 | [3.1](../data-training/data-overview.md) |
| 统计特征 | aggregation feature | 把行为日志按实体和时间窗聚合得到的计数或比率 | [3.2](../data-training/feature-production.md)、[统计特征的口径](../data-training/notes/stat-features.md) |
| 贝叶斯平滑 | Bayesian smoothing | 数据少时让比率向先验值靠拢，相当于先记上若干次虚拟的展示 | [统计特征的口径](../data-training/notes/stat-features.md) |
| COEC | clicks over expected clicks | 实际点击数除以同样位置上平均应得的点击数，用来修正展示位置的影响 | [统计特征的口径](../data-training/notes/stat-features.md) |
| 特征回溯 | feature backfill | 用历史数据给一个新特征重算出过去每条样本上的取值 | [3.2](../data-training/feature-production.md) |
| 按时间点取值 | point-in-time join | 给历史样本取特征时，只取样本那个时刻之前已经可用的值 | [3.2](../data-training/feature-production.md)、[3.6](../data-training/consistency.md) |
| 特征下线 | feature deprecation | 停用并清理不再需要的特征，从模型往数据源头倒着停 | [3.3](../data-training/feature-processing.md) |
| 数据漂移 | data drift | 数据的分布随时间变化 | [3.7](../data-training/data-quality.md) |
| 候选隔离 | candidate isolation | 一次前向给多个候选打分时，让候选之间互相看不见，每个候选的分数与单独打分相同 | [候选的摆放、掩码与样本的组织](../ranking/notes/candidate-layout.md) |
| 蒸馏 | distillation | 让小模型学习大模型的输出 | [蒸馏与异步上游](../ranking/notes/distill-upstream.md)、[蒸馏类损失](../ranking/notes/distillation-losses.md)、[1.2](../pipeline/pre-ranking.md) |
| 逐条、成对、列表损失 | pointwise, pairwise, listwise loss | 一次计算涉及一条、两条或一组样本的损失 | [2.12](../ranking/losses.md)、[联合排序损失](../ranking/notes/ranking-loss-weights.md) |

## 评估与实验

| 术语 | 英文 | 解释 | 详见 |
|---|---|---|---|
| AUC | area under the ROC curve | 随机一对正负样本里，正样本预估值更高的概率 | [2.1](../ranking/basics.md) |
| GAUC | group AUC | 按用户分组计算再加权平均的 AUC | [2.1](../ranking/basics.md) |
| 归一化熵 | normalized entropy, NE | 对数损失除以只预测平均值时的对数损失 | [2.1](../ranking/basics.md) |
| A/B 实验 | A/B test | 把流量随机分成两组，比较新旧方案的线上指标 | [5.2](../evaluation/ab-testing.md) |
| 交错实验 | interleaving | 把两个算法的结果混排给同一个用户，比较用户选了谁的 | [5.1](../evaluation/offline-eval.md)、[5.2](../evaluation/ab-testing.md) |
| [逆倾向加权](../cards/importance-weighting.md) | inverse propensity weighting, IPS | 按样本被展示或被点击的概率的倒数加权，纠正偏差 | [5.1](../evaluation/offline-eval.md)、[5.3](../evaluation/bias.md)、[ESCM² 的修正](../ranking/notes/esmm-issues.md) |
| 位置偏差 | position bias | 排在前面的物品更容易被点击，与内容无关 | [5.3](../evaluation/bias.md)、[3.6](../data-training/consistency.md) |
| 增量 | uplift | 做了某个干预比不做多带来的转化 | [5.4](../evaluation/causal-uplift.md) |
| 探索 | exploration | 拿一部分当前收益去了解新物品和新用户 | [5.5](../evaluation/explore-coldstart.md) |

## 大模型与生成式

| 术语 | 英文 | 解释 | 详见 |
|---|---|---|---|
| scaling law | scaling law | 模型效果随参数量、数据量或算力增长的规律 | [2.13](../ranking/scaling.md)、[各家曲线对照](../ranking/notes/scaling-curves.md) |
| FLOPs | floating point operations | 浮点运算次数，衡量计算量 | |
| MFU | model FLOPs utilization | 模型实际执行的运算量占硬件理论峰值的比例 | [MFU 专题](../ranking/notes/mfu.md) |
| 语义 ID | semantic ID | 由内容向量量化得到的离散编号，内容相近的物品编号相近 | [2.2](../ranking/features-embedding.md)、[6.1](../generative/semantic-id.md) |
| 生成式推荐 | generative recommendation | 让模型直接生成要推荐的物品，而不是给候选逐个打分 | [6.2](../generative/end-to-end.md)、[6.4](../generative/reality-check.md) |
| 基座模型 | foundation model | 用大量数据预训练、再服务多个下游任务或场景的大模型 | [2.10](../ranking/multi-scenario.md)、[蒸馏与异步上游](../ranking/notes/distill-upstream.md) |

## 场景

| 术语 | 英文 | 解释 | 详见 |
|---|---|---|---|
| 预算控制 | budget pacing | 让广告计划的预算在一天里按计划的节奏消耗 | [7.7](../scenarios/ads.md) |
| 广义二价 | generalized second price, GSP | 按出价乘以预估值排序，赢家付刚好压过下一名的价格 | [拍卖与计费](../scenarios/notes/auction-basics.md) |
| 自动出价 | auto-bidding | 广告主给出预算和目标成本，平台替它逐次决定出价 | [7.7](../scenarios/ads.md)、[自动出价](../scenarios/notes/bidding-basics.md) |
| oCPX | optimized cost per X | 广告主按转化出价或设定目标成本，平台按预估转化率逐次调价 | [7.7](../scenarios/ads.md) |
| 广告负载 | ad load | 每屏或每次会话展示的广告数量 | [7.7](../scenarios/ads.md)、[1.3](../pipeline/re-ranking.md) |
| 学习期 | learning phase | 新建或大幅调整的广告计划数据不足、效果和成本还不稳定的一段时间 | [5.5](../evaluation/explore-coldstart.md)、[7.7](../scenarios/ads.md) |
| 频次控制 | frequency capping | 限制同一个用户在一段时间内看到同一条广告或收到通知的次数 | [7.7](../scenarios/ads.md)、[7.8](../scenarios/push.md) |
| 网内、网外 | in-network, out-of-network | 候选来自用户关注的人，或来自关注关系以外 | [7.4](../scenarios/content-feed.md) |
| 可见性过滤 | visibility filtering | 独立于排序、决定一条内容能不能出现的规则 | [7.4](../scenarios/content-feed.md) |
| 端上重排 | on-device re-ranking | 手机上的小模型根据刚发生的行为，对服务端返回的候选重新排序 | [7.5](../scenarios/video.md) |
| 复购周期 | repurchase cycle | 同一个品类两次购买之间的典型间隔 | [7.6](../scenarios/ecommerce.md) |
| 大促 | sales promotion | 电商集中促销的日子，转化率与平时差别很大 | [7.6](../scenarios/ecommerce.md) |
