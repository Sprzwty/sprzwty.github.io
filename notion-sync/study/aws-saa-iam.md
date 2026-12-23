---
title: "AWS SAA Notes — IAM and Access Control"
title_zh: "AWS SAA 学习笔记 — IAM 与访问控制"
date: 2026-12-23
category: Study
tags: [AWS, SAA, IAM, security, notes]
subtitle: "Users vs roles, temporary credentials, default deny, explicit deny and least privilege."
subtitle_zh: "用户与角色、临时凭证、默认拒绝、显式拒绝与最小权限。"
publish: true
pin: false
---

---LANG:EN---

My notes on IAM for the **AWS Solutions Architect Associate (SAA-C03)** exam. My overall progress across all areas is in the VPC post of this series.

## Chapter 0 — Progress

IAM & access control: **3/5**. Target: **4/5**.

### Changelog

| Date | Milestone | Overall |
|------|-----------|---------|
| 2026-12-23 | **IAM 2 → 3/5.** Learned cross-account access: trust policy vs permissions policy, AssumeRole, and how to cut off access immediately. | 30% → 33% |
| 2026-12-23 | **IAM 1 → 2/5.** Learned roles and temporary credentials, default deny, explicit deny and least privilege. First version of this post. | 28% → 30% |

## Chapter 1 — What IAM does

**IAM** stands for **Identity and Access Management**. For every request, it answers two questions:

1. **Who are you?** (identity)
2. **What are you allowed to do?** (access)

Whatever proves an identity is called a **credential**. Access keys are one type.

## Chapter 2 — The stored-key problem

An app on EC2 keeps its access keys in a config file. Moving them into Secrets Manager seems safer, but Secrets Manager also needs the caller to prove who it is:

1. The app needs a credential to open Secrets Manager.
2. That credential is locked inside Secrets Manager.
3. The first request is refused.

Storing that first credential anywhere else on the instance only brings back the config file problem. The way out is to **store no credential at all**.

## Chapter 3 — IAM roles

A **role** is an identity with permissions attached, but no password and no permanent keys.

1. A person creates the role once and decides what it may do.
2. The role is attached to the place where the code runs. On EC2, the wrapper that attaches it is an **instance profile**.
3. AWS supplies **temporary credentials** and renews them automatically. The service behind them is **STS** (Security Token Service).
4. The AWS SDK finds those credentials by itself.

This works for instances launched at 3 a.m. too: the human decision was made in advance.

### User vs role

| | IAM user + access keys | IAM role |
|---|---|---|
| Think of it as | A personal key | A job badge borrowed from reception |
| Lifetime | Until someone turns it off | Temporary, usually hours |
| Renewal | By hand | Automatic |
| Stored by me | Yes | No |
| Stolen copy a month later | Still works | Expired |

A stolen copy of role credentials works until it expires. A role limits the damage; it doesn't prevent theft.

### The attached role decides, not the launcher

| Instance | Launched by | Role attached | Request |
|---|---|---|---|
| 11 | Hand | No | Fails |
| 12 | Hand | Yes | Succeeds |
| 13 | Auto Scaling | No | Fails |

### No key in the code

With access keys:

```python
db = boto3.client(
    "dynamodb",
    aws_access_key_id="AKIA...",
    aws_secret_access_key="...",
)
db.put_item(TableName="orders", Item=record)
```

With a role:

```python
db = boto3.client("dynamodb")
db.put_item(TableName="orders", Item=record)
```

If the second version goes public, a stranger can copy it, but on their laptop it has no role and no credentials, so the request fails. In my Lambda function, the same code succeeds because the role is attached there.

> The code says **what to do**. The attached role proves **who is asking**.

AWS judges a request by its credentials. A stranger holding valid access keys looks exactly like the app.

## Chapter 4 — How policies are evaluated

1. Does any policy explicitly **deny** it? Refused.
2. If not, does any policy explicitly **allow** it? Allowed.
3. Neither? Refused. This is **default deny** (implicit deny).

**An explicit deny always wins**, however many allows there are. Policies have no order. This makes a deny a guardrail: someone adding a broad allow later can't remove the protection by accident.

### Default deny vs explicit deny

```
Version 1:  Allow  add item       on orders

Version 2:  Allow  add item       on orders
            Deny   read, delete   on orders
```

Both refuse reads today. If a second policy later allows reading, it works in Version 1 and still fails in Version 2.

### Compared with the VPC firewalls

| | How it decides |
|---|---|
| Security Group | Any matching allow passes. No deny rules |
| NACL | Lowest-numbered matching rule wins |
| IAM policies | Explicit deny, then allow, then default deny. No order |

## Chapter 5 — Least privilege

