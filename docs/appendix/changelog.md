---
title: 更新报告与勘误
---

# 更新报告与勘误

新版排在前面。读到上次看过的版本就可以停下。版本号从左到右三位，分别在全书结构大改、新增章节或专题、局部修订或勘误时递增。前一位变化，后面的位数归零。

## v1.2.0 · 2026-12-30

本版新增六章，重写并扩充 [7.8 Push 与通知](../scenarios/push.md)。全书现有 54 章、58 篇延伸专题、102 张模型卡片。原有章节编号不变。大纲的章数与版本报告统一，含三篇导读，五页附录另计。

### 从首页到下一次购买

| 新章 | 这一章回答的问题 |
|---|---|
| [7.9 推荐点位全景](../scenarios/placements.md) | 每一栏都有人点，整页为什么可能少卖东西？ |
| [7.10 相关推荐](../scenarios/related-items.md) | 看打印机的人想比较型号，还是想找适配的墨盒？ |
| [7.11 门店、商品与层级推荐](../scenarios/store-item.md) | 先按进店率选店，会漏掉哪些商品？ |
| [7.12 购物篮、凑单与组合推荐](../scenarios/basket.md) | 差四元免运费，多选两件能省多少钱？ |
| [7.13 营销推荐](../scenarios/marketing.md) | 发券多卖了五单，为什么要给八十五单算补贴？ |
| [7.14 复购、补货与周期性需求](../scenarios/repeat-purchase.md) | 昨天刚买的猫粮，今天在哪儿还应该出现？ |

### 旧章补了什么

- [Push](../scenarios/push.md) 用午餐提醒和直播争最后一个通知名额的例子，讲候选选择、等待、递补、送达和跨渠道实验。补了七周频次实验和长期可触达人数的口径。
- [召回](../pipeline/retrieval.md) 增加多行为和跨域关联，[重排](../pipeline/re-ranking.md) 增加整页选栏与模块顺序。[多场景](../ranking/multi-scenario.md) 讨论样本选择和负迁移，[系统架构](../systems/architecture.md) 讨论几十个点位怎样共用算子。
- [本地生活](../scenarios/local-services.md) 补充换地址后的熟店推荐与即时零售报价，[电商](../scenarios/ecommerce.md) 补充搜索与推荐怎样互用行为和候选。

### 回到原文核对的几处数字

[复购](../scenarios/repeat-purchase.md) 分开列出 Amazon 新增入口和更换模型的实验。[电商](../scenarios/ecommerce.md) 说明 Allegro 详情页的两项成交额变化在原文有统计显著标记。[通知](../scenarios/push.md) 补入 Duolingo 表 8 的线上对照，修正 LinkedIn 不发送后的队列处理、PushGen 的公域点击率范围和 STEPS 的权限统计口径。

## v1.1.0 · 2026-12-23

全书现有 48 章、58 篇延伸专题、102 张模型卡片。

- **新增章节**　[延迟反馈：转化晚到时怎样训练](../ranking/delayed-feedback.md)，编号 2.9。从转化预估一章里独立出来，用算例说明迟到的转化会造成多大偏差，对照等待、回补、加权、建模延迟分布几类做法，并补上修正失效的情形、评估与监控、回补链路的细节和选择顺序。
- **章节调整**　[转化预估](../ranking/conversion.md)改讲选择偏差、稀疏正样本与目标定义。原来的 2.9 到 2.13 顺延为 2.10 到 2.14，两篇延迟反馈的专题移到新章节下面。

## v1.0.0 · 2026-12-16

这是首次标注版本号的一版，共 47 章、58 篇延伸专题、102 张模型卡片。此前的修订保留原日期。

- **新增专题**　[用户疲劳与重复推荐](../pipeline/notes/user-fatigue.md)。从同一屏内容反复出现讲起，用一个算例解释为什么点击率逐次下降也未必有人看腻。对照新闻、电商和短视频的研究，讨论刷新时怎样换内容、怎样判断换得值不值。
- **补充阅读入口**　从[重排与混排](../pipeline/re-ranking.md)的多样性一节和[内容信息流](../scenarios/content-feed.md)的互动与满意一节都能打开专题。
- **扩充索引**　[论文与文章索引](./sources.md)现在也收录延伸专题的参考资料，列在所属章节之后。

## 目前存疑的地方

下面几处没能核实，书里按现有的说法保留，并在相应位置标了“未核实”。

