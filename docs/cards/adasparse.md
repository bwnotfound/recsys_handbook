---
title: AdaSparse
card: true
kind: model
group: 多场景
org: 阿里
year: 2022
venue: CIKM 2022
paper: https://arxiv.org/abs/2206.13108
summary: 用域相关特征为每个域生成神经元级的剪枝系数，让各域走同一个网络里不同的稀疏子结构。
aliases: [AdaSparse]
prev: [star]
---

# AdaSparse

AdaSparse 是阿里广告团队在 2022 年提出的多域 CTR 模型。它不给每个域单独存一套参数，而是在主干 MLP 的每一层旁边加一个轻量的剪枝网络（pruner），根据域相关特征算出每个神经元的权重，把对当前域冗余的神经元去掉。它属于“用场景信号调制共享参数”这一路，与 [STAR](./star.md) 的“每个场景一套私有参数”相对，章节背景见 [多场景](../ranking/multi-scenario.md)。

## 要解决的问题

论文把已有的多域方法分成两类。一类是个体参数：MAML 把每个域当作元任务，[STAR](./star.md) 把参数拆成共享和域私有两部分。它们的计算和内存随域数增长很快，样本少的域泛化也不理想。另一类是生成参数：APG 用辅助网络生成域参数，但要生成的参数量大，不易收敛，对泛化有害，计算开销也大。

作者还强调一个业务现实：广告主会改投放策略（场景、人群、广告位），新出现的域训练数据不足。

## 结构

特征分成域相关特征 $x^d$（例如广告位、场景、用户画像）和域无关特征 $x^a$，Embedding 拼接后得到 $e_d$ 和 $e_a$，主干是普通 MLP：$h^{l+1}=\tanh(W^l h^l)$。每一层有一个 pruner，只有一层全连接，输入当前层的神经元 $h^l$ 和 $e_d$，输出同维度的系数：

$$
\pi^l(d)=S_\epsilon\big(\sigma(W_p^l\cdot[e_d;h^l])\big),\qquad h^l(d)=h^l\odot \pi^l(d)
$$

| 符号 | 含义 |
|---|---|
| $\pi^l(d)$ | 第 $l$ 层、域 $d$ 的神经元系数，长度 $N_l$ |
| $W_p^l$ | 第 $l$ 层 pruner 的参数 |
| $S_\epsilon$ | 软阈值算子，小于阈值的置 0 |
| $\odot$ | 逐元素相乘 |

剪枝在神经元级，不在连接级，因为神经元数远少于连接数。损失只有普通的点击交叉熵，加上下面的稀疏率正则。第 $l$ 层的计算量，STAR 为 $O(D N_l N_{l+1})$，APG 为 $O(D(N_l K+N_{l+1}K))$，AdaSparse 为 $O(D N_l)$，$D$ 是域数。

![AdaSparse 的整体结构和三种系数形式](./images/adasparse/overall.png)
*图：左侧为主干与域相关、域无关 Embedding，右侧为 pruner 和三种系数形式。来源：AdaSparse 论文。*

::: details 深入：三种系数形式
Binarization 用 $\sigma(\alpha v)$，$\alpha$ 在训练中从 0.1 逐步增到上限 5，再用 $S_\epsilon=\text{sign}(|v|-\epsilon)$ 得到 0/1，可以用稀疏算子真正省算力。早期若直接用 0.5 截断，模型没拟合好时会误剪。Scaling 用 $\beta\sigma(v)$（$\beta\ge1$）给每个神经元 0 到 $\beta$ 的软权重，不剪枝。Fusion 用 $\beta\sigma(\alpha v)$ 再套 $v\cdot\text{sign}(|v|-\epsilon)$，小于 $\epsilon$ 的置 0，保留的神经元带幅度。论文取 $\beta=2$，$\epsilon=0.25$。
:::

::: details 深入：稀疏率控制
只加 $\ell_1$ 范数很难把稀疏率压到想要的位置。论文定义 $r^l=1-\|\pi^l\|_1/N_l$，预设区间 $[r_{min},r_{max}]$，取中点 $r$，加正则

$$
R_s=\frac1L\sum_{l=1}^{L}\lambda^l\|r^l-r\|_2
$$

$r^l$ 在区间内时 $\lambda^l=0$，区间外时 $\lambda^l=\hat\lambda|r^l-r|$，$\hat\lambda$ 初始 0.01 并随训练增大，前期少管稀疏、先学好系数。论文取 $[0.15,0.25]$。
:::

## 公开的数字

- **数据。** 公开集 IAAC 有 10.9M 曝光、300 多个域。生产集 2.2B 曝光、约 5000 个域，域相关特征为 {scenario, ad_position, user_profile}。均按时间 4:1:1 划分。
- **配置。** 主干 DNN 和 [DCN-V2](./dcn-v2.md) 各做一组。隐层生产集 512/256/128，公开集 128/64/32；Adam，学习率 0.001，批大小 1024（生产）、256（公开）。
- **离线。** 生产集 DNN 主干，AUC/GAUC：基线 0.7266/0.6669，+STAR 0.7313/0.6762，+APG 0.7332/0.6826，+AdaSparse 0.7359/0.6848。DCN-V2 主干下 AdaSparse 为 0.7378/0.6871。三种系数里 Fusion 最好（AUC 0.7359），Binarization 0.7355，Scaling 0.7334。按样本量把约 5000 个域分五桶，长尾两桶（3000 多个域）只有 AdaSparse 和 MAML 仍有明显提升。<Badge type="info" text="仅离线" />
- **域数的影响。** 域划分少（按 10 个场景）时 STAR 略好，域越细 AdaSparse 的优势越大，但划得过碎效果也会下降。稀疏率区间设到 [0.35, 0.40]，模型仍与基线接近，作者据此认为 MLP 参数冗余。
- **线上。** 广告 CTR 模块，10 天：CTR +4.63%，CPC −3.82%，90% 以上的域 CTR 上升。对照组具体是哪个线上模型，论文没有给出。
- **成本。** 论文只给了上面的复杂度公式，没有延迟、QPS 数字。

## 局限与后续

作者提出以后把剪枝与神经架构搜索结合。论文没有讨论剪枝后线上是否真的用了稀疏算子，也没有给出推理耗时。后续做法可参考 [PEPNet](./pepnet.md)，同样用场景信号调制共享参数，书中的对比见[场景信息怎样注入主干](../ranking/notes/scenario-injection.md)。