Allow only the actions needed, only on the resources needed. A function that adds orders gets "allow add item on the orders table" and nothing else.

Full administrator access plus one deny is not least privilege: everything except that one action is still open.

## Chapter 6 — Cross-account access

An audit company with its own AWS account must read files in my `reports` bucket for three months. I don't create a user and send them keys. I create a **role in my account** that they can borrow.

It has to be my account, because only I may grant access to my data. If a policy written in someone else's account were enough, anyone could give themselves access to any company's files.

### Two policies on one role

| Policy | Question it answers | For the audit company |
|---|---|---|
| **Trust policy** | Who may borrow this role? | The audit company's account |
| **Permissions policy** | What does the role allow? | Read files in the reports bucket |

### How they borrow it

1. Their software asks STS to borrow the role. This call is **AssumeRole**.
2. STS checks the trust policy. If they aren't listed, it refuses.
3. If they are, STS returns temporary credentials.
4. Their software calls S3, and the permissions policy decides what's allowed.

Their own account must also allow their software to call AssumeRole on my role. For my own EC2 instances and Lambda functions, AWS does the borrowing for me.

### Which policy is broken?

| Setup | Fails at | Fix |
|---|---|---|
| Trust is right, permissions are empty | Reading the files (default deny) | Permissions policy |
| Permissions are right, trust doesn't list them | Borrowing the role | Trust policy |

### Ending the access

- **Removing them from the trust policy** stops new borrowing. Credentials already issued keep working until they expire.
- **Changing the permissions policy** affects credentials already in use, because permissions are checked on every request. Use this to stop access right away (allow a few seconds for the change to spread).

> The trust policy is checked when the role is borrowed. The permissions policy is checked on every request.

## Chapter 7 — Corrections

- **IAM is not "Information Access Manager".** It's Identity and Access Management.
- **A role isn't a robot that manages a key.** It's an identity. AWS issues and renews the temporary credentials.
- **With a role, there is no key in the code**, not even a hidden one.
- **IAM user access keys have no built-in expiry date.** Expiring credentials come from roles.
- **Being launched by Auto Scaling doesn't grant access.** The attached role does.
- **A role can't be attached to someone else's account.** It lives in my account, and they borrow it.

## Chapter 8 — Checklist

Tick only what I can explain without looking.

- [ ] IAM answers "who are you" and "what may you do"
- [ ] Why storing the first credential in Secrets Manager can't work
- [ ] A role has permissions but no permanent keys
- [ ] An instance profile attaches a role to an EC2 instance
- [ ] STS issues temporary credentials, and AWS renews them
- [ ] User keys last until turned off; role credentials expire
- [ ] Why public code that relies on a role gives a stranger nothing
- [ ] Default deny: anything not allowed is refused
- [ ] An explicit deny beats any number of allows
- [ ] The difference between default deny and explicit deny when an allow is added later
- [ ] Least privilege: only the needed actions on the needed resources
- [ ] Cross-account access: the role is created in the account that owns the data
- [ ] Trust policy = who may borrow; permissions policy = what it allows
- [ ] AssumeRole asks STS for the role's temporary credentials
- [ ] Trust changes stop new borrowing; permission changes affect credentials in use

## Chapter 9 — Practice scenarios with answers

**1. An EC2 app must read files from one S3 bucket. How does it get access?**
Attach a role whose policy allows reading that bucket. No access keys.

**2. Same app, same account, but no role attached. What happens?**
The request fails. The app has no credentials.

**3. One policy allows all S3 actions, another denies deleting, a third allows everything. Can the role delete?**
No. An explicit deny always wins.

**4. A policy allows only reading a secret. Can the role delete it?**
No. Default deny.

**5. Access keys were copied from an instance a month ago. Do they still work?**
Yes, unless someone deactivated or deleted them. Role credentials would have expired.

**6. Another company's software needs to read one of my buckets. What do I set up?**
A role in my account: the trust policy names their account, and the permissions policy allows only reading that bucket.

**7. They borrowed the role 10 minutes ago for one hour. I remove them from the trust policy. Can they still read?**
Yes, until the credentials expire. To stop it now, change the permissions policy.

## Chapter 10 — Not covered yet

- User groups
- Identity-based vs resource-based policies
- Organizations and service control policies (SCPs)
- MFA and protecting the root account

---LANG:ZH---

这是我为 **AWS Solutions Architect Associate (SAA-C03)** 考试整理的 IAM 笔记。所有领域的总体进度记录在本系列的 VPC 笔记里。

## 第 0 章 — 学习进度

IAM 与访问控制：**3/5**。目标：**4/5**。

### 更新记录

