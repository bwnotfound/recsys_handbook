---
title: 视频：短视频、长视频与直播
module: 场景 · 视频
verified: '2026-11'
milestones:
  - year: 2015
    name: Netflix 的推荐系统
    org: Netflix
    venue: ACM TMIS
    link: https://doi.org/10.1145/2843948
    summary: 首页由很多行组成，每一行由不同的算法驱动，再由页面生成算法选行、排行。用留存来衡量推荐的价值。
    adoption: mainstream
    key: true
  - year: 2022
    name: 端上重排
    org: 快手
    venue: CIKM 2022
    link: https://arxiv.org/abs/2208.09577
    summary: 服务端一次多返回几条，手机上的小模型根据刚发生的行为重新排序，决定下一条播什么。
    adoption: deployed
  - year: 2023
    name: RLUR
    org: 快手
    venue: WWW 2023
    link: https://arxiv.org/abs/2302.01724
    summary: 用强化学习按请求输出多目标融合的权重，优化的是用户多久以后再回来。
    adoption: deployed
    key: true
  - year: 2024
    name: MMBee
    org: 快手
    venue: KDD 2024
    link: https://arxiv.org/abs/2407.00056
    summary: 直播的打赏预估。用 30 秒片段的画面、语音和评论表示直播间此刻的内容。
    adoption: deployed
  - year: 2024
    name: Moment&Cross
    org: 快手
    venue: arXiv
    link: https://arxiv.org/abs/2408.05709
    summary: 直播模型的样本上报从 5 分钟缩短到 30 秒，并把用户在短视频里的兴趣迁移到直播。
    adoption: deployed
    key: true
  - year: 2025
    name: Netflix 的基础模型
    org: Netflix
    venue: 技术博客
    link: https://netflixtechblog.com/foundation-model-for-personalized-recommendation-1a0bd8e02d39
    summary: 用一个自回归的大模型预测用户的下一个互动，取代多个专用模型。
    adoption: deployed
  - year: 2026
    name: UTIS
    org: Meta
    venue: 技术博客
    link: https://engineering.fb.com/2026/01/14/ml-applications/adapting-the-facebook-reels-recsys-ai-model-based-on-user-feedback/
    summary: 随机向用户发问卷，用回答训练一个对齐层，修正时长和点赞与真实兴趣之间的偏差。
    adoption: deployed
    key: true
  - year: 2026
    name: OneLive
    org: 快手
    venue: arXiv
    link: https://arxiv.org/abs/2602.08612
    summary: 直播的生成式推荐。直播间的语义 ID 每 30 秒按当前内容重新生成。
    adoption: emerging
---

# 视频：短视频、长视频与直播

::: tip 本章要点
- 视频推荐有四种形态，系统差别很大：单列上下滑的短视频、双列点选的短视频、长视频、直播。差别首先来自有没有“点击”这个信号。
- 单列短视频里每条内容都自动播放，没有点击。模型预估的是时长、完播和各种互动，业务看的是留存和日活。预估值与业务目标之间隔得很远，多目标融合和长期价值是这个场景的重点。
- 直播的内容边播边变，物品的表示要按几十秒的粒度更新。长视频的目录小、单次消费长，重点在首页的编排。
:::

## 四种形态

| 形态 | 怎样交互 | 代表产品 | 有没有点击 |
|---|---|---|---|
| 单列短视频 | 全屏自动播放，上滑切到下一条 | 抖音、TikTok、快手精选、Shorts、Reels | 没有。每次曝光都已经播放 |
| 双列短视频 | 看封面，点进去看 | 快手发现页、小红书 | 有。封面和标题决定点不点 |
| 长视频 | 多行的首页，选一部看几十分钟到几小时 | Netflix、YouTube、爱奇艺 | 有，但点了不等于满意 |
| 直播 | 点进直播间，内容实时变化 | 快手、抖音的直播 | 有。之后是停留、关注、打赏、购买 |

同一个产品里常常几种形态并存。快手既有单列也有双列，直播间还会混排在单列的短视频流里。

## 时间线

<Timeline />

## 与其他场景的差别

**目标。** 单列短视频没有点击率可以优化。模型同时预估时长、完播、点赞、关注、评论、转发、划走，任务可以到二十多个，再合成一个排序分。业务最终看的是留存和日活，这两个指标没有哪一个预估任务直接对应。

**反馈。** 信号多而且来得快，每条视频几秒到几十秒就有结果。问题在含义不清：用户划走一条视频，可能是不喜欢，也可能只是看够了。快手的一篇论文专门研究了怎样从划走里识别负反馈。

**供给。** 内容由创作者上传，数量大，更替快。新视频是常态，冷启动是主要问题之一。快手的一篇论文把“发布不到 24 小时、播放不到 5 万次”定义为冷启动视频。长视频相反，目录小而稳定。直播的候选是此刻正在播的直播间。

**时效。** 单列里用户几秒钟就划到下一条，下一条必须已经准备好。服务端拿到上一条的反馈再决策，往往来不及。

