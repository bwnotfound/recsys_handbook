---
title: 特征的处理与取舍
module: 数据与训练 · 特征
depth: deep
verified: '2026-12'
milestones:
  - year: 2016
    name: YouTube 深度推荐
    org: Google
    venue: RecSys 2016
    link: https://research.google.com/pubs/archive/45530.pdf
    summary: 数值特征按分位数归一化，再加平方和开方两项一起输入。低频的类别取值映射到零向量。
    adoption: mainstream
  - year: 2018
    name: Airbnb 搜索的深度学习经验
    org: Airbnb
    venue: KDD 2019
    link: https://arxiv.org/abs/1810.09591
    summary: 给出数值特征的归一化规范，用分布是否平滑来发现特征里的错误。
    adoption: mainstream
    key: true
  - year: 2020
    name: COLD
    org: 阿里
    venue: DLP-KDD 2020
    link: https://arxiv.org/abs/2007.16122
    summary: 用可学习的权重给特征组排序，在算力约束下挑出要用的特征。
    adoption: deployed
  - year: 2023
    name: SHARK
    org: 快手
    venue: CIKM 2023
    link: https://arxiv.org/abs/2308.09395
    summary: 用损失的一阶近似给特征域打分并裁剪，配合量化，存储减少 70%。
    adoption: deployed
    key: true
  - year: 2025
    name: ShuffleGate
    org: B 站
    venue: arXiv
    link: https://arxiv.org/abs/2503.09315
    summary: 训练时让每个特征在原值和打乱后的值之间学一个门控，门控接近 0 的特征删掉。
    adoption: deployed
  - year: 2026
    name: IEFF
    org: Meta
    venue: arXiv
    link: https://arxiv.org/abs/2605.00324
    summary: 下线特征时让它的覆盖率逐日衰减，不必等模型重训。
    adoption: deployed
  - year: 2026
    name: LO-FAR
    org: Meta
    venue: RecSys 2026
    link: https://arxiv.org/abs/2607.20873
    summary: 不跑模型，只看单个特征自身的预测力来排序，成本比打乱法低一到两个数量级。论文只有离线结果。
  - year: 2026
    name: FORTE
    org: Pinterest
    venue: arXiv
    link: https://arxiv.org/abs/2610.13806
    summary: 特征评估与下线的完整流程。指出单个特征的重要性不能相加，候选集要成组验证。
    adoption: deployed
    key: true
---

# 特征的处理与取舍

::: tip 本章要点
- 预处理要解决尺度和缺失两件事。数值特征的各种处理方式之间差距很小，公开对比里只有 0.1% 到 0.3% 的 AUC，先用分位数或对数就够。缺失值要和 0 区分开。
- 分桶边界、均值方差、词表这些从数据里算出来的量是模型的一部分，要随模型一起发布。它们在训练和线上不同步，是不一致的常见来源。
- 加特征只要有一个指标变好，删特征要求所有指标都不变差，所以特征只增不减。公开的下线案例里，删掉四到六成特征效果可以持平，驱动力是时延和成本。单个特征的重要性不能相加，删之前要成组验证。
:::

[上一章](./feature-production.md)讲特征怎样产出、怎样送到模型。这一章讲两件事：进模型之前怎样处理，以及一个特征该不该留。

## 数值特征

神经网络对输入的尺度敏感。Airbnb 的[经验文章][airbnb18]记录了一次失败：把原来给树模型用的特征原样交给神经网络，损失在训练中途不再下降，原因是特征没有归一化。他们后来的规范是让大部分取值落在 −1 到 1 之间，中位数对应 0。接近正态分布的特征减去均值再除以标准差。接近幂律分布的特征用下面的变换。

$$
\tilde x=\log\frac{1+x}{1+m}
$$

| 符号 | 含义 |
|---|---|
| $x$ | 特征的原始取值 |
| $m$ | 这个特征的中位数 |

例如某个计数特征的中位数是 9。取值 9 变成 0，取值 99 变成 $\ln 10\approx 2.3$，取值 0 变成 $-\ln 10\approx -2.3$。相差上百倍的原始值被压到了几个单位以内。

常见的处理方式有下面几种。

