---
title: AdaCalib
card: true
kind: model
group: 校准与损失
org: 阿里
year: 2022
venue: SIGIR 2022
paper: https://arxiv.org/abs/2205.07295
summary: 按字段值各自分桶，用桶内后验统计生成保序的分段线性校准函数，桶数随字段值的频次自适应。
aliases: [AdaCalib]
prev: []
---

# AdaCalib

AdaCalib（Doubly-Adaptive Calibration）是阿里广告团队在 2022 年 5 月公开的字段级校准方法，SIGIR 2022 短文。它对字段（如商品 ID）的每个取值各学一条分段线性、保序的校准函数，函数的形状由该取值下分桶的后验统计决定，桶的数量按取值的频次自适应选择。校准模块与主模型合并成一个 checkpoint 上线，用在阿里广告的 CVR 预估上。

## 要解决的问题

广告里 eCPM 由 pCTR、pCVR 和出价相乘得到，预测值偏高或偏低都会影响广告主的目标和平台收入。按某个字段分组后，各组的平均响应率可能相差很大，校准如果不看字段，会对一些取值高估，对另一些低估。所以需要字段级校准，给每个字段值各一个校准函数。

已有方法各有不足。分桶法（直方图分桶、[保序回归](./isotonic-regression.md)）表达能力有限。缩放法（Platt、Gamma Calibration）依赖分布假设。Neural Calibration 把字段信息放进辅助模块去影响输出，字段没有直接进入校准函数的计算。

## 结构

AdaCalib 是后处理校准，建立在已训练好的未校准模型之上。输入是未校准分数 $\hat p$、字段值 $z$ 的分桶边界和后验统计、字段值的频次信息。流程分四步。

![AdaCalib 的训练与服务流程](./images/adacalib/calib_arch.png)
*图：AdaCalib 的训练与服务。来源：AdaCalib 论文。*

第一步，取训练集和 dev 集里字段值为 $z$ 的样本，按未校准分数升序，等频切成 $K$ 个桶，得到 $K+1$ 个边界 $b_k(z)$。第二步，计算每个桶的后验统计 $\boldsymbol p_k(z)$（桶内平均响应率与响应数之和），离散成 ID 后取 Embedding，输入一个全连接层 $\mathrm{MLP}$。第三步，在桶 $k$ 内做线性插值：

$$
\hat p_{calib}=\frac{\mathrm{MLP}(\boldsymbol p_{k+1}(z))-\mathrm{MLP}(\boldsymbol p_k(z))}{b_{k+1}(z)-b_k(z)}\big(\hat p-b_k(z)\big)+\mathrm{MLP}(\boldsymbol p_k(z))
$$

| 符号 | 含义 |
|---|---|
| $b_k(z)$ | 字段值 $z$ 的第 $k$ 个桶边界 |
| $\boldsymbol p_k(z)$ | 第 $k$ 个桶的后验统计 |
| $\mathrm{MLP}(\cdot)$ | 把后验统计映射成边界处的函数值 |

实际在 logit 上做这个映射，并加一个来自 Neural Calibration 的辅助项 $\mathrm{MLP}_{aux}(x)$，再过 Sigmoid。第四步是损失：交叉熵加一个保序约束，$\ell(\hat p_{calib},y)+\sum_k\max\{\mathrm{MLP}(\boldsymbol p_k)-\mathrm{MLP}(\boldsymbol p_{k+1}),0\}$，惩罚斜率为负的桶。论文说，先对桶做保序回归处理，最终效果并不敏感。

::: details 深入：字段自适应分桶
高频的字段值样本多，后验可靠，适合多分桶；低频的取值应当少分桶，避免后验不准。做法是预设 $n$ 个桶数候选，每个候选维护一套校准函数，用字段值的样本总数和 ID Embedding 经全连接层得到分数，再用 Gumbel-softmax 近似硬选择，最终输出为各套输出的加权和，训练时对 $n$ 套都算损失。候选桶数在 CVR 任务取 {5, 10, 20}，CTR 任务取 {2, 4, 8}。把字段值按正样本数分成 10 组，正样本越多的组越多选 20 桶。
:::

::: details 深入：Field-RCE 指标
$$
\text{Field-RCE}=\frac{1}{|\mathcal D|}\sum_{z}\frac{\big|\sum_{(x,y)\in\mathcal D^z}(y-\hat p_{calib})\big|}{\frac{1}{|\mathcal D^z|}\sum_{(x,y)\in\mathcal D^z}y}
$$

$\mathcal D^z$ 是字段值为 $z$ 的测试样本。分子是该组实际响应数与预测概率之和的差的绝对值，分母是该组平均响应率，对所有字段值求和后除以总样本数。论文不用 ECE，理由是模型对所有样本都预测平均响应率时 ECE 也很好，但模型没有用。
:::

## 公开的数字

- **数据。** 阿里广告的 CTR 校准数据 12 亿曝光（字段为商品 ID，969 个取值，前 5 天训练、第 6 天 dev、第 7 天测试）；CVR 校准数据 2 亿点击（商品 ID，542 个取值，60 天训练、7 天 dev、7 天测试）。公开数据集为阿里妈妈点击日志，约 8000 万曝光，字段为 user group ID，13 个取值。
- **配置。** 未校准模型为四层全连接网络。对比方法固定 10 桶。论文没有给出 MLP 宽度和 Gumbel 温度。
- **离线。** Field-RCE（越低越好）。CVR 工业数据：未校准 0.3311，HistoBin 0.3060，IsoReg 0.2329，GammaCalib 0.2095，SIR 0.2579，NeuCalib 0.1920，AdaCalib 0.1666。CTR 工业数据 0.2592 降到 0.1626。消融从上往下逐项去掉组件：0.1666、0.1778、0.1946、0.2120、0.2348。
- **线上。** 阿里广告 CVR 预测模块，对照组是线上的 SIR，一周 A/B：CVR +5.05%，GMV +5.47%。论文没有给出流量比例。
- **成本。** 校准网络是轻量网络，合并进主模型的 checkpoint，不需要独立的校准服务。

## 局限与后续

作者提出的后续方向是稀疏数据下的改进：低频字段值的后验仍然不稳。实验只用单个字段，多个字段同时校准如何组合，论文没有讨论。

AdaCalib 承接的是阿里线上的 SIR（平滑保序回归），后来的 Bayes-SIR、MBCT、Shopee 的 DESC 继续处理分组样本不足的问题。分桶的数量、样本不足时的处理和更新频率见[分组校准的细节：分桶、样本不足与更新频率](../ranking/notes/calibration-binning.md)，整体脉络见[校准与预估准度](../ranking/calibration.md)。
