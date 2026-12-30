/**
 * 全书大纲的唯一数据源。
 * 侧边栏（config.mts）和大纲页（BookOutline.vue）都从这里生成。
 *
 * 写完一章后：在对应目录新建 `<slug>.md`，再把这里的 status 改成 'draft' 或 'done'。
 */

/** planned = 待写（侧边栏不可点）；draft = 初稿；done = 已核对定稿 */
export type Status = 'planned' | 'draft' | 'done'

/** deep = 写到结构细节、关键公式和落地经验；broad = 讲清脉络、里程碑和与精排的接口 */
export type Depth = 'deep' | 'broad'

/** 延伸专题：挂在某一章下面的补充讨论，文件位于 docs/<部分目录>/notes/<slug>.md */
export interface Note {
  slug: string
  title: string
}

export interface Chapter {
  slug: string
  title: string
  summary: string
  depth: Depth
  status: Status
  /** 已写好的延伸专题 */
  notes?: Note[]
}

export interface Part {
  /** docs 下的目录名 */
  dir: string
  /** 编号；导读和附录没有编号 */
  no: number | null
  /** 例如「第二部分」 */
  label: string
  title: string
  intro: string
  chapters: Chapter[]
}

export const parts: Part[] = [
  {
    dir: 'intro',
    no: null,
    label: '导读',
    title: '导读',
    intro: '这本书怎么读，推荐系统的整体样貌，以及沿时间走一遍的全局印象。',
    chapters: [
      {
        slug: 'how-to-read',
        title: '如何使用这本书',
        summary: '定位与范围、选材标准、章节模板和标记约定。',
        depth: 'broad',
        status: 'done',
      },
      {
        slug: 'landscape',
        title: '推荐系统全景：链路、约束与分工',
        summary: '召回、粗排、精排、重排各自的输入规模、时延预算和优化目标；一张图看清各模块如何衔接。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'eras',
        title: '五个时代：全局时间线',
        summary:
          '协同过滤与矩阵分解、浅层模型加特征工程、深度学习化、结构精细化、大模型化与生成式。每个时代只回答：主流做法是什么、被什么推动、留下了什么。',
        depth: 'broad',
        status: 'draft',
      },
    ],
  },
  {
    dir: 'pipeline',
    no: 1,
    label: '第一部分',
    title: '主链路：精排的上下游',
    intro: '每章讲清脉络和里程碑，并回答一个问题：这个环节给精排提供什么，又受精排什么影响。',
    chapters: [
      {
        slug: 'retrieval',
        title: '召回',
        summary: '从 ItemCF 到双塔与向量检索，再到多兴趣、图召回和可学习索引；负采样与采样纠偏是贯穿始终的主线。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'pre-ranking',
        title: '粗排与全链路一致性',
        summary: '从双塔到 COLD 再到蒸馏；算力受限时如何逼近精排，以及漏斗各层目标不一致带来的问题。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 're-ranking',
        notes: [{ slug: 'user-fatigue', title: '用户疲劳与重复推荐' }],
        title: '重排与混排',
        summary: '从逐条打分到列表级建模，再到生成器与评估器范式；多样性；广告与自然内容如何合成一个列表，点位面对的位置效应。',
        depth: 'broad',
        status: 'draft',
      },
    ],
  },
  {
    dir: 'ranking',
    no: 2,
    label: '第二部分',
    title: '精排',
    intro: '全书的重心。每个子方向写到结构细节、关键公式、落地成本和常见的坑。',
    chapters: [
      {
        slug: 'basics',
        title: '精排的问题定义与基线范式',
        summary: '逐条预估为什么成为主流；Embedding + MLP 基线、LogLoss、AUC 与 GAUC；一个精排模型的收益通常从哪些地方来。',
        depth: 'deep',
        status: 'draft',
      },
      {
        slug: 'features-embedding',
        title: '特征表示与 Embedding',
        summary: '特征进了模型以后怎样表示：Embedding 表的哈希、无冲突与共享，维度与坍缩，内容表示与语义 ID；模型加大以后哪些人工特征还要保留。',
        depth: 'deep',
        status: 'draft',
        notes: [
          { slug: 'embedding-dimension', title: '高基数 ID 的 Embedding 维度怎么定' },
          { slug: 'user-id', title: '用户 ID 特征本身有多大用' },
          { slug: 'admission-eviction', title: 'Embedding 表的准入与淘汰' },
          { slug: 'stats-vs-sequence', title: '统计特征与行为序列的替代关系' },
        ],
      },
      {
        slug: 'feature-interaction',
        title: '特征交叉',
        summary: '从 FM、Wide&Deep、DeepFM 到 DCN-V2 等显式交叉结构；以及对“显式交叉到底带来多少收益”的反思。',
        depth: 'deep',
        status: 'draft',
        notes: [
          { slug: 'explicit-vs-mlp', title: '显式交叉结构比调好的 MLP 强多少' },
          { slug: 'manual-cross-features', title: '人工交叉特征与模型自动交叉' },
          { slug: 'dcn-v2-settings', title: 'DCN-V2 的工程取值' },
          { slug: 'per-token-params', title: '每个特征独立的参数值多少' },
          { slug: 'legacy-models', title: 'FM、Wide 侧、GBDT+LR 是否还在使用' },
        ],
      },
      {
        slug: 'sequence-basics',
        title: '行为序列建模（上）：从 pooling 到 target attention',
        summary: 'YouTube DNN 的 pooling、DIN 的 target attention、DIEN 与 BST；短序列建模里哪些设计经得起时间检验。',
        depth: 'deep',
        status: 'draft',
        notes: [
          { slug: 'target-attention-form', title: '目标注意力的具体形式' },
          { slug: 'self-attention-short', title: '自注意力在短序列上有没有用' },
          { slug: 'token-content-time', title: '序列的 token 里放什么，时间怎么编码' },
          { slug: 'multi-behavior', title: '多种行为的序列怎样组织' },
          { slug: 'sequence-freshness', title: '序列的实时性与重训频率' },
        ],
      },
      {
        slug: 'long-sequence',
        title: '行为序列建模（下）：长序列与终身序列',
        summary: '记忆压缩、两阶段检索、一致性检索、端到端建模，以及十万级长度下压缩与端到端的混合；各方案在精度和在线成本之间的取舍。',
        depth: 'deep',
        status: 'draft',
        notes: [
          { slug: 'sequence-length-gains', title: '序列长度与收益的关系' },
          { slug: 'two-stage-retrieval', title: '两阶段检索的实现细节' },
          { slug: 'twin-details', title: 'TWIN 与 TWIN V2 的细节' },
          { slug: 'long-seq-engineering', title: '端到端长序列的工程手段' },
        ],
      },
      {
        slug: 'multi-task',
        title: '多任务建模',
        summary: 'Shared-Bottom、MMoE、PLE；负迁移与梯度冲突；任务专属的 Embedding；训练时怎样平衡各个任务。',
        depth: 'deep',
        status: 'draft',
        notes: [
          { slug: 'negative-transfer', title: '负迁移怎样诊断，何时拆模型' },
          { slug: 'expert-gate-failures', title: '专家与门控的失效与修复' },
          { slug: 'many-tasks', title: '任务很多时的结构与新任务的接入' },
          { slug: 'loss-weighting', title: '损失加权与梯度类方法在工业里的价值' },
        ],
      },
      {
        slug: 'fusion',
        title: '多目标融合：从预估值到排序分',
        summary: '多个预估值怎样合成一个排序分：公式的形式，加法与乘法，尺度怎样对齐，参数怎样搜，不能降的指标怎样处理，权重按人群变化，新目标怎样接入。',
        depth: 'deep',
        status: 'draft',
        notes: [{ slug: 'fusion-details', title: '多目标融合：公式、搜参与离线评估' }],
      },
      {
        slug: 'conversion',
        title: '转化预估：选择偏差、稀疏正样本与目标定义',
        summary: 'ESMM 与全空间建模、借助浅层行为缓解正样本稀疏、因果修正、净转化与归因口径；与重视完单的场景直接相关。',
        depth: 'deep',
        status: 'draft',
        notes: [
          { slug: 'esmm-issues', title: 'ESMM 的已知问题与 ESCM² 的修正' },
          { slug: 'sparse-and-cancel', title: '正样本稀疏与转化后撤销' },
        ],
      },
      {
        slug: 'delayed-feedback',
        title: '延迟反馈：转化晚到时怎样训练',
        summary: '标签没到齐时训练会偏多少；等待、回补、加权、建模延迟分布四类做法各改了什么；日更与流式的选择，评估与监控怎样避开未成熟的标签。',
        depth: 'deep',
        status: 'draft',
        notes: [
          { slug: 'delayed-feedback-losses', title: '延迟反馈各方法的损失、假设与数字对照' },
          { slug: 'conversion-windows', title: '观察窗与归因窗：公开的延迟分布和窗口取值' },
        ],
      },
      {
        slug: 'multi-scenario',
        title: '多场景与多域建模',
        summary: '从共享底座到场景个性化参数（STAR、PEPNet 等）；场景间的迁移与跷跷板；小场景如何借力大场景。',
        depth: 'deep',
        status: 'draft',
        notes: [
          { slug: 'merge-or-split', title: '合并还是拆开：分场景的数字' },
          { slug: 'scenario-injection', title: '场景信息注入在哪里最有效' },
          { slug: 'partitioned-norm', title: '分场景的归一化与校准' },
          { slug: 'small-scenario-startup', title: '小场景与新场景怎样起步' },
          { slug: 'scenario-task-structure', title: '多场景与多任务同时存在时的结构' },
        ],
      },
      {
        slug: 'calibration',
        title: '校准与预估准度',
        summary: '排得准为什么还不够：出价和多目标融合要求预估值本身准确；保序回归与分桶校准、采样纠偏、分群校准。',
        depth: 'deep',
        status: 'draft',
        notes: [
          { slug: 'calibration-metrics', title: '校准指标的算法与陷阱' },
          { slug: 'calibration-binning', title: '分组校准的细节：分桶、样本不足与更新频率' },
          { slug: 'calibration-breakers', title: '哪些训练做法会破坏校准' },
          { slug: 'calibration-business', title: '校准误差的业务后果' },
        ],
      },
      {
        slug: 'losses',
        title: '损失函数与排序学习',
        summary: 'pointwise、pairwise、listwise 在精排里的取舍；排序与校准的联合优化；时长等连续目标的建模方式。',
        depth: 'deep',
        status: 'draft',
        notes: [
          { slug: 'ranking-loss-weights', title: '联合排序损失：权重、分组与校准的代价' },
          { slug: 'continuous-targets', title: '连续目标的建模方式：参数取值与线上证据' },
          { slug: 'imbalance', title: '正负样本不平衡下的损失处理' },
          { slug: 'distillation-losses', title: '蒸馏类损失：特权特征与校准' },
          { slug: 'auxiliary-losses', title: '辅助损失值不值得加' },
        ],
      },
      {
        slug: 'scaling',
        title: '精排模型的 scaling：从 MLP 到统一 Transformer',
        summary: 'Wukong、HSTU、RankMixer、OneTrans 等；参数量和算力为什么突然变得有用，序列与特征交叉如何合并成一个主干，投入产出怎么算。',
        depth: 'deep',
        status: 'draft',
        notes: [
          { slug: 'candidate-layout', title: '候选的摆放、掩码与样本的组织' },
          { slug: 'token-mixing-details', title: 'RankMixer 一系主干的结构细节与消融' },
          { slug: 'mfu', title: 'MFU：定义、公开数字与提高的办法' },
          { slug: 'scaling-curves', title: '各家的 scaling 曲线对照' },
          { slug: 'distill-upstream', title: '蒸馏与异步上游模型的细节' },
          { slug: 'mid-scale-practice', title: '中等规模业务的 scaling 实践记录' },
        ],
      },
      {
        slug: 'playbook',
        title: '精排迭代方法论与常见的坑',
        summary: '离线涨而线上不涨、特征穿越、收益归因；一次精排迭代从假设到全量的检查清单。',
        depth: 'deep',
        status: 'draft',
        notes: [
          { slug: 'baseline-tuning', title: '精排基线怎样调' },
          { slug: 'auto-tuning', title: '自动调参与结构搜索' },
          { slug: 'tuning-pitfalls', title: '调参与比较中的陷阱' },
        ],
      },
    ],
  },
  {
    dir: 'data-training',
    no: 3,
    label: '第三部分',
    title: '数据与训练范式',
    intro: '模型之外、但对效果影响同样大的部分：数据从哪里来，特征怎样产出和处理，样本怎么来，模型怎么更新，线上线下怎么对齐，数据出了问题怎样发现。',
    chapters: [
      {
        slug: 'data-overview',
        title: '数据全景：从日志到模型输入',
        summary: '一条数据从产生到被模型用掉的五个环节，以及贯穿各环节的五个问题：时间、缺失、版本、成本、质量。日志的质量，实体的粒度。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'feature-production',
        title: '特征的产出与取用',
        summary: '特征的五类来源和三档时效；线上按请求还是按候选取特征的成本；新特征怎样拿到历史样本；存储的选择对算法意味着什么。',
        depth: 'deep',
        status: 'draft',
        notes: [
          { slug: 'stat-features', title: '统计特征的口径：窗口、平滑、衰减与穿越' },
          { slug: 'upstream-features', title: '模型产出的特征与版本' },
          { slug: 'scenario-features', title: '各场景的特征' },
        ],
      },
      {
        slug: 'feature-processing',
        title: '特征的处理与取舍',
        summary: '数值、类别、缺失值的处理方式对照；随模型发布的边界和词表；特征重要性的几种评法；准入与下线的公开案例。',
        depth: 'deep',
        status: 'draft',
      },
      {
        slug: 'samples',
        title: '样本构造与标签',
        summary: '曝光与负样本的定义、归因窗口与样本拼接、负采样及其纠偏、标签泄漏。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'online-learning',
        title: '从批式到流式：增量与在线学习',
        summary: '天级全量、增量更新、实时流式训练；模型新鲜度的收益，以及它与延迟标签的冲突。',
        depth: 'broad',
        status: 'draft',
        notes: [{ slug: 'data-window', title: '训练数据用多久' }],
      },
      {
        slug: 'consistency',
        title: '线上线下一致性与特征穿越',
        summary: '特征快照、时间穿越、训练与服务之间的分布偏移；这类问题如何发现，如何从机制上避免。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'data-quality',
        title: '数据质量：校验、监控与漂移',
        summary: '数据出错为什么难发现；校验和监控看什么，漂移的阈值从哪里来；数据依赖；大促这类特殊时期怎样应对。',
        depth: 'broad',
        status: 'draft',
      },
    ],
  },
  {
    dir: 'systems',
    no: 4,
    label: '第四部分',
    title: '系统与工程',
    intro: '模型能做多大、多长、多新，最终由系统决定。只讲算法工程师需要知道的系统约束。',
    chapters: [
      {
        slug: 'architecture',
        title: '在线架构与时延预算',
        summary: '一次推荐请求经过哪些服务，时延预算如何分配，哪些约束直接决定模型结构。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'training-infra',
        title: '特征平台与训练框架',
        summary: '特征的生产与存储；参数服务器与大规模稀疏 Embedding；从 CPU 到 GPU 训练的迁移。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'inference',
        title: '在线推理与向量检索',
        summary: '模型压缩与量化、GPU 推理、用户侧计算复用与 KV cache；向量索引的演进与选型。',
        depth: 'broad',
        status: 'draft',
      },
    ],
  },
  {
    dir: 'evaluation',
    no: 5,
    label: '第五部分',
    title: '评估、实验与因果',
    intro: '怎么知道一个改动真的有效，以及数据里的偏差从哪里来、怎么处理。',
    chapters: [
      {
        slug: 'offline-eval',
        title: '离线评估与线上线下不一致',
        summary: 'AUC、GAUC、NDCG、校准指标各自衡量什么；离线涨而线上不涨的常见原因。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'ab-testing',
        title: 'AB 实验',
        summary: '分流与指标体系、显著性与方差缩减、实验间干扰、长期效应。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'bias',
        title: '偏差与去偏',
        summary: '位置偏差、曝光偏差、流行度偏差、选择偏差；逆倾向加权与随机流量的使用。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'causal-uplift',
        title: '因果推断与 uplift',
        summary: '从预估“会不会转化”到预估“干预带来多少增量”；uplift 建模的主要方法及其在补贴与营销中的应用。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'explore-coldstart',
        title: '探索利用与冷启动',
        summary: 'Bandit 类方法、新用户与新物品冷启动、流量扶持机制。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'metric-gap',
        title: '优化的指标与业务目标的差距',
        summary: '离线与线上、局部与全局、短期与长期、预测与增量、代理与真实、整体与分组，六种差距各自的公开例子和检查办法。',
        depth: 'broad',
        status: 'draft',
      },
    ],
  },
  {
    dir: 'generative',
    no: 6,
    label: '第六部分',
    title: '生成式推荐与大模型',
    intro: '2023 年之后变化最快的方向。重点是分清已经规模化落地的部分和仍在探索的部分。',
    chapters: [
      {
        slug: 'semantic-id',
        title: '语义 ID 与物品的 token 化',
        summary: '把物品表示为离散 token 序列；语义 ID 在召回和排序中的用法与问题。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'end-to-end',
        title: '端到端生成式推荐',
        summary: '级联架构的结构性问题与生成式范式的动机；从 TIGER 到 OneRec 一类的端到端系统。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'llm4rec',
        title: 'LLM 与推荐的结合',
        summary: 'LLM 作为特征与表示的提供者、作为排序器、作为知识来源；各种结合方式的成本与收益。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'reality-check',
        title: '冷静看：什么已经落地，什么还没有',
        summary: '按成本、时延和收益来源逐项核对，区分已全量、小流量验证和仅有离线结果三种状态。',
        depth: 'broad',
        status: 'draft',
      },
    ],
  },
  {
    dir: 'scenarios',
    no: 7,
    label: '第七部分',
    title: '场景专题',
    intro: '把前面各章的结论落到具体场景上，前两章针对以完单为目标的物品 Feed 和本地生活，接着对照各行业的推荐任务。7.9 起沿购物过程讨论不同点位的选择。',
    chapters: [
      {
        slug: 'conversion-feed',
        title: '以完单为目标的物品 Feed 精排',
        summary: '以完单为目标时的建模要点：稀疏转化、延迟反馈、校准与排序公式、点位与位置效应。',
        depth: 'deep',
        status: 'draft',
        notes: [{ slug: 'practice-notes', title: '一个完单类 Feed 的实践记录' }],
      },
      {
        slug: 'local-services',
        title: '本地生活与出行：时空特性与小流量',
        summary: '位置约束、时段与周期性、供需关系如何进入特征和模型；数据不够支撑大模型时的取舍。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'scenario-overview',
        title: '各类推荐场景对照',
        summary: '内容信息流、视频、电商、广告、Push 和本地生活几类场景，在目标、反馈、供给、约束和链路上的差别。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'content-feed',
        title: '内容信息流',
        summary: '关注流与推荐流混合的社交和图文信息流：多种互动目标、负反馈、创作者与生态。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'video',
        title: '视频：短视频、长视频与直播',
        summary: '没有点击信号时优化什么，时长与留存，内容冷启动，直播的实时性。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'ecommerce',
        title: '电商',
        summary: '转化链路之外的问题：成交额与价格、复购、商品层级、大促与商家侧。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'ads',
        title: '广告',
        summary: '广告比内容推荐多出来的环节：出价与计费、预算与节奏、归因与回传、广告负载。',
        depth: 'broad',
        status: 'draft',
        notes: [
          { slug: 'auction-basics', title: '拍卖与计费的最小必要知识' },
          { slug: 'bidding-basics', title: '自动出价的最小必要知识' },
        ],
      },
      {
        slug: 'push',
        title: 'Push 与通知',
        summary: '从候选生成到送达，比较发与不发、等待与递补，评价长期回访和通知权限的变化。',
        depth: 'deep',
        status: 'draft',
      },
      {
        slug: 'placements',
        title: '推荐点位全景：从首页到支付成功页',
        summary: '沿一次购物过程看各个位置能用哪些信息，怎样分配整页空间，怎样量出多放一栏的收益。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'related-items',
        title: '相关推荐：相似、替代与互补',
        summary: '从一次浏览和一次共购里分别能学到什么，怎样找配件、保证兼容，再决定同类商品占几个位置。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'store-item',
        title: '门店、商品与层级推荐',
        summary: '当一件商品有多家店可卖，先选店会漏掉哪些货，店铺卡片该用哪些商品来代表。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'basket',
        title: '购物篮、凑单与组合推荐',
        summary: '根据已选集合找漏买的东西，算清门槛和实付金额，区分补全当前购物篮、预测下一篮和推荐整套组合。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'marketing',
        title: '营销推荐：优惠券、补贴与用户增长',
        summary: '从不发券的基线算起，比较不同面额的净增收益，在有限预算下分配补贴。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'repeat-purchase',
        title: '复购、补货与周期性需求',
        summary: '同一条购买记录怎样同时支持常购清单和购后降权，如何估计补货时间、评价老品和新品。',
        depth: 'broad',
        status: 'draft',
      },
    ],
  },
  {
    dir: 'appendix',
    no: null,
    label: '附录',
    title: '附录',
    intro: '查阅用。',
    chapters: [
      {
        slug: 'sources',
        title: '论文与文章索引',
        summary: '各章引用的论文和文章，按章节汇总，随章节自动更新。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'glossary',
        title: '术语表',
        summary: '中英文术语对照与一句话解释。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'misc',
        title: '未归类的发现',
        summary: '调研中遇到的、不适合放进某一章但值得知道的工作、数据和文章。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'changelog',
        title: '更新报告与勘误',
        summary: '按版本查看新增内容、修订和勘误，附待核实的条目。',
        depth: 'broad',
        status: 'draft',
      },
      {
        slug: 'companies',
        title: '各公司技术路线速览',
        summary: '把各章时间线上的工作按机构重新排列，随章节自动更新。',
        depth: 'broad',
        status: 'draft',
      },
    ],
  },
]

/** 章节编号，例如 2.5；导读和附录返回空串 */
export function chapterNo(part: Part, index: number): string {
  return part.no === null ? '' : `${part.no}.${index + 1}`
}

export function chapterLink(part: Part, chapter: Chapter): string {
  return `/${part.dir}/${chapter.slug}`
}

export function noteLink(part: Part, note: Note): string {
  return `/${part.dir}/notes/${note.slug}`
}