| 位置 | 存疑的内容 | 情况 |
|---|---|---|
| [RankMixer](../cards/rankmixer.md) | 发表处 CIKM 2025 | arXiv 页面没有写发表处 |
| [MTGR](../cards/mtgr.md) | 发表处 CIKM 2025 | 同上 |
| [HoME](../cards/home.md) | 发表处 KDD 2025 | arXiv 的备注写的是 Work in progress |
| [Pantheon](../cards/pantheon.md) | 发表处 CIKM 2025 | 同上 |
| [MTFM](../cards/mtfm.md) | 发表处 KDD 2026 | arXiv 页面没有写发表处 |
| [RQ-Reg](../cards/rq-reg.md) | 论文页眉写着 CIKM 2026 | 核实不到，书里按 arXiv 记 |
| [7.5](../scenarios/video.md) | Netflix 的论文和两篇博客 | 没能直接打开，内容来自转述，没有引用其中的数字 |
| [7.4](../scenarios/content-feed.md) | LinkedIn 2018 年在线搜索融合权重的论文 | 只读到摘要和转述 |
| [7.6](../scenarios/ecommerce.md) | Target、闲鱼两篇论文的线上数字 | 论文的表格与正文不一致，书里取表格 |
| [7.7](../scenarios/ads.md) | LinkedIn 2014 年、Yahoo 2015 年的预算控制论文 | 只读到摘要 |
| [7.7](../scenarios/ads.md) | Pinterest 讲线上线下不一致的博客 | 没能打开，内容来自转述，没有引用数字 |
| [7.7](../scenarios/ads.md) | 广告负载论文的机构记为 ShareChat | 摘要没有写平台的名字，按作者所在的公司记 |
| [7.8](../scenarios/push.md) | Twitter 的通知强化学习论文 | 摘要只说是一家大型社交平台，按作者判断是 Twitter |
| [7.8](../scenarios/push.md) | LinkedIn 2018 年通知发送量论文的线上数字 | 没有读到原文里的数字，书里没有引用 |
| [1.1](../pipeline/retrieval.md) | NANN、Streaming VQ、Trinity 的发表处 | arXiv 页面没有写，书里按 arXiv 记 |

各张卡片和延伸专题里，论文本身没有给出的信息写的是“论文没有给出”，论文正文与表格不一致的地方也在原处说明，不在这里重复。

## 2026-12-01

这一次补了数据方向的内容，新开了多目标融合一章，并在讲精排模型做大的一章里补了“输入怎样变成 token”。核对原文时发现书里原有的几处说法不准。

### 事实表述的更正

| 位置 | 原来的说法 | 现在的说法 | 依据 |
|---|---|---|---|
| [中等规模业务的 scaling 实践记录](../ranking/notes/mid-scale-practice.md)、[RankMixer 一系主干的结构细节与消融](../ranking/notes/token-mixing-details.md) | 混合之后漏掉残差和归一化，AUC 下降 0.2% | 代码里曾经漏掉，补回去以后 AUC 反而下降 0.2% | 淘宝闪购的文章原话是“补回后效果反而下降”，解释是混合以后残差对不齐 |
| [RankMixer 一系主干的结构细节与消融](../ranking/notes/token-mixing-details.md) | 切分方式的影响小；RankUp 的随机切分比语义分组好约 0.06% | 各家对切法的结论不一致；RankUp 的做法是随机排列后再切，三个任务提升 0.06 到 0.08 个百分点 | OneTrans 说自动切分比人工分组好 0.1% 到 0.3%，淘宝闪购说自动切分最差 |
| [每个特征独立的参数值多少](../ranking/notes/per-token-params.md) | 公开的 token 数在 16 到 32 之间；RankMixer 按语义分成十几到几十组 | 这个范围只对字节一系成立；RankMixer 没有交代分了多少组 | Wukong、MTGR 的用户画像部分是一个特征一个 token |
| [2.13](../ranking/scaling.md) | 是否允许所有 token 相互可见，决定了用户侧的计算能不能复用 | 决定能否复用的是历史能不能看见候选，候选之间能否互相看见是另一个问题 | 各家都让候选互不可见，不影响历史部分的复用 |
| [序列的 token 里放什么](../ranking/notes/token-content-time.md) | 不标行为类型的 Transformer 基线让“隐藏”变差 2.33%，加上行为类型以后下降 14.86% | 这是 BST 与 TransAct 两个模型的对比，两者在候选怎样接入上也不同 | 不是只改一项的消融 |
| [2.2](../ranking/features-embedding.md) | 几家的结论一致：三类统计特征去不掉 | 多数公开结果如此。Airbnb 2026 年的 JourneyFormer 去掉人工统计特征以后线上仍然上涨 | 新的论文 |
| [4.2](../systems/training-infra.md) | 美团把样本流拆开存放以后，离线样本存储节省八成以上 | 消息队列的存储下降十倍以上来自拆分；节省八成是整套样本治理的结果 | 文章原文 |
| [多目标融合：公式、搜参与离线评估](../ranking/notes/fusion-details.md)、[2.14](../ranking/playbook.md) | 融合参数的离线评估没有可靠的办法 | 有条件时可以用来缩小搜索范围 | Google 的离线估计与 100 次线上实验的相关系数是 0.82 |
| [7.4](../scenarios/content-feed.md) | X 公开的融合权重（点赞 0.5、举报 −369） | 这是 2023 年的数值，2026 年底的代码里是 0.708 和 −234，并且对负的总分另有处理 | X 现行的开源代码 |
| [2.11](../ranking/calibration.md) | 物品推荐里预估值融合时对校准的要求低一些 | 校准偏了，各项在排序分里的实际占比就偏了 | 原来的说法没有依据 |