**链路。** 单列是持续的请求，每次返回一小批。长视频的首页是多行的页面，要决定出哪些行、行内怎么排、行与行怎么排，不是一条列表。

## 没有点击时优化什么

第一步是把时长这类连续的目标预估好。视频越长，观看时间天然越长，直接回归会偏向长视频。快手的 D2Q、TPM、CREAD 是这方面的系列工作，见[卡片](../cards/watch-time.md)。

第二步是把多个预估值合成一个排序分。各种融合方式和搜参办法见 [2.6 节](../ranking/multi-task.md)和[多目标融合：公式、搜参与离线评估](../ranking/notes/fusion-details.md)。

## 留存与长期价值

融合的权重怎么定，决定了系统实际在优化什么。快手的 [RLUR][rlur] 把权重交给强化学习。

$$
s_i=\sum_{k=1}^{8} a_k\,\hat p_{i,k}
$$

| 符号 | 含义 |
|---|---|
| $s_i$ | 第 $i$ 个候选的排序分 |
| $\hat p_{i,k}$ | 第 $k$ 个预估任务给它的预估值。8 个任务是时长、短播、长播、点赞、关注、转发、评论、进入主页 |
| $a_k$ | 策略网络针对这次请求输出的权重，取值在 0 到 4 之间 |

策略的目标是让用户两次访问之间的间隔尽量短。留存是延迟几小时到几天才知道的信号，而且受很多因素影响，论文用了三个办法处理：用预测的回访间隔给回报做归一化，高活跃和低活跃用户分开训练，对偏离日志策略太远的样本降权。

线上的对照组是用搜索方法调出来的固定权重。实验做了一百天左右，日活提升约 0.2%，次日留存提升约 0.05%。这些数字读自论文的图，是近似值。论文说在快手的规模上，留存 0.01% 的变化就已经显著。

腾讯的 [BatchRL-MTF](../cards/batchrl-mtf.md) 是同类的做法。

## 预估值与满意度的差距

时长长、点了赞，不一定代表用户满意。Meta 2026 年的[博客][utis]直接把时长和点赞称为有噪声的代理指标，并介绍了 Reels 上的做法。

每天随机抽一部分会话，弹出一道题，问这个视频在多大程度上符合用户的兴趣，1 到 5 分。回答量很小，而且愿意回答的用户不是随机的，要做抽样和无应答的加权。再用这些回答训练一个轻量的对齐层，输入是主模型已有的各个预估值。对齐层的输出进入精排的融合公式，也作为召回模型的蒸馏目标。

线上一千万以上用户的实验里，高分评价增加 5.4%，低分评价减少 6.8%，总互动增加 5.2%。

## 即时兴趣与端上重排

快手的[做法][ondevice]是服务端一次返回 9 条，手机上运行一个约 130 万参数的小模型。它能拿到服务端还没收到的信息：刚看过的那条看了多久、有没有互动、当前的网络状况。它据此在这 9 条里重新排序，决定下一条播什么。

线上对比没有端上重排的版本，有效播放提升 1.28%，点赞提升 8.2%，关注提升 13.6%。点赞和关注是稀疏的指标，相对提升看起来大。

## 冷启动与创作者

新视频的分发关系到创作者是否留下来，这是内容平台特有的考虑。冷启动的一般做法见 [5.5 节](../evaluation/explore-coldstart.md)。

近两年快手公开的几项工作把问题反过来看：以前是给用户找视频，现在是给每个新视频找合适的用户，并保证它得到一定的曝光机会。2026 年发表的 [DIF][dif] 用内容相近的热门视频为新视频生成伪标签，线上新视频的有效播放提升 2.3%，时长提升 2.9%。

## 直播

直播与短视频的差别有三点。

**内容在变。** 一个直播间十分钟前在聊天，现在在卖货。用历史统计表示它是滞后的。快手的几项工作都以 30 秒为粒度。[MMBee][mmbee] 取 30 秒片段的画面、语音和评论做多模态表示。[Moment&Cross][moment] 把训练样本的上报窗口从 5 分钟缩短到 30 秒，时长提升 4.1%。另一项工作每 30 秒采样直播间的统计序列，预测接下来的走势，再把预测值交给精排。

**深层目标很稀疏。** 进入直播间以后的关注、打赏、购买都很少。MMBee 的论文提到，平均每个用户打赏过的主播只有 0.3 个。

**可以借用短视频的行为。** 用户看直播的历史短，看短视频的历史长。Moment&Cross 从短视频的行为里检索与当前主播相关的部分，点击提升 2.2%，打赏次数提升 6.9%。

## 长视频

Netflix 2015 年的[论文][netflix15]描述了首页的结构：几十行，每行一个主题，由不同的算法生成，再由一个页面生成算法决定出哪些行、怎样排列。它用留存和播放转化来衡量推荐的价值。

长视频一次消费的成本高，用户选之前会看很久。封面和行的标题对选择的影响很大，Netflix 的封面个性化见 [5.1 节](../evaluation/offline-eval.md)。

