---
title: "AWS SAA Notes — Compute and Scaling"
title_zh: "AWS SAA 学习笔记 — 计算与伸缩"
date: 2026-12-24
category: Study
tags: [AWS, SAA, EC2, scaling, notes]
subtitle: "Load balancers, Auto Scaling groups, health checks, scaling policies and how to pay for EC2."
subtitle_zh: "负载均衡器、Auto Scaling 组、健康检查、伸缩策略，以及 EC2 的付费方式。"
publish: true
pin: false
---

---LANG:EN---

My notes on compute and scaling for the **AWS Solutions Architect Associate (SAA-C03)** exam. My overall progress across all areas is in the VPC post of this series.

## Chapter 0 — Progress

Compute & scaling: **3/5**. Target: **4/5**.

### Changelog

| Date | Milestone | Overall |
|------|-----------|---------|
| 2026-12-24 | **Compute 2 → 3/5.** Learned load balancing, Auto Scaling, health check types, scaling policies and EC2 purchase options. Found all five problems in a ticket-shop design without hints. First version of this post. | 33% → 35% |

## Chapter 1 — One big instance or several

A shop runs on one EC2 instance. It slows down every evening at four times the traffic, and a crash once took it down for two hours.

| | One instance, four times bigger | Several instances |
|---|---|---|
| Evening traffic | Solved | Solved |
| Crash | Still takes the shop down | The others keep serving |
| Cost | Pays for the big size all day | Can follow the traffic |

## Chapter 2 — Load balancer and Auto Scaling group

They do two different jobs and work together:

| Service | Job |
|---|---|
| **Application Load Balancer (ALB)** | Gives customers one address, spreads requests, and stops sending traffic to instances that fail its health check |
| **Auto Scaling group (ASG)** | Adds instances when it's busy, removes them when it's quiet, and replaces failed ones |

An ASG has three numbers: a **minimum**, a **maximum**, and a **desired** count that moves between them.

### Why the minimum is 2

With a minimum of 1, a crash at 3 a.m. takes the shop down until the replacement is ready. With 2 instances in **two Availability Zones**, the shop survives the loss of one instance or one whole zone.

## Chapter 3 — Health checks

By default, the ALB and the ASG look at different things:

| | Checks | On failure |
|---|---|---|
| **ALB** | Requests a page from the app | Stops sending traffic to the instance |
| **ASG (type EC2, the default)** | Only whether the machine is running | Terminates it and starts a new one |

If only the web program crashes, the ALB stops using the instance, but the ASG sees a healthy machine and does nothing. The ASG counts 2 instances while only 1 is serving.

**Fix:** set the ASG's health check type to **ELB**, so it also uses the ALB's result. It then terminates the instance and launches a new one. It doesn't restart the old one.

## Chapter 4 — Scaling policies

| Policy | How it works | Best for |
|---|---|---|
| **Target tracking** | Keeps a measure, such as average CPU, near a target | Traffic nobody predicted |
| **Scheduled scaling** | Changes the numbers at a set time | Peaks at a known time |

- Target tracking reacts **after** the load rises. If a new instance takes 5 minutes to be ready, customers get a slow site for at least that long.
- Scheduled scaling must start early enough for the instances to be ready **before** the peak, with some spare time.
- A schedule knows nothing about surprises, so the two are often used together.
- Lowering the CPU target adds instances earlier, but it costs more and still can't beat a jump that happens within seconds.

### How many instances

Two instances at 40% CPU get four times the traffic. That would need 160%, so both are full. Four instances would run at about 80%, and eight would stay at 40%.

## Chapter 5 — Paying for EC2

| Option | Price | Catch | Use it for |
|---|---|---|---|
| **On-Demand** | Full price | None | Short or changing load that must not be interrupted |
| **Savings Plan / Reserved Instance** | Much cheaper | 1 or 3 year commitment, paid even if unused | Load that runs all the time |
| **Spot** | Up to 90% off | AWS can take it back with a 2-minute warning | Work that can stop and continue later |

For the shop: a Savings Plan for the 2 all-day instances, On-Demand for the evening extras, and Spot for the nightly photo job.

## Chapter 6 — Corrections

