---
title: Push 与通知
module: 场景 · Push
verified: '2026-11'
milestones:
  - year: 2018
    name: 通知的音量控制
    org: Pinterest
    venue: KDD 2018
    link: https://doi.org/10.1145/3219819.3219906
    summary: 预估“每周发 k 条时用户活跃的概率”，按多发一条的边际价值分配发送量。发得更少，点击率更高，日活不降。
    adoption: deployed
    key: true
  - year: 2019
    name: 发送时机的生存分析
    org: LinkedIn
    venue: WSDM 2019
    link: https://arxiv.org/abs/2207.03099
    summary: 用生存模型估计“现在发”比“再等等”多带来多少访问，据此决定发送时机。
    adoption: deployed
  - year: 2020
    name: 通知模板的赌博机
    org: Duolingo
    venue: KDD 2020
    link: https://research.duolingo.com/papers/yancey.kdd20.pdf
    summary: 把通知模板当作赌博机的臂，最近用过的模板被压低，过一段时间再恢复。
    adoption: deployed
    key: true
  - year: 2022
    name: 通知的离线强化学习
    org: LinkedIn
    venue: KDD 2022
    link: https://arxiv.org/abs/2207.03029
    summary: 把“发还是不发”建成序列决策，奖励里有访问、点击和发送量的惩罚。保守的 Q 学习是上线的关键。
    adoption: deployed
    key: true
  - year: 2022
    name: 用增量筛选通知
    org: Meta
    venue: 技术博客
    link: https://engineering.fb.com/2022/10/31/ml-applications/instagram-notification-management-machine-learning/
    summary: 估计发与不发时用户活跃概率的差，只发增量高的。数据来自随机丢弃一半通知的实验。
    adoption: deployed
    key: true
  - year: 2022
    name: 发送时间的线性规划
    org: Uber
    venue: 技术博客
    link: https://www.uber.com/us/en/blog/how-uber-optimizes-push-notifications-using-ml/
    summary: 预估每条通知在每个时间发出后 24 小时内下单的概率，用整数线性规划在频次约束下分配。
    adoption: deployed
  - year: 2025
    name: 通知的多样性惩罚
    org: Meta
    venue: 技术博客
    link: https://engineering.fb.com/2025/09/02/ml-applications/a-new-ranking-framework-for-better-notification-quality-on-instagram/
    summary: 候选与最近发过的通知越相似，分数被乘上越小的系数。
    adoption: deployed
  - year: 2026
    name: STEPS
    org: 抖音
    venue: arXiv
    link: https://arxiv.org/abs/2608.01949
    summary: 系统既决定这一次发不发，也决定下一次什么时候再来判断。奖励里有关闭通知权限的负项。
    adoption: deployed
    key: true
---

# Push 与通知

::: tip 本章要点
- Push 由系统主动发起，用户没有发请求。系统要决定四件事：发不发，发哪一条，什么时候发，走哪个渠道。
- 发得太多，用户会关掉通知权限，这个损失很难挽回。发送量本身是要优化的变量。评价一条通知要看它带来的增量，只看点击率不够。
- 公开的做法大致有三类：把频次当预算做约束优化，用增量模型决定发不发，用强化学习做逐次的决策。
:::

## 场景的特点

这一章说的通知包括系统推送、应用内的通知、邮件和短信。用户看到的是锁屏或通知栏里的一条消息，可以点开、忽略，也可以关掉通知权限。

| 方面 | Push 的情况 | 带来的问题 |
|---|---|---|
| 触发 | 系统主动，由事件触发或定时生成 | 多出“发不发”“何时发”两个决策 |
| 展示 | 一次一条 | 没有同屏多条的重排；多样性要对照最近发过的 |
| 目标 | 回访、活跃天数、下单。点击只是中间的一步 | 点击率高不代表有增量 |
| 负反馈 | 关闭通知、退订、卸载。很少，而且滞后 | 是多条通知累积的结果，难以归到某一条上 |
| 候选 | 来自各条业务线：交易提醒、社交互动、内容推荐、营销 | 各方争用同一份频次额度 |
| 约束 | 每日上限、最小间隔、静默时段、通道的限制 | 调度是带约束的分配问题 |