| 做法 | 适合的特征 | 代价 |
|---|---|---|
| 减均值除以标准差 | 分布接近正态 | 长尾时均值和标准差被极端值拉偏 |
| 取对数 | 计数、价格这类长尾特征 | 0 和负数要先处理 |
| 分位数归一化 | 通用 | 丢掉了绝对量级；分位点要随分布更新 |
| 分桶以后查 Embedding | 工业上最常见 | 边界两侧相近的取值得到不同的向量，同一个桶里差别很大的取值得到同一个向量 |
| 让模型学习数值的 Embedding | 人工规则维护不动时 | 多一组参数；线上证据都来自广告 |

分位数归一化的代表是 [YouTube 的论文][youtube]：把取值换成它在分布里的分位，落在 0 到 1 之间，再把它的平方和开方一起输入。论文说归一化对收敛至关重要，没有给单项的数字。

这几种做法哪种更好，公开的对比里没有一致的答案。[AutoDis](../cards/autodis.md) 的[论文][autodis]用同一个模型比较过。

| 做法 | Criteo | 论文的工业数据集 |
|---|---|---|
| 直接输入（两种写法） | 0.8104、0.8114 | 0.7259、0.7253 |
| 等距分桶 | 0.8125 | 0.7251 |
| 对数分桶 | 0.8138 | 0.7265 |
| 用树模型找边界 | 0.8130 | 0.7262 |
| AutoDis | 0.8152 | 0.7281 |

表里是离线 AUC。<Badge type="info" text="仅离线" /> 公开数据集上分桶都好于直接输入。工业数据集上等距分桶反而略低于直接输入。各种做法之间的差距在 0.1% 到 0.3%。

学习式的做法有两条线上证据，对照组都是人工设定的分桶规则。AutoDis 在一个广告平台上点击率提升 2.1%。2026 年的 [DAES][daes] 在一个短视频平台上做了 7 天的实验，人均收入提升 2.3%。DAES 的论文还提到，他们试过 AutoDis，离线效果不如自己的生产基线，没有进入线上实验。

综合起来，数值特征的处理方式没有普适的赢家，换一种做法的收益通常不大。Google 的《[机器学习规则][rules]》第 20 条的建议是不要在分桶边界上想太多，用最基本的分位数就能拿到大部分收益。

::: details 延伸：流式训练时边界怎样维护
分桶边界和分位点是从一段历史数据里算出来的。流式训练时数据的分布在变，边界要跟着更新。DAES 的论文指出，边界一更新，同一个取值可能落到另一个桶里，查到另一个向量，相当于这个桶的含义变了。它的做法是在数据流上用蓄水池抽样持续估计分位点，再让取值按它在分位空间里的位置去组合一组可学习的向量，不再依赖固定的边界。

各家隔多久重算一次边界、重算以后怎样处理旧的 Embedding，我没有找到公开的数字。
:::

## 缺失值

缺失和 0 是两回事。一个物品近 7 天的点击数是 0，表示它展示过但没有人点。同一个特征缺失，可能是新物品，也可能是上游的数据没有到。

公开资料里的做法有三种。

**加一个指示位。** Yahoo 2010 年的搜索广告[论文][cheng]在点击反馈特征之外另加一个二值特征，标明这个值是否缺失。论文说新广告和新查询词经常没有点击反馈。

**用估计值代替默认值。** Airbnb 的新房源没有历史互动数据，原来的做法是填一个人工定的常量。他们[后来][airbnb20]改用地理上邻近、容量相同的房源的平均值，新房源的订单提升 14%。

**区分计数和比率。** 计数类的特征缺失时记成 0 通常没有问题。比率类的特征不行，展示次数是 0 的物品，点击率并不是 0。它应当取一个先验值，做法见[统计特征的口径](./notes/stat-features.md)。<Badge type="tip" text="共识" />

缺失值的另一面是监控：一个特征有多大比例的样本取到了默认值，这个比例有没有突然变化。见 [3.7 节](./data-quality.md)。

## 类别特征

类别特征的主要处理是查 Embedding 表，表怎样设计见 [2.2 节](../ranking/features-embedding.md)。这里补充两点。

**低频取值。** YouTube 的做法是按出现的频次保留前若干个取值，其余的都映射到零向量。阿里的 [DIN](../cards/din.md) [论文][din]比较过几种处理商品 ID 的方式：不用这个特征，AUC 是 0.5940；直接用，0.5959；只保留高频的 ID，0.5983；全部保留、按出现频次调节正则的强度，0.6031。过滤低频取值简单有效，代价是丢掉了大部分低频 ID 的信息。Embedding 表的准入阈值见[准入与淘汰](../ranking/notes/admission-eviction.md)。