2025 年 Netflix 的[博客][netflix-fm]介绍了用一个大模型取代多个专用模型的做法，没有给出实验数字。2026 年的一篇论文用语言模型做排序，线上核心指标提升 0.006%，论文称在 Netflix 的规模下显著。成熟系统上的增量已经很小。

::: info 说明
Netflix 的论文和两篇博客我没能直接打开，这一节的内容来自转述，没有引用其中的具体数字。
:::

## 2025 年以后

- 短视频的级联链路被端到端的生成式模型替代，见 OneRec 的[卡片](../cards/onerec.md)。直播的对应版本是 [OneLive][onelive]，线上曝光提升 1.3%，时长提升 0.6%。
- 问卷这类直接的满意度信号开始进入排序。
- 冷启动的视角从用户换到视频。

## 与精排的关系

单列短视频的精排预估的任务最多，各任务之间的冲突也最明显，[2.6 节](../ranking/multi-task.md)的专家与门控失效问题主要来自这个场景。

精排的预估值并不直接决定排序。中间隔着融合公式和它的权重，这一层在短视频里与精排模型本身同样重要。

## 对以完单为目标的物品 Feed 的参考

留存和完单有一点相似：都是延迟的、离预估值较远的目标。RLUR 处理延迟回报的几个办法可以参考，例如按用户活跃度分开训练。<Badge type="warning" text="判断" />

冷启动的定义可以借用它的形式：按“上架多久、曝光多少”两个条件划定新物品，单独看它们的指标。

端上重排需要客户端配合，问卷需要有触达用户的渠道。这两项是否适用取决于产品形态。

完单这个目标比时长干净得多。视频场景里“预估准了但用户不满意”的问题，在这里对应的是“下了单又取消”，可以直接放进目标里，见 [2.7 节](../ranking/conversion.md)。<Badge type="warning" text="判断" />

## 小结

| 形态 | 主要的难点 | 公开的做法 |
|---|---|---|
| 单列短视频 | 没有点击；预估值离留存很远 | 时长去偏；多目标融合；强化学习调权重；问卷对齐 |
| 双列短视频 | 与图文信息流接近 | 见 [7.4 节](./content-feed.md) |
| 长视频 | 目录小，单次消费长 | 页面编排；封面个性化 |
| 直播 | 内容实时变化；深层目标稀疏 | 30 秒粒度的内容表示和样本上报；借用短视频行为 |

**自测**

1. 单列短视频为什么没有点击率可以优化？它用什么代替？
2. RLUR 的强化学习输出的是什么，优化的是什么？
3. 直播推荐为什么要按 30 秒的粒度更新？

::: details 参考答案
1. 每条视频都是自动播放的，没有“点不点”这个动作。代替它的是时长、完播、点赞、关注、划走等多个信号，各自预估以后融合。
2. 输出的是一组融合权重，每次请求一组。优化的是用户两次访问之间的间隔，也就是留存。
3. 直播间的内容随时在变，几分钟前的统计已经不能代表现在。画面、评论和各种实时统计都要按很短的窗口更新。
:::

## 参考

论文：

- [The Netflix Recommender System: Algorithms, Business Value, and Innovation][netflix15]，Netflix，ACM TMIS 2015
- [Real-time Short Video Recommendation on Mobile Devices][ondevice]，快手，CIKM 2022
- [Reinforcing User Retention in a Billion Scale Short Video Recommender System][rlur]，快手，WWW 2023
- [Learning from Negative User Feedback and Measuring Responsiveness for Sequential Recommenders][skip]，快手，CIKM 2023
- [MMBee][mmbee]，快手，KDD 2024
- [Moment&Cross][moment]，快手，arXiv 2024
- [LiveForesighter][foresighter]，快手，arXiv 2025
- [DIF][dif]，快手，KDD 2026
- [OneLive][onelive]，快手，arXiv 2026
- [GenRec][genrec]，Netflix，arXiv 2026

文章：

- Engineering at Meta，[Adapting the Facebook Reels RecSys AI model based on user feedback][utis]，2026 年。问卷怎样抽样、加权、对齐，写得很清楚。
- Netflix Tech Blog，[Foundation Model for Personalized Recommendation][netflix-fm]，2025 年。

[netflix15]: https://doi.org/10.1145/2843948
[ondevice]: https://arxiv.org/abs/2208.09577
[rlur]: https://arxiv.org/abs/2302.01724
[skip]: https://arxiv.org/abs/2308.13249
[mmbee]: https://arxiv.org/abs/2407.00056
[moment]: https://arxiv.org/abs/2408.05709
[foresighter]: https://arxiv.org/abs/2502.06557
[dif]: https://arxiv.org/abs/2606.19658
[onelive]: https://arxiv.org/abs/2602.08612
[genrec]: https://arxiv.org/abs/2608.10257
[utis]: https://engineering.fb.com/2026/01/14/ml-applications/adapting-the-facebook-reels-recsys-ai-model-based-on-user-feedback/
[netflix-fm]: https://netflixtechblog.com/foundation-model-for-personalized-recommendation-1a0bd8e02d39