### 结构上的调整

- **第三部分从 3 章扩成 7 章。** 新增 [3.1 数据全景](../data-training/data-overview.md)、[3.2 特征的产出与取用](../data-training/feature-production.md)、[3.3 特征的处理与取舍](../data-training/feature-processing.md)、[3.7 数据质量](../data-training/data-quality.md)。原来的 3.1、3.2、3.3 顺延为 3.4、3.5、3.6。本页较早的记录里不带链接的章节编号是当时的编号。
- **第二部分新增一章** [2.7 多目标融合](../ranking/fusion.md)，原来是多任务一章末尾的一个小节。[2.6](../ranking/multi-task.md) 改名为“多任务建模”，只讲参数共享和训练时的任务平衡。原来的 2.7 到 2.12 顺延为 2.8 到 2.13。
- [2.2](../ranking/features-embedding.md) **改名**为“特征表示与 Embedding”，只讲特征进了模型以后怎样表示。产出、处理和取舍移到第三部分。
- [2.13](../ranking/scaling.md) 新增“输入怎样变成 token”一节，章首增加与第六部分的分工说明。
- **延伸专题。** 新增五篇：[统计特征的口径](../data-training/notes/stat-features.md)、[模型产出的特征与版本](../data-training/notes/upstream-features.md)、[各场景的特征](../data-training/notes/scenario-features.md)、[训练数据用多久](../data-training/notes/data-window.md)、[候选的摆放、掩码与样本的组织](../ranking/notes/candidate-layout.md)。
- **两种新的依据标记。** “经验”标的是从业者之间流传、找不到公开出处的说法。“个案”标的是来自一个完单类 Feed 业务的实验记录，集中写在[一个完单类 Feed 的实践记录](../scenarios/notes/practice-notes.md)里，每条注明可靠程度和适用范围。两种标记的含义见[导读](../intro/how-to-read.md)。
- **编号引用。** 调整章节顺序以后，正文里的章节编号用 `scripts/renumber_refs.py` 按链接目标统一重算。

### 调研里没有采用的内容

- 客户端日志的丢失率和重复率，搜到的数字都来自厂商的宣传材料，没有采用。
- “微信的 FeatureKV 是推荐特征的存储”这个说法找不到出处，没有写。
- LinkedIn 的 LiGR 论文已经被作者撤稿，书里没有引用过它。
- PSI 的阈值 0.1 和 0.25 来自信贷评分卡的行业经验，没有找到针对推荐数据的依据，书里只说明了它的出处。

## 2026-11-30

这一批改动来自与公众号“Luke look 广告算法”45 篇文章的逐篇对照。公众号文章是二手资料，下面每一条都回到原论文或官方文档核对过，文章自己说错的地方没有带进来。

### 事实表述的更正