**多值特征。** 一个用户的多个兴趣标签、一个物品的多级类目，一次有多个取值。基线做法是把各个取值的向量取平均或求和，YouTube 的论文用的是平均。取值带权重时按权重加权。再进一步是根据候选物品给每个取值分配不同的权重，这就是 [2.4 节](../ranking/sequence-basics.md)的目标注意力。

## 随模型发布的量

分桶的边界、归一化用的均值和标准差、类别特征的词表、统计特征平滑时用的先验值，这些量有一个共同点：它们是从训练数据里算出来的，线上打分时要用同一份。

它们容易被当成配置而不是模型的一部分，由此产生两类问题。<Badge type="warning" text="判断" />

- 训练和线上用的不是同一个版本。训练时用新算的边界，线上还在用旧的，同一个取值在两边对应不同的 Embedding。
- 更新以后模型没有跟着变。[3.6 节](./consistency.md)提到过，边界或词表一改，相当于换了一个特征。

稳妥的做法是把这些量和模型参数放在一起导出、一起上线、一起回滚。

模型内部的归一化层也有类似的情况。一篇针对流式训练的[基准研究][streamctr]发现，归一化这类因素在静态数据集上和在流式训练里的效果可能相反。批归一化在训练时用当前批次的统计量，线上用滑动平均，分布变化快的时候两者差得更远。

## 怎样检查处理得对不对

Airbnb 的同一篇文章给了两个办法。

**看分布是否平滑。** 文章说检查取值范围有用但不够，分布的平滑程度是发现错误的利器。正常的特征经过合适的变换以后，分布应当是平滑的，出现尖峰往往意味着有错。他们由此发现了两个问题：部分地区的价格用错了币种；住 28 天以上的订单，日志里记的是月价而不是日价。经纬度直接取值的分布很不规则，换成相对地图中心的偏移再取对数以后才平滑。

**缩放测试。** 在测试集上把某个特征乘以 2、3、4，看排序指标是否稳定。处理得当的模型对没见过的取值不应当剧烈反应。

## 时间线

<Timeline />

## 一个特征有多重要

决定特征去留之前要先评估它的作用。公开的方法有五类，成本相差一到两个数量级。

| 方法 | 做法 | 成本 | 已知的问题 |
|---|---|---|---|
| 去掉重训 | 去掉一个特征，重新训练，比较指标 | 每个特征训练一次 | 相关的特征会补位，差异常常落在离线指标的噪声里 |
| 打乱或置空 | 推理时把一个特征的取值在样本之间打乱，或者换成空值，看指标掉多少 | 每个特征做一遍前向 | 隐含了特征相互独立的假设；只测到单个特征的边际作用 |
| 梯度近似 | 用损失对特征的梯度估计把它换成平均值以后损失的变化 | 过一遍数据 | 线性近似有误差；拿平均值作基准会偏向一类样本 |
| 可学习的门控 | 训练时给每个特征学一个权重，权重小的删掉 | 随训练完成 | 权重会被后面的层补偿，不一定反映重要性 |
| 单特征预测力 | 不跑模型，只看这个特征单独能把标签预测到什么程度 | 约 2 个 CPU 小时 | 只在与别的特征配合时才起作用的特征会被低估 |

几类方法各有公开的使用记录。

- **去掉重训和打乱。** Airbnb 两种都试过。逐个去掉特征重训，差异与离线指标平常的波动差不多。打乱法得出的排名不合理，例如“房间数”成了预测预订概率最重要的特征之一，文章认为原因是这个方法假设特征之间相互独立。
- **梯度近似。** 快手的 SHARK 用它裁剪 Embedding 表。论文给了工业数据上的耗时：打乱法打分要 6 小时，它只要 1 小时。
- **门控。** 阿里的 [COLD](../cards/cold.md) 用它给粗排挑特征。B 站的 ShuffleGate 把门控和打乱结合起来：门控接近 0 表示这个特征换成随机噪声也没有影响，可以删。
- **单特征预测力。** Meta 的 LO-FAR 用于广告模型的稀疏特征。论文说它的算力花费不到 100 美元，打乱法和另一种基线各要多个 GPU 天、超过 4000 美元。它只有离线结果，论文也说明排序结果不能直接当作上线的依据，裁剪以后要完整重训来验证。