链路的形态也不同。Twitter 开源的推送服务分为候选生成、轻量排序、精细排序、质量控制几段。其他公开的系统在这之后还有发送的决策和调度，合起来大致如下。

```mermaid
flowchart LR
  A[候选：事件触发<br/>或定时生成] --> B[排序：发哪一条]
  B --> C[过滤：质量、去重、<br/>频次上限]
  C --> D{发不发}
  D -->|发| E[何时发]
  D -->|不发| F[放回队列或丢弃]
```

消息发出也不等于送达。以 Android 的 FCM 通道为例，设备离线期间，同一个折叠键的消息只保留最后一条，最多保留 4 个不同的折叠键，不可折叠的消息最多积压 100 条。

## 时间线

<Timeline />

## 发多少

Pinterest 2018 年的[论文][pin-volume]把频次当作预算来分配。模型预估的是“这一周给用户 $u$ 发 $k$ 条通知时，他活跃的概率”。多发一条的价值是两个概率的差。

$$
\Delta(u,k)=p(a\mid u,k+1)-p(a\mid u,k)
$$

| 符号 | 含义 |
|---|---|
| $u$ | 用户 |
| $k$ | 这一周的发送条数 |
| $a$ | 用户在这一周活跃 |
| $\Delta(u,k)$ | 第 $k+1$ 条通知的边际价值 |

例如某个用户每周发 3 条时活跃的概率是 40%，发 4 条是 42%，发 5 条是 42.5%。第 4 条值 2 个百分点，第 5 条只值 0.5 个百分点。另一个用户从 1 条加到 2 条，活跃的概率从 10% 升到 16%。总量有限时，这一条应该发给后一个用户。

边际递减由模型从数据里学出来，不假设各条通知相互独立。系统 2017 年上线。与原来的方案相比，只接收 push 的用户发送量 −6%，点击率 +11%，日活 +1%。发送量从高活跃用户转给了低活跃用户。

LinkedIn 同年的[论文][li-volume]也把参与度和发送量写成约束优化，并做成近实时的决策。它的线上数字我没有读到。

## 发不发：看增量

点击率高的通知不一定值得发。Instagram 2022 年的[博客][ig-uplift]讲了每日摘要通知的例子：按点击率筛选，通知会集中发给高活跃的用户，这些人不收通知也会打开应用看到同样的内容。

博客的做法是把目标换成增量，也就是发与不发两种情况下用户活跃概率的差。数据来自一个随机实验：符合条件的通知有 50% 的概率被丢弃。用这份数据训练增量模型，再把模型的分数映射成分位数，按固定的比例发送。博客没有给具体数字，只说发送量明显减少，参与度没有下降。

增量模型的一般方法见 [5.4 节](../evaluation/causal-uplift.md)。

## 逐次决策

一条通知的效果取决于之前发过什么，把功劳归到单条通知上并不准确。LinkedIn 2022 年的两篇论文把它建成序列决策，每次的动作是发或者不发，不发的通知放回队列。

第一篇[论文][li-rl]的奖励是之后 4 小时内用户是否访问。状态里有未读数、队列长度、过去 24 小时的发送数。线上一周，会话 +0.30%，通知量 −3.49%，点击率 +4.53%。

第二篇[论文][li-morl]的奖励由访问、预估的点击价值和发送量惩罚三项组成，每发一条扣一分。它报告了一组对比。

| 方法 | 会话 | 发送量 | 点击率 |
|---|---|---|---|
| Double DQN | 不显著 | +7.72% | −7.79% |
| 加上保守的 Q 学习 | +0.24% | −1.73% | +2.26% |

对照组是原来的监督模型。只用离线日志训练时，普通的 Q 学习会高估日志里没有出现过的动作，结果是多发。保守的 Q 学习压低这种高估。训练数据来自一小部分用户上的随机探索。

Twitter 2022 年的[论文][tw-rl]用模型预测一次发送对之后几天行为的影响，报告发得更少、打开率更高，没有给具体数字。

Duolingo 2020 年的[论文][duolingo]解决的是另一个问题：反复使用同一个文案模板，效果会下降。它把模板作为赌博机的臂，最近用过的模板被压低，隔一段时间恢复。论文的线上数字我只看到几个互相不一致的转述，这里不引用。

## 何时发