| 位置 | 原来的说法 | 现在的说法 | 原因 |
|---|---|---|---|
| [1.1](../pipeline/retrieval.md)、[TDM](../cards/tdm.md) | 树和结构化索引近年很少见到新的部署 | 阿里 2022 年的 NANN 在淘宝展示广告全量上线；字节 2025 年的 Streaming VQ 替换了抖音的全部主要召回 | 漏了这两项工作 |
| [7.7](../scenarios/ads.md) | 按点击扣费时每次点击扣“出价乘以预估转化率”；预估偏多少，成本就偏多少 | “出价乘以预估转化率”是折算到点击的出价，扣费由拍卖规则决定；成本偏多少取决于多赢了哪些流量 | 把出价当成了扣费。原来的算法只在按出价扣费、赢到的流量不变时成立 |
| [7.7](../scenarios/ads.md) | 近两年的工作是在控制器上做改进，控制器本身没有被替换 | 有改进控制器的，也有用生成式的策略代替控制器并报告线上结果的（DiffBid、AIGB-Pearl、OneBid） | 与公开的线上结果不符 |
| [7.7](../scenarios/ads.md) | LinkedIn 2014 年、Yahoo 2015 年的两篇论文是 PID 反馈控制的早期工作 | 这两篇是预算平滑的早期工作；反馈控制的早期公开工作是 2016 年的一篇论文 | 两篇的摘要讲的都不是反馈控制 |
| [7.7](../scenarios/ads.md) | AIGB-Pearl 用生成式模型直接规划出价序列 | 生成的是投放的轨迹，出价由轨迹反推；补充了线上结果 | 原来的描述不准 |
| [7.7](../scenarios/ads.md) | 淘宝 oCPC 按预估转化率与平均转化率的比值调价，线上千次展示收入 +6.6% | 比值决定出价可以调整的范围，最终出价再按兼顾成交额的指标确定；补充点击率 −1.3%、实验用 30% 流量 | 原来的描述把论文里的两种策略混在一起，只写了正向的指标 |
| [7.7](../scenarios/ads.md)、[术语表](./glossary.md) | 学习期里平台放宽对成本的要求 | 学习期里效果和成本不稳定；赔付是国内部分平台的做法，来自转述 | 原来的说法没有出处 |
| [6.1](../generative/semantic-id.md) 的时间线 | PLUM 的落地程度是“新出现” | 已上线 | 论文有 YouTube 的线上实验 |

### 结构上的调整

- **新卡片。** [GenRank](../cards/genrank.md)。[HSTU](../cards/hstu.md) 卡片增加了后续的 ULTRA-HSTU。
- **延伸专题。** 7.7 下新增两篇：[拍卖与计费的最小必要知识](../scenarios/notes/auction-basics.md)、[自动出价的最小必要知识](../scenarios/notes/bidding-basics.md)。
- **补充的内容。** 1.1 增加 NANN、Streaming VQ、Trinity；1.2 增加 TARQ、InteractRank 和一笔算力的账；2.11 增加 ULTRA-HSTU；3.3 增加“定义变了”一段；5.4 增加按门槛分配的例子；5.5 增加 Multi-Decoder OneRec；5.6 增加两条；6.1 增加 PLUM 的线上数字、GRID 的消融和一维的残差量化例子；6.3 增加“生成之前先推理”；6.4 的表增加两行；7.1 增加“检查相乘以后的结果”；[校准误差的业务后果](../ranking/notes/calibration-business.md)增加按次高价扣费的例子；[DPP](../cards/dpp.md) 卡片增加心算例子。

### 关于这个公众号

- 入门系列（生成式推荐算法入门、广告算法入门的后几篇）与本书主干重合。核对下来，书里与它不一致的地方多数是书对，例如 MTGR 的线上数字、PLE 的对照组、Multi-Embedding 的出处、OneRec 编码器的路数。
- 单篇论文解读要小心。解读 GR4AD 的那篇里，P99 时延、投入产出比、实验周期、码本大小等多处数字在原论文里找不到。
- “智能出价”和“当模型开始竞价”两个系列推导严谨，数字例子都能复算，是这次补充的主要来源。

## 2026-11-27

### 事实表述的更正

| 位置 | 原来的说法 | 现在的说法 | 原因 |
|---|---|---|---|
| [端到端长序列的工程手段](../ranking/notes/long-seq-engineering.md) | LONGER 的计算量例子取 $L=2000$ | $L=2048$ | 论文的例子用的是 2048 |
| [target attention](../cards/target-attention.md) | 面对泳衣，买过泳镜的行为权重大 | 面对泳镜，买过泳衣的行为权重大 | 与 DIN 论文里的例子保持一致 |
| [6.3](../generative/llm4rec.md) | KAR 把向量降到 32 维 | 降到几十维，论文举例 32 维，音乐场景线上用 64 维 | 32 维只是论文里的举例 |
| [蒸馏与异步上游模型的细节](../ranking/notes/distill-upstream.md) | Foundation-Expert 没有给出线上的时延成本 | 给了相对值（p50 +1.2%、p99 −2.2%），没有给绝对值 | 论文新版本里有这组数字 |
| [1.1](../pipeline/retrieval.md)、[1.3](../pipeline/re-ranking.md)、[3.5](../data-training/online-learning.md) 的时间线 | MIND、PRM、LiRank 的发表处写的是 arXiv | CIKM 2019、RecSys 2019、KDD 2024 | 写卡片时核对到了正式发表处 |

