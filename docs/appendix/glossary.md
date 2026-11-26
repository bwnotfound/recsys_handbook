---
title: 术语表
---

# 术语表

按主题分组。每个术语给出常见的英文说法和一句话解释，详细内容见所标的章节。

## 链路

| 术语 | 英文 | 解释 |
|---|---|---|
| 召回 | retrieval, matching | 从全部物品里选出上万条候选，见导读《推荐系统全景》 |
| 粗排 | pre-ranking | 用轻量模型把上万条候选减到几百条 |
| 精排 | ranking | 对几百条候选逐条预估各目标的概率，见 2.1 |
| 重排 | re-ranking | 考虑候选之间的相互影响，决定最终列表 |
| 混排 | blending | 把广告、自然内容等不同来源的结果合成一个列表 |
| 级联 | cascade | 召回、粗排、精排、重排逐级筛选的结构 |

## 模型结构

| 术语 | 英文 | 解释 |
|---|---|---|
| Embedding | embedding | 把离散的 ID 映射成向量，见 2.2 |
| 特征交叉 | feature interaction | 两个或多个特征组合后才有的信息，见 2.3 |
| 双塔 | two-tower | 用户和物品各用一个网络算出向量，再做内积 |
| logit | logit | 进入 sigmoid 之前的分数 |
| token | token | 送入 Transformer 的一个输入单元，可以是一条行为或一组特征 |
| 主干 | backbone | 模型里承担主要计算的部分，见 2.11 |
| target attention | target attention | 用候选物品给每条历史行为打权重，见 2.4 |
| self-attention | self-attention | 序列内部各元素之间互相计算权重 |
| cross attention | cross attention | 一组元素对另一组元素计算权重，例如候选对历史行为 |
| KV cache | KV cache | 把 attention 的中间结果缓存起来，避免重复计算 |

## 行为序列

| 术语 | 英文 | 解释 |
|---|---|---|
| 行为序列 | behavior sequence | 用户按时间排列的历史行为 |
| pooling | pooling | 把一组向量合并成一个，如取平均 |
| 长序列、终身序列 | long sequence, lifelong sequence | 上千到十万条以上的行为序列，见 2.5 |
| GSU、ESU | general / exact search unit | SIM 的两个阶段，先检索出相关行为，再做 target attention |

## 多任务与多场景

| 术语 | 英文 | 解释 |
|---|---|---|
| 多任务学习 | multi-task learning | 一个模型同时预估多个目标，见 2.6 |
| 专家 | expert | 多任务模型里被各任务共用或专用的子网络 |
| 门控 | gate | 根据输入生成权重，用来组合或缩放其他部分的输出 |
| 负迁移 | negative transfer | 任务或场景一起训练后效果反而变差 |
| 跷跷板现象 | seesaw phenomenon | 一个任务变好的同时另一个任务变差 |
| 多目标融合 | multi-objective fusion | 把多个预估分合成一个排序分 |
| 多场景建模 | multi-scenario modeling | 一个模型服务多个页面、点位或业务，见 2.8 |

## 转化、出价与校准

| 术语 | 英文 | 解释 |
|---|---|---|
| CTR | click-through rate | 点击率，曝光后被点击的概率 |
| CVR | conversion rate | 转化率，点击后发生转化的概率 |
| CTCVR | click-through & conversion rate | 曝光后既点击又转化的概率，等于 CTR 乘以 CVR |
| eCPM | effective cost per mille | 千次展示的预期收入，常用作广告的排序分 |
| RPM | revenue per mille | 千次展示的实际收入 |
| GMV | gross merchandise volume | 成交总额 |
| 样本选择偏差 | sample selection bias | 训练样本与线上要打分的样本分布不同，见 2.7 |
| 延迟反馈 | delayed feedback | 转化在点击之后很久才发生，训练时标签还不完整 |
| 归因窗 | attribution window | 转化可以归到某次点击上的最长时间 |
| 观察窗 | observation window | 样本进入训练之前等待反馈的时间 |
| 校准 | calibration | 预估值在数值上与真实概率一致，见 2.9 |
| 校准比 | PCOC | 预估值之和除以实际值之和，等于 1 表示整体无偏 |
| 保序回归 | isotonic regression | 一种不改变大小顺序的校准方法 |

## 数据与训练

| 术语 | 英文 | 解释 |
|---|---|---|
| 负采样 | negative sampling | 只保留一部分负样本来训练，预估值之后要还原 |
| 流式训练 | streaming training, online learning | 样本产生后很快进入训练，模型持续更新 |
| 特征穿越 | feature leakage | 特征里混入了样本发生时刻之后的信息 |
| 蒸馏 | distillation | 让小模型学习大模型的输出 |
| 逐条、成对、列表损失 | pointwise, pairwise, listwise loss | 一次计算涉及一条、两条或一组样本的损失，见 2.10 |

## 评估

| 术语 | 英文 | 解释 |
|---|---|---|
| AUC | area under the ROC curve | 随机一对正负样本里，正样本预估值更高的概率 |
| GAUC | group AUC | 按用户分组计算再加权平均的 AUC，见 2.1 |
| 归一化熵 | normalized entropy, NE | 对数损失除以只预测平均值时的对数损失 |
| A/B 实验 | A/B test | 把流量随机分成两组，比较新旧方案的线上指标 |

## 大模型与生成式

| 术语 | 英文 | 解释 |
|---|---|---|
| scaling law | scaling law | 模型效果随参数量、数据量或算力增长的规律，见 2.11 |
| FLOPs | floating point operations | 浮点运算次数，衡量计算量 |
| MFU | model FLOPs utilization | 模型实际执行的运算量占硬件理论峰值的比例 |
| 语义 ID | semantic ID | 由内容向量量化得到的离散编号，内容相近的物品编号相近 |
| 生成式推荐 | generative recommendation | 让模型直接生成要推荐的物品，而不是给候选逐个打分 |
| 基座模型 | foundation model | 用大量数据预训练、再服务多个下游任务或场景的大模型 |