- **Slow Friday mornings weren't the load balancer's fault.** The ALB only spreads traffic. How many instances exist is the ASG's job.
- **The ASG doesn't restart a failed instance.** It terminates it and launches a new one.
- **A second zone protects against losing a zone.** Losing one machine is already covered by having 2 instances.
- **The cheapest price isn't always the right one.** I first chose Spot for everything, including the instances serving customers.
- **Scaling starts at the target**, not at the current CPU level.

## Chapter 7 — Checklist

Tick only what I can explain without looking.

- [ ] What a bigger instance solves and what it doesn't
- [ ] The ALB's job and the ASG's job
- [ ] Minimum, maximum and desired
- [ ] Why the minimum should be 2, in two Availability Zones
- [ ] What the ALB checks and what the ASG checks by default
- [ ] Why a crashed web program isn't replaced by default, and the fix
- [ ] When to use target tracking and when to use a schedule
- [ ] Why scheduled scaling must start before the peak
- [ ] On-Demand, Savings Plan and Spot: the catch of each
- [ ] Which purchase option fits steady, short and interruptible work

## Chapter 8 — Practice scenario with answers

A ticket shop has an ALB and an ASG (minimum 2, desired 2, maximum 10). Everything runs in one zone on Spot, the health check type is the default, and the only policy is target tracking at 60% CPU. New instances take 6 minutes. Sales open on Fridays at 10:00.

| Problem | Change |
|---|---|
| Slow every Friday at 10:00 | Scheduled scaling that starts well before 10:00, with target tracking kept for surprises |
| The 10:00 crowd may need more than the usual capacity | Set the scheduled number from the real load, and raise the maximum if 10 isn't enough |
| One zone fails and everything stops | Spread the ASG over at least two zones |
| A frozen web program isn't replaced | Health check type ELB |
| Spot can disappear during a sale | Savings Plan for the 2 all-day instances, On-Demand for the extras |

## Chapter 9 — What's next

Still to learn: instance types, what a stopped instance still costs, and when to use Lambda or containers instead of EC2.

---LANG:ZH---

这是我备考 **AWS Solutions Architect Associate（SAA-C03）** 时关于计算与伸缩的笔记。所有领域的总体进度在本系列的 VPC 笔记里。

## 第 0 章 — 学习进度

计算与伸缩：**3/5**。目标：**4/5**。

### 更新记录

| 日期 | 里程碑 | 总体 |
|------|-----------|---------|
| 2026-12-24 | **计算 2 → 3/5。** 学习了负载均衡、Auto Scaling、健康检查类型、伸缩策略和 EC2 付费方式。在没有提示的情况下，找出了一个售票网站设计中的全部五个问题。这篇笔记的第一版。 | 33% → 35% |

## 第 1 章 — 一台大实例还是多台实例

一个商店运行在一台 EC2 实例上。每天晚上流量变成四倍时会变慢，还曾经因为崩溃停了两个小时。

| | 一台四倍大的实例 | 多台实例 |
|---|---|---|
| 晚间流量 | 解决 | 解决 |
| 崩溃 | 商店仍然会停 | 其他实例继续服务 |
| 成本 | 全天都按大规格付费 | 可以跟着流量变化 |

## 第 2 章 — 负载均衡器与 Auto Scaling 组

它们负责两件不同的事，并且互相配合：

| 服务 | 职责 |
|---|---|
| **Application Load Balancer（ALB）** | 给客户一个统一的地址，分散请求，并停止向没通过健康检查的实例发送流量 |
| **Auto Scaling 组（ASG）** | 繁忙时增加实例，空闲时减少实例，并替换故障实例 |

ASG 有三个数字：**最小值**、**最大值**，以及在两者之间变化的**期望值**。

### 为什么最小值是 2

如果最小值是 1，凌晨 3 点的一次崩溃会让商店停到新实例就绪为止。如果有 2 台实例，分别位于**两个可用区**，那么失去一台实例或整个可用区，商店都能继续运行。

## 第 3 章 — 健康检查

默认情况下，ALB 和 ASG 检查的内容不同：

| | 检查什么 | 失败时 |
|---|---|---|
| **ALB** | 向应用请求一个页面 | 停止向该实例发送流量 |
| **ASG（默认类型 EC2）** | 只看机器是否在运行 | 终止该实例并启动新实例 |