### 结构上的调整

- **模型与结构卡片。** 新增 101 张卡片（96 张模型卡片，5 张通用结构卡片），见[卡片索引](../cards/index.md)。正文里每个模型第一次出现的地方、时间线条目上都有入口，点击后在页面右侧的面板里打开。原来指向论文的行内链接改为指向卡片，论文链接保留在各章的“参考”和卡片的页眉里。
- **延伸专题。** 2.12 下新增三篇：精排基线怎样调、自动调参与结构搜索、调参与比较中的陷阱。
- **侧边栏。** 只放章节和延伸专题。卡片不进侧边栏，入口在顶部导航和附录。
- **场景章节。** 第七部分新增六章：[7.3 各类推荐场景对照](../scenarios/scenario-overview.md)、[7.4 内容信息流](../scenarios/content-feed.md)、[7.5 视频](../scenarios/video.md)、[7.6 电商](../scenarios/ecommerce.md)、[7.7 广告](../scenarios/ads.md)、[7.8 Push 与通知](../scenarios/push.md)。原有的 7.1、7.2 编号不变。术语表增加“场景”一组。

## 2026-11-26

### 事实表述的更正

| 位置 | 原来的说法 | 现在的说法 | 原因 |
|---|---|---|---|
| [2.5](../ranking/long-sequence.md)、[2.13](../ranking/scaling.md) | LLaTTE 让广告转化提升 4.3% | 4.3% 是整套方案多次上线的累计 | 原文的 4.3% 对应两阶段方案整体，不是加长序列单独的收益 |
| [2.5](../ranking/long-sequence.md) | ETA 比两阶段基线 GMV 再提升 3.1% | ETA 相对不用长序列的模型 +9.7%，同样条件下 SIM 是 +6.6% | 3.1 是两个数字之差，两者的基线相同 |
| [2.5](../ranking/long-sequence.md) | TWIN V2 覆盖的行为达到 $10^6$ | 论文称可以覆盖到 $10^6$，实验数据截断在十万条 | $10^6$ 是方法的上限 |
| [2.8](../ranking/conversion.md) | DEFER 线上转化率提升 8.5% 和 6% | 补充：对照组是不做持续训练的模型和不做延迟修正的模型 | 容易被读成相对 ES-DFM 的提升 |
| [2.4](../ranking/sequence-basics.md) | DIN 不对注意力权重做 softmax | 这是论文的说法，作者公开的代码里做了 softmax | 论文与代码不一致 |
| [2.6](../ranking/multi-task.md) | Google 的论文系统比较后认为固定权重不差 | 那篇论文的实验是机器翻译和图像任务，没有测推荐 | 结论的适用范围被说大了 |
| [2.6](../ranking/multi-task.md) | Meta 测试的六种方法平均效果为负 | 只在广告模型上为负，信息流模型上是正的 | 原文分两类模型报告 |
| [2.3](../ranking/feature-interaction.md)、[2.13](../ranking/scaling.md) | MTGR 证明去掉人工特征后加大模型也补不回来 | 这是作者的推断，消融只在小规模版本上做过 | 论文没有训练去掉特征的大模型 |
| [2.11](../ranking/calibration.md) | 保序校准不改变 AUC | 全局的保序校准基本不改变预估值的顺序；按分组做时会变 | MBCT 的线上结果显示有影响 |
| [2.11](../ranking/calibration.md)、[2.14](../ranking/playbook.md) | 同一个模型在曝光样本和全部候选上的校准比是 1.01 和 1.27 | 注明这是粗排阶段的模型 | 原文测的不是精排模型 |
| [导读](../intro/landscape.md) | COLD 的时延是 10 到 20 毫秒 | 注明这是论文里举例的数字 | 不是实测的线上时延 |

### 结构上的调整

- **场景口径。** 全书针对读者场景的部分，从“转化导向的广告 Feed”改为“以完单为目标的物品 Feed 推荐”。7.1 章重写，页面地址变为 `/scenarios/conversion-feed`。各章“对以完单为目标的物品 Feed 的参考”一节不再假设出价、广告主和预算。
- **2.1 的示例公式。** 从“出价 × 点击率 × 转化率”改为“点击率 × 转化率 × 价值”。
- **依据标记。** 去掉“论文”标记，新增“仅离线”标记，见[如何使用这本书](../intro/how-to-read.md)。
- **新增内容。** 第三、五、七部分的 7 章；精排各章的延伸专题；演进关系图；[5.6 节](../evaluation/metric-gap.md)；本页。