- **现在发还是等一等。** LinkedIn 2019 年的[论文][li-survival]用生存模型估计，与继续等待相比，现在发出能让用户在一段时间内访问的概率增加多少。等待期间用户又收到别的通知时，按删失处理，避免把访问算到前一条上。线上一周，与立即发送相比会话 +1.86%。
- **按时段分配。** 快手的 [TIM][tim] 把一天分成若干时段，预估用户在每个时段的点击率，把当天的配额按比例分到各个时段。线上日活 +0.100%，点击率 +1.217%，发送量不变。
- **带约束的分配。** Uber 2022 年的[博客][uber]为每个“通知加时间”的组合预估 24 小时内下单的概率，再用整数线性规划为每个用户选出最好的组合。约束包括每天的条数上限、两条之间的最小间隔、商家的营业时间。博客说实验效果很好，没有给数字。它的目标是下单，与本书读者的场景最接近。

## 不重复

Push 一次只展示一条，多样性要对照最近已经发过的通知。Instagram 2025 年的[博客][ig-div]给出了一个乘法形式的惩罚。

$$
s(c)=R(c)\prod_{i=1}^{m}\bigl(1-w_i\,p_i(c)\bigr)
$$

| 符号 | 含义 |
|---|---|
| $R(c)$ | 候选通知 $c$ 原来的相关性分数 |
| $i$ | 相似度的维度：内容、作者、通知类型、所属的产品位置 |
| $p_i(c)$ | 在这个维度上，候选与最近发过的通知的最大相似度 |
| $w_i$ | 这个维度的惩罚强度，在 0 到 1 之间 |

例如原来的分数是 0.8。候选的作者与昨天发过的一条相同，作者维度的相似度是 1，惩罚强度 0.5，这一项是 0.5。内容的相似度是 0.4，惩罚强度 0.5，这一项是 0.8。最后的分数是 0.8 × 0.5 × 0.8 = 0.32。

博客说上线以后每天的通知量明显下降，点击率上升，没有给具体数字。

## 2025 年以后

- **从预先规划改为在线的逐次决策。** 抖音的 [STEPS][steps] 把已有的做法归成两类：离线规划好每个用户的频次和时间，或者按固定间隔轮询。前一类不能实时调整，后一类要在计算开销和时机之间取舍。STEPS 让系统自己决定下一次什么时候再做判断，另有一个轻量的过滤模块拦掉没有必要的触发。奖励里把关闭通知权限作为负项。线上活跃天数 +0.2843%，关闭权限的比例 −1.9089%，过滤模块减少了 79.42% 的计算。
- **文案由模型生成。** 快手的 [PushGen][pushgen] 用大语言模型生成文案，用分类提示词控制风格，再用一个打分模型从多个候选里选。打分模型的训练数据来自小流量实验里文案的成对比较。线上整体点击率 +4.026%。
- **内容也由生成式模型选。** 快手 2026 年的 [HGenPush][hgenpush] 用生成式推荐一次生成要推的视频和作者，日活 +0.181%。

## 与精排的关系

Push 里“发哪一条”这一步与信息流的精排相似，用的是同一类模型。差别在后面：精排的分数要经过增量的判断、频次的约束和时间的调度，才决定是否发出。

Push 也是信息流的入口。它带来的访问会进入信息流的训练数据，评估时要注意两边的指标是否重复计算。<Badge type="warning" text="判断" />

## 对以完单为目标的物品 Feed 的参考

- **看增量。** 把“这个点位带来的完单”与“本来就会发生的完单”分开。办法与 Instagram 相同：保留一部分随机不展示的流量作对照。见 [5.4 节](../evaluation/causal-uplift.md)。<Badge type="warning" text="判断" />
- **边际递减。** 同一个用户被多个点位、多次曝光触达时，可以用“多一次触达增加多少完单概率”来估计每一次的价值。<Badge type="warning" text="判断" />
- **乘法的多样性惩罚。** 实现成本低，可以用在同一个用户前后两次请求之间。
- **Uber 的例子。** 以下单为标签，再做带约束的调度，是公开资料里与完单目标最接近的 Push 系统。

发不发、何时发这两层依赖系统主动发起，用户请求式的 Feed 没有对应的环节。

## 小结