中科大与华为诺亚的 [FairFS][fairfs]（WWW 2026）分析了门控和梯度两类方法的偏差，提出了修正的办法。它的线上实验里，对照组的特征集是另一种自动方法选出来的，两者的差别见下一节的表。

::: details 深入：SHARK 的打分公式
把特征域 $i$ 的向量换成它在全体样本上的平均值，损失大约变化多少。

$$
s_i=\frac1N\sum_{x}\frac{\partial \mathcal L(x)}{\partial v_i}\cdot\big(\bar v_i-v_i(x)\big)
$$

| 符号 | 含义 |
|---|---|
| $v_i(x)$ | 样本 $x$ 上特征域 $i$ 的向量 |
| $\bar v_i$ | 这个特征域在全体样本上的平均向量 |
| $\mathcal L(x)$ | 样本 $x$ 的损失 |
| $N$ | 样本数 |

求和里的每一项是梯度与位移的内积。$s_i$ 越大说明把这个特征抹平以后损失升得越多，特征越重要。得分最低的表先删。论文说二阶近似的效果相近，所以用了更便宜的一阶。
:::

### 单个特征的重要性不能相加

Pinterest 的 [FORTE][forte] 给出了一组数字。在一个模型的 189 组特征上，把每一组单独打乱，各自造成的指标下降加起来是 6.55%。把它们全部一起打乱，实际测到的下降是 3.08%。按固定的顺序一组一组累加着打乱，下降在加到第 64 组时达到 3.90%，之后反而回落。累加的过程里有 38.6% 的步骤，多打乱一组以后指标是回升的。

这说明特征之间有大量的重叠和交互。“这 50 个特征每个都只值 0.01%，一起删掉损失 0.5%”这样的推算不成立，实际的损失可能小得多，也可能大得多。候选集定下来以后，要把它们一起打乱再测一次。

论文还给了一个实用的数字：用约 15 万条样本，每个特征只打乱一次，得到的排名与多次打乱的结果已经高度一致，秩相关在 0.91 到 0.96 之间，前 20 名的重合度在 92% 以上。给特征排序不需要很大的评估集，也不需要反复打乱。

## 准入与下线

### 特征为什么只增不减

FORTE 的论文把原因概括为不对称：加一个特征，只要某个指标有收益就能上线；删一个特征，要求任何指标都不退步。删特征还要占用线上实验的流量，同时用到它的几个模型要协调。结果是特征越积越多。

Meta 的一篇[论文][dsi]统计过一个推荐模型的特征流转：6 个月里新提出了 14,614 个特征。又过了 6 个月，其中在用的有 1,650 个，已经废弃的有 1,933 个，其余停留在实验和测试状态。

### 公开的下线案例

| 来源 | 删了多少 | 结果 |
|---|---|---|
| Pinterest 搜索相关性模型 | 111 个里删 48 个 | 参数 −2.3%，吞吐 +2.0%，页面等待时间 −0.17%。删 59 个的方案让一个护栏指标退步，没有上线 |
| Pinterest 另一个排序模型 | 8 个 | 参数 −29.9%，吞吐 +19.8% 到 +25.5%，推理成本约 −10%。三周实验没有显著退步 |
| B 站搜索建议模型 | 6700 多个里的六成以上 | 参数减少四成以上，推理快两成以上，点击率下降不到 0.1%。这是一个月的观察，不是对照实验 |
| 快手 | 论文没有给个数 | 裁剪加量化以后存储 −70%，吞吐 +30%，平均观看时长没有下降 |
| 美团外卖广告 | 40% | [文章][meituan]说业务指标的下降在可接受的范围内，没有给数值 |
| 一个广告平台（FairFS） | 点击模型 23%，转化模型 40% | 千次展示收入 +1.35% 和持平，时延 −20% 和 −5.4% |

这些案例的出发点都是时延、存储和推理成本，效果持平就算成功。

删多少特征和省多少资源不成比例。Pinterest 的两个模型，一个删 48 个只省 2.3% 的参数，另一个删 8 个省了近三成。差别在于被删的特征背后的 Embedding 表有多大。LO-FAR 的论文提到，它面对的模型里稀疏 Embedding 表占可训练参数的 97% 以上。先评估大表对应的特征，收益最直接。<Badge type="warning" text="判断" />

