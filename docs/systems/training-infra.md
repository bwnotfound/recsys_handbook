---
title: 特征平台与训练框架
module: 系统 · 特征与训练
verified: '2026-11'
milestones:
  - year: 2016
    name: 特征时间旅行
    org: Netflix
    venue: 技术博客
    link: http://techblog.netflix.com/2016/02/distributed-time-travel-for-feature.html
    summary: 把线上服务时的数据快照保存下来，离线用同一套特征代码重放，取代事后回填。
    adoption: mainstream
    key: true
  - year: 2017
    name: Michelangelo
    org: Uber
    venue: 技术博客
    link: https://www.uber.com/us/en/blog/michelangelo-machine-learning-platform/
    summary: 特征库里每个特征有规范的名字，线上和离线都按名字引用同一份定义。
    adoption: mainstream
  - year: 2019
    name: XDL
    org: 阿里
    venue: DLP-KDD 2019
    link: https://dlp-kdd.github.io/dlp-kdd2019/assets/pdf/a6-jiang.pdf
    summary: 稀疏参数放在参数服务器，稠密部分可以换用不同的深度学习后端。
    adoption: superseded
  - year: 2020
    name: 分层 GPU 参数服务器
    org: 百度
    venue: arXiv
    link: https://arxiv.org/abs/2003.05622
    summary: 显存、内存、固态硬盘三层存放参数，在 GPU 内完成稀疏更新。
    adoption: deployed
    key: true
  - year: 2021
    name: ZionEX
    org: Meta
    venue: arXiv
    link: https://arxiv.org/abs/2104.05158
    summary: 为推荐模型的同步 GPU 训练做的软硬件协同设计，支持 12 万亿参数的模型。
    adoption: deployed
    key: true
  - year: 2021
    name: Persia
    org: 快手
    venue: arXiv
    link: https://arxiv.org/abs/2111.05897
    summary: 稀疏参数异步更新、稠密参数同步更新的混合训练。论文只有离线结果。
  - year: 2022
    name: PICASSO
    org: 阿里
    venue: arXiv
    link: https://arxiv.org/abs/2204.04903
    summary: 针对推荐模型 GPU 利用率低的问题做系统优化，替代 XDL。
    adoption: deployed
  - year: 2022
    name: Monolith
    org: 字节
    venue: RecSys 2022 研讨会
    link: https://arxiv.org/abs/2209.07663
    summary: 训练和服务的参数服务器分开，稀疏参数分钟级同步，稠密参数按天同步。
    adoption: deployed
---

# 特征平台与训练框架

::: tip 本章要点
- 特征平台要解决的核心问题是训练和线上服务用到的特征必须一致。公开的做法有两条路线：线上和离线共用同一份特征定义，或者把线上打分时用到的特征直接保存下来用于训练。
- 训练框架的演进由模型的瓶颈推动。CPU 时代的问题是 Embedding 表太大放不下，于是有了参数服务器。GPU 时代的问题是查表和通信跟不上 GPU 的计算速度。大模型主干出现后，瓶颈又转到了序列数据的存储和读取上。
- 这些基础设施决定了精排模型能做多大、更新多快。算法工程师不需要了解实现，但需要知道自己的系统属于哪种路线、瓶颈在哪里。
:::

## 特征平台：让训练和服务看到同一份特征

同一个特征，离线用批处理回溯计算，线上用实时服务计算，两套代码的结果很容易不一致。这是 [3.6 节](../data-training/consistency.md)讨论的线上线下不一致的主要来源。特征平台用两种办法避免它。

**共用一份定义。** Uber 的 [Michelangelo][uber] 给每个特征一个规范的名字，模型配置里按名字引用，线上和离线从同一个特征库取值。美团、Airbnb 的特征平台也是这个思路，用声明式的语言定义一次特征，由平台生成线上和离线两套计算。

**保存线上打分时的特征。** Netflix 的[做法][netflix]是把线上服务时的数据快照保存下来，离线用同一套特征代码重放。更直接的做法是把线上打分那一刻模型实际用到的特征值写进日志，训练样本直接从日志里取。这样得到的训练特征与线上完全一致。

第二种做法有两个代价。存储量大。新特征必须先上线、积累一段时间的日志，才能用来训练。

特征怎样分层产出、线上怎样取、新特征怎样回溯出历史样本，见 [3.2 节](../data-training/feature-production.md)。