| 决策 | 公开的做法 | 代表工作 |
|---|---|---|
| 发多少 | 把频次当预算，按边际价值分配 | Pinterest 2018 |
| 发不发 | 增量模型；强化学习的逐次决策 | Instagram 2022、LinkedIn 2022、STEPS |
| 发哪一条 | 排序模型，加上与近期通知的多样性惩罚 | Instagram 2025 |
| 何时发 | 生存模型；按时段分配配额；整数线性规划 | LinkedIn 2019、TIM、Uber 2022 |
| 怎么写 | 模板的赌博机；大语言模型生成加打分 | Duolingo 2020、PushGen |

**自测**

1. 为什么点击率高的通知不一定值得发？
2. Pinterest 怎样决定把有限的发送量分给谁？
3. LinkedIn 的离线强化学习里，普通的 Q 学习出了什么问题？

::: details 参考答案
1. 点击率高的通知常常发给了本来就会打开应用的高活跃用户。发与不发的结果相同，没有增量，还消耗了频次额度。
2. 预估每个用户在不同的周发送量下活跃的概率，计算多发一条的边际价值，把发送量分给边际价值高的用户。结果是发送量从高活跃用户转向低活跃用户。
3. 它只用离线日志训练，高估了日志里没有出现过的动作，上线以后发送量增加，点击率下降。加上保守的 Q 学习以后，发送量减少，会话增加。
:::

## 参考

论文：

- [Notification Volume Control and Optimization System at Pinterest][pin-volume]，Pinterest，KDD 2018
- [Near Real-time Optimization of Activity-based Notifications][li-volume]，LinkedIn，KDD 2018
- [A State Transition Model for Mobile Notifications via Survival Analysis][li-survival]，LinkedIn，WSDM 2019
- [A Sleeping, Recovering Bandit Algorithm for Optimizing Recurring Notifications][duolingo]，Duolingo，KDD 2020
- [Offline Reinforcement Learning for Mobile Notifications][li-rl]，LinkedIn，arXiv 2022
- [Multi-objective Optimization of Notifications Using Offline Reinforcement Learning][li-morl]，LinkedIn，KDD 2022
- [Should I Send This Notification?][tw-rl]，Twitter，arXiv 2022
- [TIM][tim]，快手，arXiv 2024
- [PushGen][pushgen]，快手，WSDM 2026
- [HGenPush][hgenpush]，快手，arXiv 2026
- [STEPS][steps]，抖音，arXiv 2026

文章：

- Engineering at Meta，[Improving Instagram Notification Management with Machine Learning and Causal Inference][ig-uplift]，2022 年。为什么用增量代替点击率，数据怎样采集，发送比例怎样控制。
- Engineering at Meta，[A New Ranking Framework for Better Notification Quality on Instagram][ig-div]，2025 年。
- Uber Engineering，[How Uber Optimizes the Timing of Push Notifications][uber]，2022 年。线性规划的写法和调度系统的结构。
- Firebase，[Understanding message delivery][fcm]。折叠、优先级和送达统计的官方说明。

[pin-volume]: https://doi.org/10.1145/3219819.3219906
[li-volume]: https://doi.org/10.1145/3219819.3219880
[li-survival]: https://arxiv.org/abs/2207.03099
[duolingo]: https://research.duolingo.com/papers/yancey.kdd20.pdf
[li-rl]: https://arxiv.org/abs/2202.03867
[li-morl]: https://arxiv.org/abs/2207.03029
[tw-rl]: https://arxiv.org/abs/2202.08812
[tim]: https://arxiv.org/abs/2406.07067
[pushgen]: https://arxiv.org/abs/2512.14490
[hgenpush]: https://arxiv.org/abs/2607.03362
[steps]: https://arxiv.org/abs/2608.01949
[ig-uplift]: https://engineering.fb.com/2022/10/31/ml-applications/instagram-notification-management-machine-learning/
[ig-div]: https://engineering.fb.com/2025/09/02/ml-applications/a-new-ranking-framework-for-better-notification-quality-on-instagram/
[uber]: https://www.uber.com/us/en/blog/how-uber-optimizes-push-notifications-using-ml/
[fcm]: https://firebase.google.com/docs/cloud-messaging/understand-delivery