### 怎样安全地下线

FORTE 的流程分五步。

1. 按时间跟踪每个特征的重要性，挑出长期排在末尾、没有上升趋势的作为候选。重要性每天都在变，只看一天不够。
2. 把候选集一起打乱，确认合起来的影响可以接受。
3. 去掉候选集重训，离线指标持平。
4. 线上实验几周，除了主指标还要看护栏指标。
5. 按血缘关系分阶段停掉：先停模型读取，再从训练数据集里去掉，再停入库，最后停日志。每一步都可以回退。

最后一步的顺序是从模型往源头倒着停。日志是最后停的，因为它停了以后历史数据就补不回来了。

### 下线为什么慢

模型已经学会依赖一个特征，突然把它拿走，效果会掉，要等重训才能恢复。Meta 的 [IEFF][ieff] 说他们的重训周期是 3 到 6 个月，特征下线一直被这个周期卡住。

IEFF 的做法是在线上让这个特征的覆盖率逐日下降，每天 1% 到 2%，同样的值也写进日志，模型在日常的增量训练里慢慢适应。论文的线上测试里，一次性置空最重要的 50 个稀疏特征，指标退步 0.83%，要多训练 70 到 100 亿条样本才能恢复。逐日衰减的退步是 0.37%。他们用这个办法分 14 批下线了 275 个特征，省掉了大约 140 次重训。

论文也说明了适用范围：对模型影响很大、或者有强交互的特征，仍然需要正式重训。

## 与精排的关系

精排是特征最多的环节，也是特征成本最集中的环节。每个候选都要取一遍物品侧和交叉侧的特征，特征多一个，取数和计算就多一份，见[上一章](./feature-production.md)。

换成大的统一主干以后，哪些人工特征还要保留，是另一个层面的取舍。公开的结论并不一致，见 [2.2 节](../ranking/features-embedding.md)和[统计特征与行为序列的替代关系](../ranking/notes/stats-vs-sequence.md)。

## 对以完单为目标的物品 Feed 的参考

::: tip 说明
这一节是根据公开资料做的推断，不了解你们的特征体系。
:::

数值特征先用分位数或对数，不必在分桶方式上花实验。公开的对比里这一项的差距很小。<Badge type="warning" text="判断" />

转化率一类的比率特征要特别处理缺失和小样本。完单稀疏，很多物品和用户的完单数是个位数，直接相除得到的比率波动很大，要先平滑。<Badge type="warning" text="判断" />

评估特征重要性时看转化指标，不能只看点击。同一个特征对点击和对完单的作用可以不同。完单标签稀疏，评估集要比 FORTE 说的 15 万条大，才能得到稳定的排名。<Badge type="warning" text="判断" />

下线特征之前按血缘查清楚还有哪些模型在用。粗排、精排和其他点位的模型常常共用特征。

## 尚未解决的问题

新特征的准入门槛没有公开的标准。离线指标涨多少才值得上线、覆盖率低到多少就不该做，我没有找到任何一家公开的数值。

特征之间的交互让重要性很难归因到单个特征。FORTE 的论文也说明，它的目标是支持下线决策，不是给出严格的因果归因。

训练时随机丢弃特征，让模型对线上的特征缺失不敏感，这个做法常被提到，公开的效果数字很少。

## 小结

| 环节 | 要点 | 公开的依据 |
|---|---|---|
| 数值特征 | 先归一化，分位数或对数就够 | Airbnb 的规范；AutoDis 的对比里各种做法差 0.1% 到 0.3% |
| 缺失值 | 与 0 区分；比率类不能填 0 | Yahoo 的指示位；Airbnb 用邻近房源的估计值 |
| 随模型发布的量 | 边界、统计量、词表与模型同版本 | DAES 指出边界更新会改变桶的含义 |
| 检查 | 看分布是否平滑 | Airbnb 由此发现币种和计价单位的错误 |
| 重要性 | 成组验证，不能逐个相加 | FORTE：逐个之和 6.55%，合起来 3.08% |
| 下线 | 从模型往源头倒着停；逐日衰减 | FORTE 的五步流程；IEFF |

**自测**