::: details 延伸：美团外卖广告的特征落盘数字
美团外卖广告的[工程实践文章][meituan-ad]给出了落盘方案的规模。特征快照单个业务每天几十 TB。他们把样本流拆开存放以后，消息队列的存储下降十倍以上。整套样本治理做完，离线样本的存储节省八成以上。对落盘时缺失的特征做补录，补录的请求量不到线上的 20%。

文章还提到跨业务复用样本：把非广告业务的样本用于广告模型，离线 AUC 提升 0.4%，千次展示收入提升 1%。
:::

## 时间线

<Timeline />

## 训练框架的演进

### CPU 参数服务器

推荐模型的参数绝大部分在 Embedding 表里，表的规模可以到百亿行，一台机器放不下。参数服务器把稀疏参数分布在多台机器上，训练节点按需拉取和更新。稀疏参数的更新是异步的，各节点不必等待彼此。阿里的 [XDL][xdl] 是这一代的代表。

美团的[文章][meituan-tf]记录了这条路线的瓶颈：原生 TensorFlow 存放百亿级稀疏参数时浪费内存，训练节点扩展到上千个以后通信成为瓶颈。

### GPU 训练

GPU 的计算速度快得多，但显存小，放不下整张表。百度的[分层参数服务器][baidu-gpu]把参数分三层存放，最热的放显存，其次放内存，其余放固态硬盘。论文报告 4 个 GPU 节点比原来的 CPU 集群快 1.8 到 4.8 倍。

Meta 的 [ZionEX][zionex] 是同步 GPU 训练的代表，支持 12 万亿参数的模型，比之前的 CPU 异步训练平台最高快 40 倍。

GPU 训练带来了新问题。推荐模型每一步的计算量小，大部分时间花在查表和通信上，GPU 利用率很低。阿里的 [PICASSO][picasso] 专门处理这个问题，把计算单元的利用率从 15% 提高到 75%，平均任务耗时从 8.6 小时降到 1.4 小时。

稀疏参数和稠密参数的特性不同，更新方式也可以分开。快手的 [Persia][persia] 让稀疏参数异步更新、稠密参数同步更新。字节的 [Monolith](../cards/monolith.md) 把训练和服务的参数服务器分开，稀疏参数每隔几分钟同步到线上，稠密参数每天同步一次。

::: details 延伸：两篇常被引用的论文的证据范围
Persia 常被说成经过线上验证。论文里只有离线 AUC，以及规模和吞吐的数字：最多 64 块 V100，在一个公开广告数据集上速度约为 XDL 同步模式的 7 倍，100 万亿参数的模型是在公有云上测试的。 <Badge type="info" text="仅离线" />

Monolith 论文的表里有一组“在线训练相对批式训练 AUC 提升 14% 到 18%”的数字。原文没有说明这是相对值还是绝对值，也没有给基线和流量，不适合当作结论引用。同一篇论文在公开数据集上的对比更可信：模型同步间隔从 5 小时缩短到 30 分钟，AUC 从 79.66 提高到 79.80。
:::

### 大模型主干之后（2025–2026）

模型的稠密部分加大十倍到百倍以后，训练框架的关注点发生了变化。

**算力利用率成为核心指标。** 快手的 [OneRec](../cards/onerec.md) 报告训练时的算力利用率是 23.7%，此前的排序模型只有 4.6%。字节的 [RankMixer](../cards/rankmixer.md) 报告从 4.5% 提高到 45%。

**框架向 PyTorch 迁移。** 美团的 [MTGR](../cards/mtgr.md) 基于 Meta 开源的 TorchRec 构建，并做了优化，吞吐是原版的 1.6 到 2.4 倍。

**数据的存储和读取成为瓶颈。** 序列加长以后，每条训练样本都带着一份完整的用户历史，存储和读取的开销很大。Meta 的一篇[论文][meta-vlm]改为只在样本里记录历史的版本号，训练时再还原，写入带宽下降 46%，序列从四千条加到一万六千条，线上指标提升 0.22%。

## 与精排的关系

基础设施给精排划定了边界：特征能多新、能有多少种，Embedding 表能多大，模型多久能训完一轮。

反过来，精排模型的变化也在推动基础设施。稠密部分加大，要求重新设计并行方式。序列加长，要求重新设计样本的存储。