如果只是 Web 程序崩溃，ALB 会停用这台实例，但 ASG 看到的是健康的机器，所以什么也不做。ASG 以为有 2 台实例，实际只有 1 台在服务。

**解决办法：** 把 ASG 的健康检查类型设为 **ELB**，让它也使用 ALB 的结果。这样它会终止这台实例并启动一台新的，而不是重启旧的。

## 第 4 章 — 伸缩策略

| 策略 | 工作方式 | 适合 |
|---|---|---|
| **目标跟踪** | 让某个指标（例如平均 CPU）保持在目标附近 | 没人预料到的流量 |
| **计划伸缩** | 在设定的时间修改数量 | 时间已知的高峰 |

- 目标跟踪在负载上升**之后**才反应。如果新实例需要 5 分钟就绪，客户至少有这么长时间会觉得网站很慢。
- 计划伸缩必须提前开始，让实例在高峰**之前**就绪，并留一些余量。
- 计划无法预知意外，所以两者经常一起使用。
- 降低 CPU 目标会更早增加实例，但成本更高，而且仍然赶不上几秒内发生的激增。

### 需要多少台实例

两台 CPU 为 40% 的实例遇到四倍流量，需要 160%，所以两台都会满载。四台大约是 80%，八台才能保持 40%。

## 第 5 章 — EC2 的付费方式

| 方式 | 价格 | 代价 | 适合 |
|---|---|---|---|
| **按需（On-Demand）** | 全价 | 无 | 不能中断的短期或变化的负载 |
| **Savings Plan / 预留实例** | 便宜很多 | 承诺 1 年或 3 年，不用也要付费 | 一直运行的负载 |
| **Spot** | 最多便宜 90% | AWS 可以提前 2 分钟通知后收回 | 可以中断、之后再继续的工作 |

对这个商店来说：2 台全天运行的实例用 Savings Plan，晚间增加的实例用按需，夜间的图片任务用 Spot。

## 第 6 章 — 纠正

- **周五早上变慢不是负载均衡器的问题。** ALB 只负责分散流量，有多少台实例由 ASG 决定。
- **ASG 不会重启故障实例。** 它会终止旧实例并启动新实例。
- **第二个可用区防的是整个可用区故障。** 单台机器故障，有 2 台实例就已经能应对。
- **最便宜的不一定是对的。** 我一开始全部选了 Spot，连服务客户的实例也是。
- **达到目标值才开始伸缩**，而不是超过当前的 CPU 水平。

## 第 7 章 — 自查清单

只勾选不看笔记也能解释的内容。

- [ ] 更大的实例能解决什么，不能解决什么
- [ ] ALB 的职责和 ASG 的职责
- [ ] 最小值、最大值和期望值
- [ ] 为什么最小值应该是 2，并且分布在两个可用区
- [ ] 默认情况下 ALB 检查什么，ASG 检查什么
- [ ] 为什么崩溃的 Web 程序默认不会被替换，以及如何解决
- [ ] 什么时候用目标跟踪，什么时候用计划伸缩
- [ ] 为什么计划伸缩必须在高峰之前开始
- [ ] 按需、Savings Plan 和 Spot 各自的代价
- [ ] 稳定的、短期的和可中断的工作分别适合哪种付费方式

## 第 8 章 — 练习场景与答案

一个售票网站有一个 ALB 和一个 ASG（最小 2，期望 2，最大 10）。所有实例都是 Spot，并且位于同一个可用区。健康检查类型是默认值，唯一的策略是 CPU 60% 的目标跟踪。新实例需要 6 分钟就绪。每周五 10:00 开售。

| 问题 | 修改 |
|---|---|
| 每周五 10:00 变慢 | 使用计划伸缩，在 10:00 之前提前开始，并保留目标跟踪应对意外 |
| 10:00 的人群可能需要比平时更多的容量 | 根据真实负载设定计划的数量，如果 10 台不够就提高最大值 |
| 一个可用区故障，全部停止 | 让 ASG 分布在至少两个可用区 |
| 卡死的 Web 程序没有被替换 | 健康检查类型设为 ELB |
| Spot 可能在开售时被收回 | 2 台全天实例用 Savings Plan，增加的实例用按需 |

## 第 9 章 — 接下来

还要学习：实例类型、停止的实例还会产生哪些费用，以及什么时候用 Lambda 或容器代替 EC2。