1. 一个特征缺失和取值为 0 有什么区别？比率类特征缺失时为什么不能填 0？
2. 把 50 个特征各自的重要性加起来，为什么不能代表一起删掉它们的损失？
3. 下线一个特征时，为什么日志要最后停？

::: details 参考答案
1. 取值为 0 是观察到的结果，缺失是没有观察到，可能是新物品，也可能是数据没到。展示次数是 0 时点击率没有定义，填 0 等于告诉模型这个物品没人点，应当填先验值。
2. 特征之间有重叠和交互。FORTE 的数据里，逐个打乱的下降之和是 6.55%，合起来打乱只有 3.08%，累加的过程里超过三分之一的步骤指标反而回升。
3. 前面几步都可以回退，日志停了以后那段时间的数据就没有了，想恢复这个特征也补不出历史样本。
:::

## 参考

论文：

- [Personalized Click Prediction in Sponsored Search][cheng]，Yahoo，WSDM 2010
- [Deep Neural Networks for YouTube Recommendations][youtube]，Google，RecSys 2016
- [Deep Interest Network for Click-Through Rate Prediction][din]，阿里，KDD 2018
- [Applying Deep Learning to Airbnb Search][airbnb18]，Airbnb，KDD 2019
- [Improving Deep Learning for Airbnb Search][airbnb20]，Airbnb，KDD 2020
- [COLD][cold]：Towards the Next Generation of Pre-Ranking System，阿里，DLP-KDD 2020
- [AutoDis][autodis]：An Embedding Learning Framework for Numerical Features in CTR Prediction，华为，KDD 2021
- [Understanding Data Storage and Ingestion for Large-Scale Deep Recommendation Model Training][dsi]，Meta，ISCA 2022
- [SHARK][shark]：A Lightweight Model Compression Approach for Large-scale Recommender Systems，快手，CIKM 2023
- [Streaming CTR Prediction][streamctr]：Rethinking Recommendation Task for Real-World Streaming Data，arXiv 2023
- [ShuffleGate][shufflegate]：Scalable Feature Optimization for Recommender Systems via Batch-wise Sensitivity Learning，B 站，arXiv 2025
- [DAES][daes]：Distribution-Aware End-to-End Embedding for Streaming Numerical Features，arXiv 2026
- [FairFS][fairfs]：Addressing Deep Feature Selection Biases for Recommender System，华为，WWW 2026
- [IEFF][ieff]：Intelligent Elastic Feature Fading，Meta，arXiv 2026
- [LO-FAR][lofar]：A Cost-Aware Local Filter for Sparse Feature Ranking in Industrial Ad Recommendation，Meta，RecSys 2026
- [FORTE][forte]：A Production Framework for Feature Evaluation and Deprecation in Industrial Recommender Systems，Pinterest，arXiv 2026

文章：

- Google，[Rules of Machine Learning][rules]。第 20 条讲数值特征的离散化，第 22 条讲清理不再使用的特征。
- 美团技术团队，[外卖广告大规模深度学习模型工程实践][meituan]，2022 年。讲到特征的打分、裁剪和样本构建。

[cheng]: https://www.wsdm-conference.org/2010/proceedings/docs/p351.pdf
[youtube]: https://research.google.com/pubs/archive/45530.pdf
[din]: https://arxiv.org/abs/1706.06978
[airbnb18]: https://arxiv.org/abs/1810.09591
[airbnb20]: https://arxiv.org/abs/2002.05515
[cold]: https://arxiv.org/abs/2007.16122
[autodis]: https://arxiv.org/abs/2012.08986
[dsi]: https://arxiv.org/abs/2108.09373
[shark]: https://arxiv.org/abs/2308.09395
[streamctr]: https://arxiv.org/abs/2307.07509
[shufflegate]: https://arxiv.org/abs/2503.09315
[daes]: https://arxiv.org/abs/2602.03223
[fairfs]: https://arxiv.org/abs/2602.20001
[ieff]: https://arxiv.org/abs/2605.00324
[lofar]: https://arxiv.org/abs/2607.20873
[forte]: https://arxiv.org/abs/2610.13806
[rules]: https://developers.google.com/machine-learning/guides/rules-of-ml
[meituan]: https://tech.meituan.com/2022/07/06/LargeScaleDeepLearningModel-EngineeringPractice-in-MTWaimaiad.html