精排工程师至少要清楚一件事：自己的训练样本里的特征，是线上打分时保存下来的，还是事后回溯计算的。这直接决定了线上线下一致性问题的严重程度。<Badge type="warning" text="判断" />

## 对以完单为目标的物品 Feed 的参考

美团外卖广告的案例可以参考，它的目标同样是订单。特征落盘加统一的样本库，再加上跨业务复用样本，是一套完整的做法。

完单的标签延迟到达，流式训练需要按请求把特征和之后到达的行为拼接起来。Monolith 描述了这种拼接的做法，延迟回补的细节见 [2.9 节](../ranking/delayed-feedback.md)。

## 小结

| 阶段 | 瓶颈 | 做法 | 代表 |
|---|---|---|---|
| 特征一致 | 线上和离线两套计算 | 共用定义，或保存线上特征 | Michelangelo、Netflix |
| CPU 参数服务器 | Embedding 表放不下 | 稀疏参数分布式存放，异步更新 | XDL |
| GPU 训练 | 查表和通信跟不上计算 | 分层存储，提高利用率 | 百度、ZionEX、PICASSO |
| 大模型主干 | 稠密计算量大，序列数据读写重 | 关注算力利用率，重构样本存储 | OneRec、RankMixer、Meta |

**自测**

1. 保证训练和服务特征一致的两条路线各是什么，第二条有什么代价？
2. GPU 训练推荐模型时利用率为什么低？
3. 序列加长给训练的数据面带来了什么问题？

::: details 参考答案
1. 一是线上和离线共用同一份特征定义，二是保存线上打分时的特征值用于训练。第二条存储量大，新特征要先上线积累日志才能用于训练。
2. 推荐模型每一步的计算量小，时间主要花在查 Embedding 表和通信上，GPU 的计算能力用不满。
3. 每条样本都带着完整的用户历史，存储和读取的开销随序列长度增长。Meta 的做法是样本里只记历史的版本号。
:::

## 参考

论文：

- [XDL][xdl]：An Industrial Deep Learning Framework for High-dimensional Sparse Data，DLP-KDD 2019
- [Distributed Hierarchical GPU Parameter Server for Massive Scale Deep Learning Ads Systems][baidu-gpu]，百度，arXiv 2020
- [ZionEX][zionex]：Software-Hardware Co-design for Fast and Scalable Training of Deep Learning Recommendation Models，Meta，arXiv 2021
- [Persia][persia]：An Open, Hybrid System Scaling Deep Learning-based Recommenders up to 100 Trillion Parameters，arXiv 2021
- [PICASSO][picasso]，阿里，arXiv 2022
- [Monolith][monolith]：Real Time Recommendation System With Collisionless Embedding Table，RecSys 2022 研讨会
- [Versioned Late Materialization for Ultra-Long Sequence Training in Recommendation Systems at Scale][meta-vlm]，Meta，arXiv 2026

文章：

- Netflix Tech Blog，[Distributed Time Travel for Feature Generation][netflix]，2016 年。
- Uber Engineering，[Meet Michelangelo][uber]，2017 年。
- 美团技术团队，[外卖广告大规模深度学习模型工程实践][meituan-ad]，2022 年。特征快照和样本库的规模与做法。
- 美团技术团队，[TensorFlow 在推荐系统中的分布式训练优化实践][meituan-tf]，2021 年。

[netflix]: http://techblog.netflix.com/2016/02/distributed-time-travel-for-feature.html
[uber]: https://www.uber.com/us/en/blog/michelangelo-machine-learning-platform/
[xdl]: https://dlp-kdd.github.io/dlp-kdd2019/assets/pdf/a6-jiang.pdf
[baidu-gpu]: https://arxiv.org/abs/2003.05622
[zionex]: https://arxiv.org/abs/2104.05158
[persia]: https://arxiv.org/abs/2111.05897
[picasso]: https://arxiv.org/abs/2204.04903
[monolith]: https://arxiv.org/abs/2209.07663
[meta-vlm]: https://arxiv.org/abs/2604.24806
[meituan-ad]: https://tech.meituan.com/2022/07/06/LargeScaleDeepLearningModel-EngineeringPractice-in-MTWaimaiad.html
[meituan-tf]: https://tech.meituan.com/2021/12/09/meituan-tensorflow-in-recommender-systems.html