| 日期 | 里程碑 | 总体 |
|------|-----------|---------|
| 2026-12-23 | **IAM 2 → 3/5。** 学习了跨账户访问：信任策略与权限策略、AssumeRole，以及如何立即切断访问。 | 30% → 33% |
| 2026-12-23 | **IAM 1 → 2/5。** 学习了角色与临时凭证、默认拒绝、显式拒绝和最小权限。发布本文第一版。 | 28% → 30% |

## 第 1 章 — IAM 的作用

**IAM** 是 **Identity and Access Management**（身份与访问管理）的缩写。对每一个请求，它回答两个问题：

1. **你是谁？**（身份）
2. **你可以做什么？**（访问权限）

用来证明身份的东西叫**凭证**。访问密钥就是其中一种。

## 第 2 章 — 存放密钥的难题

EC2 上的应用把访问密钥放在配置文件里。移到 Secrets Manager 看起来更安全，但 Secrets Manager 同样要求调用者证明身份：

1. 应用需要凭证才能打开 Secrets Manager。
2. 这个凭证锁在 Secrets Manager 里面。
3. 第一个请求就被拒绝。

把这第一个凭证存到实例上的其他地方，只会回到配置文件的老问题。出路是**完全不存放凭证**。

## 第 3 章 — IAM 角色

**角色**是一个附带权限的身份，但没有密码，也没有永久密钥。

1. 由人创建一次角色，并决定它可以做什么。
2. 把角色附加到代码运行的地方。在 EC2 上，负责附加角色的外壳叫**实例配置文件**（instance profile）。
3. AWS 提供**临时凭证**并自动更新。背后的服务是 **STS**（Security Token Service）。
4. AWS SDK 会自己找到这些凭证。

凌晨 3 点启动的实例也没问题：人的决定早已提前做好。

### 用户与角色

| | IAM 用户 + 访问密钥 | IAM 角色 |
|---|---|---|
| 可以理解为 | 私人钥匙 | 从前台借用的工作证 |
| 有效期 | 直到有人停用 | 临时，通常几小时 |
| 更新 | 手动 | 自动 |
| 需要我保存 | 是 | 否 |
| 被盗副本一个月后 | 仍然有效 | 已过期 |

被盗的角色凭证在过期之前仍然有效。角色能限制损失，但不能防止被盗。

### 起决定作用的是附加的角色，不是谁启动的

| 实例 | 启动方式 | 是否附加角色 | 请求 |
|---|---|---|---|
| 11 | 手动 | 否 | 失败 |
| 12 | 手动 | 是 | 成功 |
| 13 | Auto Scaling | 否 | 失败 |

### 代码里没有密钥

使用访问密钥：

```python
db = boto3.client(
    "dynamodb",
    aws_access_key_id="AKIA...",
    aws_secret_access_key="...",
)
db.put_item(TableName="orders", Item=record)
```

使用角色：

```python
db = boto3.client("dynamodb")
db.put_item(TableName="orders", Item=record)
```

如果第二个版本被公开，陌生人可以复制代码，但他的电脑上没有角色，也没有凭证，所以请求会失败。同样的代码在我的 Lambda 函数里能成功，因为那里附加了角色。

> 代码说明**要做什么**。附加的角色证明**是谁在请求**。

AWS 根据凭证判断请求。持有有效访问密钥的陌生人，在 AWS 看来和应用没有区别。

## 第 4 章 — 策略如何评估

1. 有没有策略显式**拒绝**？有就拒绝。
2. 如果没有，有没有策略显式**允许**？有就允许。
3. 都没有？拒绝。这就是**默认拒绝**（隐式拒绝）。

**显式拒绝永远优先**，不管有多少条允许。策略没有先后顺序。因此拒绝可以当作护栏：以后有人添加宽泛的允许时，不会不小心去掉这层保护。

### 默认拒绝与显式拒绝

```
版本 1：  允许  添加记录     on orders

版本 2：  允许  添加记录     on orders
          拒绝  读取、删除   on orders
```

现在两个版本都拒绝读取。如果以后再加一条允许读取的策略，版本 1 可以读取，版本 2 仍然失败。

### 与 VPC 防火墙对比

| | 如何决定 |
|---|---|
| 安全组 | 有任何一条匹配的允许就放行，没有拒绝规则 |
| NACL | 编号最小的匹配规则生效 |
| IAM 策略 | 先看显式拒绝，再看允许，最后默认拒绝。没有顺序 |

## 第 5 章 — 最小权限

只允许需要的操作，只针对需要的资源。一个负责添加订单的函数，只需要“允许在 orders 表中添加记录”，别的都不给。

完全管理员权限再加一条拒绝，不是最小权限：除了那一个操作，其他全都开放。

## 第 6 章 — 跨账户访问

一家审计公司有自己的 AWS 账户，需要在三个月内读取我的 `reports` 存储桶。我不会创建用户再把密钥发给他们，而是**在我的账户里创建一个角色**，让他们借用。

角色必须在我的账户里，因为只有我才能授权别人访问我的数据。如果别人账户里写的策略就足够，那么任何人都可以给自己授权，读取任何公司的文件。

### 一个角色上的两种策略

| 策略 | 回答的问题 | 对审计公司来说 |
|---|---|---|
| **信任策略** | 谁可以借用这个角色？ | 审计公司的账户 |
| **权限策略** | 这个角色允许做什么？ | 读取 reports 存储桶里的文件 |

### 他们如何借用角色

1. 他们的软件向 STS 请求借用角色，这个调用叫 **AssumeRole**。
2. STS 检查信任策略。如果他们不在名单里，就拒绝。
3. 如果在名单里，STS 返回临时凭证。
4. 他们的软件调用 S3，由权限策略决定允许做什么。

他们自己的账户也必须允许软件对我的角色调用 AssumeRole。对于我自己的 EC2 实例和 Lambda 函数，AWS 会替我完成借用这一步。

### 是哪个策略出了问题？

| 配置 | 失败的步骤 | 要修改的策略 |
|---|---|---|
| 信任正确，权限为空 | 读取文件（默认拒绝） | 权限策略 |
| 权限正确，信任名单里没有他们 | 借用角色 | 信任策略 |

### 结束访问

- **从信任策略里移除他们**，只能阻止新的借用。已经签发的凭证在过期前仍然有效。
- **修改权限策略**会影响正在使用的凭证，因为每个请求都会检查权限。需要立即停止访问时用这个方法（更改生效可能需要几秒）。

> 信任策略在借用角色时检查。权限策略在每个请求时检查。

## 第 7 章 — 纠正

- **IAM 不是“Information Access Manager”。** 它是 Identity and Access Management。
- **角色不是管理密钥的机器人。** 它是一个身份，临时凭证由 AWS 签发和更新。
- **使用角色时，代码里没有密钥**，也没有隐藏的密钥。
- **IAM 用户的访问密钥没有内置的过期时间。** 会过期的凭证来自角色。
- **由 Auto Scaling 启动并不会带来权限。** 附加的角色才会。
- **角色不能附加到别人的账户上。** 它留在我的账户里，由对方来借用。

## 第 8 章 — 自查清单

只勾选不看笔记也能解释的内容。

- [ ] IAM 回答“你是谁”和“你可以做什么”
- [ ] 为什么不能把第一个凭证存进 Secrets Manager
- [ ] 角色有权限，但没有永久密钥
- [ ] 实例配置文件把角色附加到 EC2 实例
- [ ] STS 签发临时凭证，由 AWS 自动更新
- [ ] 用户密钥在停用前一直有效，角色凭证会过期
- [ ] 为什么依赖角色的代码公开后，陌生人什么也得不到
- [ ] 默认拒绝：没有被允许的都会被拒绝
- [ ] 显式拒绝胜过任意数量的允许
- [ ] 以后添加允许时，默认拒绝与显式拒绝的区别
- [ ] 最小权限：只给需要的操作和需要的资源
- [ ] 跨账户访问：角色创建在拥有数据的账户里
- [ ] 信任策略 = 谁可以借用；权限策略 = 允许做什么
- [ ] AssumeRole 向 STS 申请角色的临时凭证
- [ ] 修改信任策略阻止新的借用；修改权限策略影响正在使用的凭证

## 第 9 章 — 练习场景与答案

**1. EC2 应用需要读取一个 S3 存储桶里的文件，怎样获得权限？**
附加一个角色，其策略允许读取这个存储桶。不使用访问密钥。

**2. 同一个应用、同一个账户，但没有附加角色，会怎样？**
请求失败，因为应用没有凭证。

**3. 一条策略允许所有 S3 操作，另一条拒绝删除，第三条允许一切。角色能删除吗？**
不能。显式拒绝永远优先。

**4. 策略只允许读取一个密钥，角色能删除它吗？**
不能。默认拒绝。

**5. 一个月前从实例上复制走的访问密钥还有效吗？**
有效，除非有人停用或删除了它。角色凭证则早已过期。

**6. 另一家公司的软件需要读取我的一个存储桶，我该怎么设置？**
在我的账户里创建一个角色：信任策略写明对方的账户，权限策略只允许读取这个存储桶。

**7. 他们 10 分钟前借用了角色，有效期一小时。我把他们从信任策略里移除，他们还能读取吗？**
能，直到凭证过期。要立即停止，就修改权限策略。

## 第 10 章 — 还没学到

- 用户组
- 基于身份的策略与基于资源的策略
- Organizations 与服务控制策略（SCP）
- MFA 与根账户保护
