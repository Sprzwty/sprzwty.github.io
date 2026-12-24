---
title: "AWS SAA Notes — VPC Routing and Firewalls"
title_zh: "AWS SAA 学习笔记 — VPC 路由与防火墙"
date: 2026-12-18
category: Study
tags: [AWS, SAA, VPC, networking, notes]
subtitle: "Everything I've learned about VPC networking so far: gateways, route tables, Security Groups vs NACLs, ephemeral ports, traffic paths, endpoints, peering and Transit Gateway."
subtitle_zh: "目前学到的 VPC 网络全部要点：网关、路由表、安全组与网络 ACL、临时端口、流量路径、终端节点、对等连接与 Transit Gateway。"
publish: true
pin: false
---

---LANG:EN---

I'm studying for the **AWS Solutions Architect Associate (SAA-C03)** exam. This post collects every point I've learned so far, from the very first question onward. It's organized as chapters, and ends with a full checklist, worked practice scenarios, and the questions I haven't covered yet.

**How to use it:** read the chapters once, then come back to the checklist in Chapter 11 and tick only what I can explain *without looking*.

## Chapter 0 — Progress

Target: **4/5** in every area ("can do it on my own").

| Area | Level |
|------|-------|
| IAM & access control | 3/5 |
| VPC networking | 2/5 |
| Compute & scaling | 3/5 ← current focus |
| Storage | 1/5 |
| Databases | 1/5 |
| Resilience & DR | 1/5 |
| Decoupling & integration | 1/5 |
| Data protection & security | 1/5 |
| Cost optimization | 1/5 |
| Edge & hybrid | 0/5 |

Overall: about **35%**.

*Levels: 0 unaware · 1 heard of it · 2 can follow along · 3 can do with help · 4 can do on my own · 5 can teach it / handle edge cases.*

The exam's four domains: secure architectures, resilient architectures, high-performing architectures, cost-optimized architectures. VPC networking shows up in all four.

### Changelog

Each milestone (a level change or a finished topic) is logged here, newest first.

| Date | Milestone | Overall |
|------|-----------|---------|
| 2026-12-24 | **Compute 2 → 3/5.** Learned load balancing, Auto Scaling, health check types, scaling policies and EC2 purchase options. Found all five problems in a ticket-shop design without hints. Compute now has its own post in this series. | 33% → 35% |
| 2026-12-24 | Finished the **IAM** material: SCPs, bucket policies, user groups, the root user and MFA, and time-limited access. Still 3/5: in a mixed test I left out the partner role's trust policy until prompted. Next: compute and scaling. | 33% |
| 2026-12-23 | **IAM 2 → 3/5.** Learned cross-account access: trust policy vs permissions policy, AssumeRole, and how to cut off access immediately. | 30% → 33% |
| 2026-12-23 | **IAM 1 → 2/5.** Learned roles and temporary credentials, default deny, explicit deny and least privilege. IAM now has its own post in this series. | 28% → 30% |
| 2026-12-22 | **VPC networking 3 → 2/5.** Failed a surprise review: I said a public web server still works with the Internet Gateway detached. Worked through inbound direction, same-VPC routing and what NAT really changes. | 30% → 28% |
| 2026-12-22 | Started **IAM**. First question: if the app's keys move to Secrets Manager, what credentials does it use to call Secrets Manager? Added this changelog and a Chinese version. | 30% |
| 2026-12-21 | Rewrote the notes as Chapters 0–13, with a 68-point checklist and 14 practice scenarios. | 30% |
| 2026-12-18 → 21 | **VPC networking 2 → 3/5.** Covered NAT Gateway placement, rule order, end-to-end traffic paths, VPC endpoints, and peering vs Transit Gateway. Dropped back to 2/5 after failing a review on the Internet Gateway's role, then earned 3/5 again. | 28% → 30% |
| 2026-12-18 | Started the course. A diagnostic placed all 10 areas. **VPC networking reached 2/5** (public subnets, Security Groups vs NACLs, ephemeral ports). Published the first version of this post. | 28% |

## Chapter 1 — The big picture

### What a VPC is

- A **VPC (Virtual Private Cloud)** is my own private, isolated network inside AWS.
- It is the **network itself**, not a connector to the internet. (My first wrong guess was that a VPC "connects the internet to a private subnet". It doesn't.)
- Inside a VPC I create **subnets**. Each subnet lives in **exactly one Availability Zone (AZ)**, and a subnet always belongs to a single VPC.
- Each subnet is associated with a **route table**, which decides where its traffic can go.

### A building analogy

| AWS | Building | What it does |
|---|---|---|
| VPC | The building | My isolated private network |
| Subnet | A hallway of rooms | A slice of the VPC in one AZ |
| Route table | The signs in the hallway | Where traffic is allowed to head |
| Internet Gateway (IGW) | The front door | The only way in or out to the internet. Two-way. |
| NAT Gateway | An exit-only turnstile | Private instances can go out; nobody can start a connection in |
| NACL | The guard for a hallway | Checks traffic entering and leaving a subnet |
| Security Group (SG) | The lock on each room | Checks traffic entering and leaving an instance |

> Routing decides where traffic **can go**. Firewalls decide whether it's **allowed**.

## Chapter 2 — The Internet Gateway and public subnets

### The Internet Gateway

- The IGW is the VPC's **only door to the internet**.
- It is **two-way**: traffic can leave through it, and traffic from the internet can come in through it.
- It sits at the **edge of the VPC, outside the subnets**. That doesn't make it irrelevant. Being at the edge is exactly why **every packet** between the internet and the VPC passes through it.
- It maps an instance's **public IP** to the instance's **private IP**.

### What makes a subnet public

- Every route table has a **`local` route** that covers traffic inside the VPC only. With only that route, nothing reaches the internet.
- A subnet is **public** when its route table has `0.0.0.0/0 → Internet Gateway`.
- A subnet is **private** when it has no such route.
- A route always points from a destination to a **component that carries traffic** (IGW, NAT Gateway, endpoint…), never to the instances themselves.

### The exposure trap

Routing a "private" subnet straight to the IGW makes it a **public** subnet. Any instance there with a public IP becomes reachable from the internet, and only the firewalls stand in the way. It meets "can download patches" but breaks "nothing on the internet may connect in".

## Chapter 3 — NAT Gateway

### The problem it solves

Private instances often need to reach out (OS patches, external APIs) while staying unreachable from the internet.

### How it works: a home router

My home PC is safe because of my **home router**, not because of the internet connection itself. The router does **NAT (Network Address Translation)**:

1. My PC sends a request from its private address.
2. The router swaps in its own public address and **remembers the conversation**.
3. The reply comes back to the router, which knows which PC asked.
4. Anything that tries to start a *new* connection from outside is dropped, because the router doesn't know which PC it's for.

The **NAT Gateway** is AWS's version of that router. It is **outbound-only**: it never accepts a new connection that starts on the internet. A web server with its own public IP doesn't use a NAT at all.

### Where it lives and why

| Subnet | Route table | Contains |
|---|---|---|
| Public | `0.0.0.0/0 → IGW` | NAT Gateway |
| Private | `0.0.0.0/0 → NAT Gateway` | App instances, no public IPs |

The NAT Gateway must sit in a **public** subnet:

- It doesn't replace the IGW. It only translates addresses, then still needs the IGW to reach the internet.
- In the private subnet, its only internet route (`0.0.0.0/0 → NAT Gateway`) would point back at itself.
- Needing a route to the IGW is, by definition, what makes its subnet public.

> **The IGW is the door. The NAT Gateway is a one-way guard placed just inside it.**

### Other facts

- **Many instances can share one NAT Gateway.**
- A NAT Gateway can't be moved between subnets. To "move" one, delete it and create a new one.
- It charges **per GB of data processed** (plus hourly). Big transfers through it get expensive (see Chapter 8).

### Two broken setups to recognise

**"Patches still fail":** NAT Gateway in subnet A, private route `0.0.0.0/0 → NAT`, but subnet A's route table has only `local`. The NAT Gateway can't get out. **Fix:** add `0.0.0.0/0 → IGW` to subnet A.

**"Patches work, but security flags it":** private subnet routes `0.0.0.0/0 → IGW`, instances have public IPs, NAT Gateway sits unused in the private subnet. The instances are exposed. **Fix:**

1. Create a public subnet with `0.0.0.0/0 → IGW`.
2. Create the NAT Gateway there (delete the old one).
3. Change the private route to `0.0.0.0/0 → NAT Gateway`.
4. Remove the instances' public IPs.

## Chapter 4 — Security Groups vs NACLs

### The comparison

| | Security Group | Network ACL |
|---|---|---|
| Applies to | One instance (its network interface) | A whole subnet |
| Rules | **Allow only** | **Allow and deny** |
| Order | None: traffic passes if *any* rule allows it | Lowest rule number first; first match wins |
| State | **Stateful**: replies to allowed traffic are allowed automatically | **Stateless**: each direction is checked on its own, no memory |
| Default | New SG: **outbound allow all, no inbound** | Default NACL: allow all. Custom NACL: deny all until rules are added |

### Stateful only covers replies

- If a request is allowed **in**, the SG lets the **reply** out with no outbound rule.
- If the instance **starts** a connection (downloading a patch), nothing came in first, so the SG needs an **outbound** rule, e.g. `TCP · 443 · 0.0.0.0/0 · ALLOW`.
- With **zero outbound rules**, the patch request does not get out.
- New SGs come with an allow-all outbound rule, which is why outbound usually "just works". Delete it and every new outbound connection fails.

### The SG is always on the path

The SG is attached to the instance, so every packet in or out of the instance is checked by it, whether the subnet is public or private. Public vs private changes **routing**, never removes the **firewalls**.

### Blocking a specific IP

To block `198.51.100.77` while everyone else still reaches the site, use the **NACL**. An SG can only allow, so it would have to list every address on the internet except that one. (My first reason, "SG is two-way so it would also block my own requests", was wrong. The real reason is **allow-only**.)

> **SG = allow only. NACL = allow + deny.**

## Chapter 5 — Ephemeral ports

### What they are

When a client connects to a server on port 443, the client uses a random high-numbered source port. The server's reply goes **back to that port**, called an **ephemeral port**, in the range **1024–65535**. Port numbers stop at **65535** because they're 16-bit.

```
Request:  browser 203.0.113.5:51234 → server:443
Reply:    server:443                 → browser 203.0.113.5:51234
```

The reply **swaps source and destination**.

### Why it breaks NACLs

NACL rules match the **destination** port. Scenario:

- SG: inbound allow TCP 443 from anywhere, no outbound rules added.
- NACL: inbound allow TCP 443, outbound allow TCP 443, everything else denied.

Trace:

1. Request → NACL inbound: port 443 allowed ✓
2. Request → SG inbound: port 443 allowed ✓
3. Reply → SG outbound: allowed automatically (stateful) ✓
4. Reply → NACL outbound: destination port 51234, rule only allows 443 ✗ **dropped**

**The page never loads**, even though the request reached the server.

### The fix

```
Outbound · TCP · 1024–65535 · 0.0.0.0/0 · ALLOW
```

The SG needed no matching rule because it's stateful. The NACL does because it's stateless.

> **When something fails because of a NACL, check ephemeral ports first.**

## Chapter 6 — Rule order

| | How it picks a rule |
|---|---|
| Route table | **Most specific destination wins** (longest prefix match). Order and position don't matter. |
| NACL | **Lowest rule number** that matches wins. Later rules are skipped, even if more specific. |
| Security Group | **No order.** All rules are allow, so it only asks whether any rule allows it. |

### NACL example

```
Rule #   Type    Port   Source            Action
90       ALL     ALL    198.51.100.77/32  DENY    ← must be below 100
100      TCP     443    0.0.0.0/0         ALLOW
*        ALL     ALL    0.0.0.0/0         DENY    (built-in catch-all)
```

If the deny were numbered **200**, rule 100 would match the attacker first and allow it, and rule 200 would never run.

### Route table example

A route to `pl-xxxx` (S3's ranges) beats `0.0.0.0/0` for S3 traffic even if it's listed last, because it's more specific. (See Chapter 8.)

## Chapter 7 — Tracing traffic end to end

### Inbound: browser → web server in a public subnet

```
Browser → Internet → IGW → NACL (inbound) → SG (inbound) → web server
                     │      │                │
                     │      │                └ instance firewall (stateful, allow-only)
                     │      └ subnet firewall (stateless, numbered rules)
                     └ VPC's door; maps public IP → private IP
```

No NAT Gateway and no private subnet are on this path. Subnets are still AWS components: a subnet is the boundary where its NACL is enforced.

### Outbound: private instance downloads a patch

```
Instance
 → SG ................ outbound   (needs allow TCP 443 → 0.0.0.0/0)
 → Private NACL ...... outbound   (leaving the private subnet)
 → Private route:      0.0.0.0/0 → NAT Gateway
 → Public NACL ....... inbound    (entering the public subnet)
 → NAT Gateway         (private IP → its public IP)
 → Public NACL ....... outbound   (leaving the public subnet)
 → Public route:       0.0.0.0/0 → IGW
 → IGW → Internet → patch server
```

### Two rules for reading paths

- **NACL direction depends on which subnet you're looking from.** The same packet is outbound for the subnet it leaves and inbound for the subnet it enters.
- **Replies pass every NACL again in reverse**, to an ephemeral port, because NACLs are stateless. The SG lets replies through automatically.

## Chapter 8 — VPC endpoints

### The problem

Without an endpoint, a private instance reaches S3 through NAT → IGW → internet, even though S3 is an AWS service, and the NAT Gateway charges per GB. Copying 50 TB a month this way is expensive.

### Two kinds

| | Gateway endpoint | Interface endpoint (PrivateLink) |
|---|---|---|
| Services | **S3 and DynamoDB only** | Most other AWS services |
| How | A target in the route table | A network interface with a private IP in my subnet |
| Cost | **Free** | Hourly + per GB |

### Routing with a Gateway endpoint

```
Destination                Target
10.0.0.0/16                local
0.0.0.0/0                  nat-gateway
pl-xxxx (S3's IP ranges)   vpce-s3-endpoint
```

- S3 traffic matches both `0.0.0.0/0` and `pl-xxxx`. **Longest prefix match** sends it to the endpoint.
- Everything else still falls through to the NAT Gateway. **The NAT Gateway is still needed** for patches and other internet traffic.
- S3 is **not inside my subnet**. It's a regional service outside the VPC; the endpoint is a private path to it.

### Why it's free, and what still costs money

- EC2 ↔ S3 in the **same region** is free data transfer anyway.
- What I was paying was the **NAT Gateway's processing fee**. Remove the NAT from the path and that fee disappears.
- Still billed: S3 **storage and requests** (PUT/GET), and transfer to S3 in **another region**.

## Chapter 9 — Connecting VPCs

### VPC peering

- A private link between **exactly two** VPCs, using private IPs. Both sides add routes.
- CIDR ranges **must not overlap**. Non-overlapping ranges make a connection *possible* but don't connect anything on their own.
- **Not transitive:** with A–B and B–C peered, A can't reach C through B. A needs its own A–C peering.
- Full mesh of *n* VPCs needs **n × (n − 1) ÷ 2** peerings: 20 VPCs → **190**. Doesn't scale.
- VPCs can't be merged into one subnet. Each VPC is its own network.

### Transit Gateway (TGW)

- A **hub**, like an airline hub airport: each VPC connects **once** to the hub, and the hub forwards traffic. 20 VPCs → **20 attachments**, and adding a 21st adds one.
- TGW **route tables** decide which VPCs can reach which.
- Can also attach **on-premises** networks via VPN or Direct Connect.

> **Exam cue:** "many VPCs" or "transitive routing" → **Transit Gateway**. A handful of VPCs → **peering** (simpler, cheaper).

## Chapter 10 — Corrections from my diagnostic

Things I got wrong or half-right at the start, so I don't repeat them:

- **VPC ≠ connector.** It's the network everything lives in. The DMZ instinct maps to a **public subnet**.
- **IGW ≠ one-way.** Downloading through it doesn't protect me; NAT does. My home PC is safe because of the router's NAT.
- **Credentials in a config file are risky**, but moving them to a secrets store raises the next question (see open questions).
- **Large media files are not normally kept in RDS.** The catalog data is; images and videos live elsewhere (to be covered under storage and edge).
- **A stopped EC2 instance isn't completely free.** Its EBS volumes are still billed, and so is an Elastic IP that isn't attached to a running instance.
- **Good instincts to build on:** a *buffer* between tiers, spreading instances across *AZs*, and moving content *closer to users*. The AWS services for these come later.

### From my VPC review

- **Loading a public web page is inbound.** The browser's request starts on the internet and enters the VPC through the IGW. Detach the IGW and the page stops loading.
- **Detaching the IGW breaks patching too.** The request still reaches the NAT Gateway, but the public subnet's internet route now points at a gateway that's gone. The packet knows its destination IP; it has no way out.
- **NAT doesn't connect subnets.** Traffic between subnets in the same VPC uses the `local` route and goes directly. `10.0.1.5` matches both `10.0.0.0/16` and `0.0.0.0/0`, and the more specific route wins (longest prefix match).
- **NAT's real job is changing the source address.** Private IPs aren't routable on the internet, so without the swap a reply could never come back. The new source is the NAT Gateway's own address, not "the subnet's IP". Inside the VPC, private IPs work across all subnets, not just one.

## Chapter 11 — Full checklist

Tick only what I can explain without looking.

### Big picture

- [ ] A VPC is my private, isolated network, not a connector to the internet
- [ ] Each subnet lives in exactly one AZ and belongs to one VPC
- [ ] Each subnet has a route table; every route table has a `local` route
- [ ] Routing decides where traffic can go; firewalls decide whether it's allowed

### Internet Gateway and public subnets

- [ ] The IGW is the VPC's only door to the internet
- [ ] The IGW is two-way
- [ ] The IGW sits at the VPC edge, so every internet packet passes through it
- [ ] The IGW maps public IPs to private IPs
- [ ] A subnet is public because its route table has `0.0.0.0/0 → IGW`
- [ ] Routes point to traffic-carrying components, never to instances
- [ ] Routing a private subnet to the IGW exposes instances that have public IPs

### NAT Gateway

- [ ] NAT swaps private IP for public IP and remembers the conversation
- [ ] NAT Gateway is outbound-only: no new inbound connections
- [ ] NAT Gateway must sit in a public subnet, and I can explain why
- [ ] Private route table: `0.0.0.0/0 → NAT Gateway`
- [ ] Public route table: `0.0.0.0/0 → IGW`
- [ ] Many instances can share one NAT Gateway
- [ ] A NAT Gateway can't be moved; delete and recreate
- [ ] NAT Gateway charges per GB processed
- [ ] Traffic between subnets in one VPC uses the `local` route, not the NAT Gateway
- [ ] Without the IGW, both inbound web traffic and outbound NAT traffic fail
- [ ] I can fix "patches fail" (public subnet missing IGW route)
- [ ] I can fix "private subnet routed to IGW" (four steps)

### Security Groups and NACLs

- [ ] SG = instance level, NACL = subnet level
- [ ] SG = allow only, NACL = allow + deny
- [ ] SG is stateful, NACL is stateless
- [ ] Stateful only covers replies; initiated connections need an SG outbound rule
- [ ] With zero SG outbound rules, an initiated request does not get out
- [ ] A new SG allows all outbound and no inbound
- [ ] Default NACL allows all; a custom NACL denies all until rules are added
- [ ] The SG is always on the path, public or private subnet
- [ ] To block one IP, use a NACL, because an SG can't deny

### Ephemeral ports

- [ ] Ephemeral ports are 1024–65535; ports stop at 65535
- [ ] A reply swaps source and destination ports
- [ ] NACL rules match the destination port
- [ ] NACL outbound "allow 443" only → replies dropped, page doesn't load
- [ ] Fix: outbound TCP 1024–65535 to 0.0.0.0/0
- [ ] NACL failures: check ephemeral ports first

### Rule order

- [ ] Route tables: most specific route wins (longest prefix match); order doesn't matter
- [ ] NACLs: lowest rule number first, first match wins
- [ ] SGs: no order
- [ ] A NACL deny must be numbered below the allow it overrides
- [ ] Every NACL ends with a `*` catch-all deny

### Traffic paths

- [ ] Inbound to public web server: IGW → NACL → SG → instance
- [ ] No NAT and no private subnet on that inbound path
- [ ] Full outbound path from a private instance through the NAT Gateway
- [ ] NACL direction depends on which subnet I'm looking from
- [ ] Replies pass every NACL again in reverse

### VPC endpoints

- [ ] Without an endpoint, S3 traffic from private instances goes through NAT and pays NAT fees
- [ ] Gateway endpoint: S3 and DynamoDB only, free, route table target
- [ ] Interface endpoint: most other services, private-IP interface, paid
- [ ] S3 traffic chooses the endpoint by longest prefix match
- [ ] NAT Gateway is still needed for internet traffic
- [ ] S3 is a regional service, not inside my subnet
- [ ] Same-region EC2 ↔ S3 transfer is free; the saving is the NAT fee
- [ ] S3 storage, requests and cross-region transfer still cost money

### Connecting VPCs

- [ ] Peering connects exactly two VPCs
- [ ] Peered CIDRs must not overlap
- [ ] Peering is not transitive
- [ ] Full mesh needs n × (n − 1) ÷ 2 peerings (20 → 190)
- [ ] Transit Gateway is a hub: one attachment per VPC
- [ ] TGW route tables control who can reach whom; TGW can attach on-prem
- [ ] "Many VPCs / transitive" → TGW; "a few VPCs" → peering

### Exam traps at a glance

- [ ] "Add an IGW route to the private subnet" breaks the no-inbound requirement
- [ ] NAT Gateway in the private subnet doesn't work
- [ ] NACL without ephemeral ports drops replies
- [ ] SG can't block a specific IP
- [ ] NACL deny numbered after the allow never runs
- [ ] Stateful doesn't mean "no outbound rules needed" for initiated traffic
- [ ] Peering A–B and B–C doesn't connect A–C

## Chapter 12 — Practice scenarios with answers

Try each one before reading the answer.

**1. Private instances need patches, but nothing on the internet may connect to them.**
NAT Gateway in a public subnet (`0.0.0.0/0 → IGW`); private route `0.0.0.0/0 → NAT Gateway`; no public IPs on the instances.

**2. Just add `0.0.0.0/0 → IGW` to the private subnet?**
Patches work, but the subnet becomes public and instances with public IPs are reachable. Breaks the second requirement.

**3. Private or public subnet for the NAT Gateway?**
Public. It needs its own route to the IGW; in the private subnet, its route would point back at itself.

**4. NAT in subnet A, private route → NAT, subnet A has only the local route. Patches fail. Why?**
Subnet A has no route to the IGW. Add `0.0.0.0/0 → IGW` to subnet A.

**5. SG allows inbound 443; NACL allows inbound 443 and outbound 443 only. Does the page load?**
No. The reply goes to an ephemeral port and the NACL drops it. Add outbound TCP 1024–65535 to 0.0.0.0/0.

**6. Block 198.51.100.77: SG or NACL?**
NACL. An SG is allow-only and can't deny one address.

**7. NACL rule 100 allows 443 from everywhere. What number for the deny?**
Below 100, e.g. 90. At 200 it never runs.

**8. 50 TB/month to S3 through NAT, huge bill. Fix?**
S3 Gateway endpoint: free, added as a route (`pl-xxxx → vpce`). S3 traffic skips the NAT; keep the NAT for internet traffic.

**9. A–B and B–C peered. Can A reach C?**
No. Peering isn't transitive. Add A–C peering, or use a Transit Gateway.

**10. 20 VPCs must all talk to each other.**
Peering would need 190 connections. Use a Transit Gateway: 20 attachments.

**11. Private subnet routes to IGW, instances have public IPs, NAT unused in the private subnet. What's wrong?**
The instances are exposed through the IGW. Public subnet with IGW route → new NAT there → private route to NAT → remove public IPs.

**12. Every component a browser's request passes to reach a public web server?**
Internet → IGW → NACL (inbound) → SG (inbound) → instance.

**13. Every component a private instance's patch request passes?**
SG (out) → private NACL (out) → private route → public NACL (in) → NAT → public NACL (out) → public route → IGW → internet.

**14. Zero SG outbound rules: does the patch request get out? What rule is needed?**
No. `TCP · 443 · 0.0.0.0/0 · ALLOW` outbound.

## Chapter 13 — Open questions (not covered yet)

Next up:

1. The Secrets Manager credentials question is answered in the IAM post.
2. The Auto Scaling health check question is answered in the compute post.

From my diagnostic, to answer properly once I've covered the topic:

3. **Storage & cost:** logs are read often for 30 days, then rarely, but must be kept 7 years. Where do they go, and how do I keep the cost down?
4. **Compute & resilience:** the slow, crashing single instance is answered in the compute post.
5. **Decoupling:** during a flash sale the order-processing tier is overwhelmed and orders are lost. What goes between the tiers?
6. **Edge & databases:** overseas users wait on images and videos, and the single RDS catalog database is at 90% CPU from reads. What changes?

---LANG:ZH---

我正在备考 **AWS Solutions Architect Associate（SAA-C03）**。这篇笔记从第一道题开始，收录了我到目前为止学到的每一个知识点。内容按章节组织，最后附有完整的自查清单、带答案的练习场景，以及还没学到的问题。

**使用方法：** 先把各章通读一遍，再回到第 11 章的清单，只勾选那些不看笔记也能讲清楚的条目。

## 第 0 章 — 学习进度

目标：每个领域都达到 **4/5**（“能独立完成”）。

| 领域 | 等级 |
|------|-------|
| IAM 与访问控制 | 3/5 |
| VPC 网络 | 2/5 |
| 计算与伸缩 | 3/5 ← 当前重点 |
| 存储 | 1/5 |
| 数据库 | 1/5 |
| 韧性与灾难恢复 | 1/5 |
| 解耦与集成 | 1/5 |
| 数据保护与安全 | 1/5 |
| 成本优化 | 1/5 |
| 边缘与混合云 | 0/5 |

总体进度：约 **35%**。

*等级说明：0 没听说过 · 1 听说过 · 2 能跟上讲解 · 3 在帮助下能完成 · 4 能独立完成 · 5 能教别人、能处理边界情况。*

考试的四大领域：安全的架构、有韧性的架构、高性能的架构、成本优化的架构。VPC 网络在这四个领域里都会出现。

### 更新记录

每到一个里程碑（等级变化或学完一个主题）就在这里记一笔，最新的在最上面。

| 日期 | 里程碑 | 总体 |
|------|-----------|---------|
| 2026-12-24 | **计算 2 → 3/5。** 学习了负载均衡、Auto Scaling、健康检查类型、伸缩策略和 EC2 付费方式。在没有提示的情况下，找出了一个售票网站设计中的全部五个问题。计算现在有了本系列中单独的一篇笔记。 | 33% → 35% |
| 2026-12-24 | 学完了 **IAM** 的内容：SCP、存储桶策略、用户组、根用户与 MFA，以及限时访问。等级仍为 3/5：在综合测试中，合作方角色的信任策略经提示才补上。接下来：计算与伸缩。 | 33% |
| 2026-12-23 | **IAM 2 → 3/5。** 学习了跨账户访问：信任策略与权限策略、AssumeRole，以及如何立即切断访问。 | 30% → 33% |
| 2026-12-23 | **IAM 1 → 2/5。** 学习了角色与临时凭证、默认拒绝、显式拒绝和最小权限。IAM 现在有了本系列中单独的一篇笔记。 | 28% → 30% |
| 2026-12-22 | **VPC 网络 3 → 2/5。** 突击复习没通过：我以为卸载互联网网关后，公有 Web 服务器仍然能访问。随后理清了入站方向、同一 VPC 内的路由，以及 NAT 到底改了什么。 | 30% → 28% |
| 2026-12-22 | 开始学习 **IAM**。第一个问题：如果把应用的密钥移到 Secrets Manager，那么应用用什么凭证去调用 Secrets Manager？新增了这份更新记录和中文版。 | 30% |
| 2026-12-21 | 把笔记重写为第 0–13 章，附 68 条自查清单和 14 个练习场景。 | 30% |
| 2026-12-18 → 21 | **VPC 网络 2 → 3/5。** 学习了 NAT 网关的位置、规则顺序、端到端流量路径、VPC 终端节点，以及对等连接与 Transit Gateway 的对比。中途因为没答对互联网网关的作用，复习时退回 2/5，之后重新拿到 3/5。 | 28% → 30% |
| 2026-12-18 | 开始学习。通过一次诊断测试给全部 10 个领域定了级。**VPC 网络达到 2/5**（公有子网、安全组与网络 ACL、临时端口）。发布了这篇笔记的第一版。 | 28% |

## 第 1 章 — 整体认识

### VPC 是什么

- **VPC（Virtual Private Cloud，虚拟私有云）** 是我在 AWS 里专属的、隔离的私有网络。
- 它**就是网络本身**，而不是通往互联网的连接器。（我最初猜错了，以为 VPC 是“把互联网连接到私有子网”的东西。并不是。）
- 我在 VPC 里创建**子网**。每个子网**只位于一个可用区（AZ）**，并且只属于一个 VPC。
- 每个子网都关联一张**路由表**，由它决定流量可以去哪里。

### 用一栋楼来类比

| AWS | 楼里的东西 | 作用 |
|---|---|---|
| VPC | 整栋楼 | 我的隔离私有网络 |
| 子网 | 一条有许多房间的走廊 | VPC 在某个可用区里的一段 |
| 路由表 | 走廊里的指示牌 | 流量可以往哪里走 |
| 互联网网关（IGW） | 大门 | 进出互联网的唯一通道，双向 |
| NAT 网关 | 只出不进的闸机 | 私有实例可以出去，外面的人不能主动连进来 |
| 网络 ACL（NACL） | 走廊的保安 | 检查进出子网的流量 |
| 安全组（SG） | 每个房间的门锁 | 检查进出实例的流量 |

> 路由决定流量**能去哪里**，防火墙决定流量**是否被允许**。

## 第 2 章 — 互联网网关与公有子网

### 互联网网关

- IGW 是 VPC **通往互联网的唯一一扇门**。
- 它是**双向**的：流量可以从这里出去，互联网的流量也可以从这里进来。
- 它位于 **VPC 的边缘、子网之外**。但这不代表它无关紧要。正因为在边缘，互联网与 VPC 之间的**每一个数据包**都要经过它。
- 它负责把实例的**公有 IP** 映射到实例的**私有 IP**。

### 什么让子网成为公有子网

- 每张路由表都有一条 **`local` 路由**，只覆盖 VPC 内部的流量。如果只有这一条，什么都到不了互联网。
- 路由表里有 `0.0.0.0/0 → 互联网网关`，这个子网就是**公有**子网。
- 没有这条路由，就是**私有**子网。
- 路由总是从一个目的地指向一个**承载流量的组件**（IGW、NAT 网关、终端节点……），绝不会指向实例本身。

### 暴露陷阱

把“私有”子网直接路由到 IGW，它就变成了**公有**子网。里面任何带公有 IP 的实例都能从互联网访问到，只剩防火墙挡在前面。这样做满足了“能下载补丁”，却违反了“互联网上的任何东西都不能主动连进来”。

## 第 3 章 — NAT 网关

### 它解决什么问题

私有实例经常需要访问外部（系统补丁、外部 API），同时又不能被互联网访问到。

### 工作原理：就像家用路由器

我家里的电脑之所以安全，靠的是**家用路由器**，而不是互联网连接本身。路由器做的就是 **NAT（网络地址转换）**：

1. 电脑从自己的私有地址发出请求。
2. 路由器把它换成自己的公有地址，并且**记住这次会话**。
3. 回复回到路由器，路由器知道当初是哪台电脑发起的。
4. 任何想从外部发起的新连接都会被丢弃，因为路由器不知道该交给哪台电脑。

**NAT 网关**就是 AWS 版的这台路由器。它**只负责出站**：从不接受由互联网发起的新连接。而自带公有 IP 的 Web 服务器根本不会用到 NAT。

### 它放在哪里，为什么

| 子网 | 路由表 | 包含 |
|---|---|---|
| 公有 | `0.0.0.0/0 → IGW` | NAT 网关 |
| 私有 | `0.0.0.0/0 → NAT 网关` | 应用实例，没有公有 IP |

NAT 网关必须放在**公有**子网里：

- 它不能取代 IGW。它只做地址转换，之后仍然需要通过 IGW 才能到达互联网。
- 如果放在私有子网，它唯一的互联网路由（`0.0.0.0/0 → NAT 网关`）就会指回自己。
- 需要一条通往 IGW 的路由，按定义，这正是公有子网的条件。

> **IGW 是大门，NAT 网关是站在门内侧、只许出不许进的守卫。**

### 其他要点

- **多个实例可以共用一个 NAT 网关。**
- NAT 网关不能在子网之间移动。想“移动”它，只能删掉再新建一个。
- 它**按处理的数据量（每 GB）收费**，另外还有按小时的费用。大量数据经过它会很贵（见第 8 章）。

### 两种要能识别的错误配置

**“补丁还是下载失败”：** NAT 网关在子网 A，私有路由是 `0.0.0.0/0 → NAT`，但子网 A 的路由表里只有 `local`。NAT 网关自己出不去。**解决：** 给子网 A 加上 `0.0.0.0/0 → IGW`。

**“补丁能下载，但安全团队提出警告”：** 私有子网路由是 `0.0.0.0/0 → IGW`，实例带有公有 IP，NAT 网关闲置在私有子网里。实例已经暴露。**解决：**

1. 创建一个公有子网，路由为 `0.0.0.0/0 → IGW`。
2. 在那里新建 NAT 网关（删除旧的）。
3. 把私有路由改成 `0.0.0.0/0 → NAT 网关`。
4. 移除实例的公有 IP。

## 第 4 章 — 安全组与网络 ACL

### 对比

| | 安全组 | 网络 ACL |
|---|---|---|
| 作用对象 | 一个实例（它的网络接口） | 整个子网 |
| 规则 | **只能允许** | **可以允许，也可以拒绝** |
| 顺序 | 没有顺序：任何一条规则允许就放行 | 规则编号从小到大，第一条匹配的生效 |
| 状态 | **有状态**：已允许流量的回复会自动放行 | **无状态**：每个方向单独检查，没有记忆 |
| 默认 | 新建安全组：**出站全部允许，入站全部不允许** | 默认 NACL：全部允许。自定义 NACL：添加规则之前全部拒绝 |

### “有状态”只管回复

- 如果请求被允许**进入**，安全组会放行它的**回复**，不需要出站规则。
- 如果是实例**主动发起**连接（比如下载补丁），之前并没有任何东西进来，所以安全组需要一条**出站**规则，例如 `TCP · 443 · 0.0.0.0/0 · ALLOW`。
- 如果**一条出站规则都没有**，补丁请求就出不去。
- 新建的安全组自带一条全部允许的出站规则，所以出站通常“直接就能用”。删掉它，所有新的出站连接都会失败。

### 安全组始终在路径上

安全组附着在实例上，所以无论子网是公有还是私有，进出实例的每个数据包都要经过它检查。公有还是私有改变的是**路由**，绝不会去掉**防火墙**。

### 屏蔽某个特定 IP

要屏蔽 `198.51.100.77`，同时让其他人照常访问网站，用 **NACL**。安全组只能允许，要做到同样的效果，就得列出互联网上除它以外的所有地址。（我最初的理由是“安全组是双向的，所以也会挡住我自己的请求”，这是错的。真正的原因是**只能允许**。）

> **安全组 = 只能允许。NACL = 允许 + 拒绝。**

## 第 5 章 — 临时端口

### 什么是临时端口

客户端连接服务器的 443 端口时，自己会使用一个随机的高位端口作为源端口。服务器的回复会**发回这个端口**，它叫做**临时端口（ephemeral port）**，范围是 **1024–65535**。端口号最大到 **65535**，因为它是 16 位的。

```
请求：  浏览器 203.0.113.5:51234 → 服务器:443
回复：  服务器:443               → 浏览器 203.0.113.5:51234
```

回复会**把源和目的对调**。

### 为什么它会让 NACL 出问题

NACL 规则匹配的是**目的**端口。场景：

- 安全组：入站允许来自任何地方的 TCP 443，没有添加出站规则。
- NACL：入站允许 TCP 443，出站允许 TCP 443，其余全部拒绝。

逐步追踪：

1. 请求 → NACL 入站：443 端口允许 ✓
2. 请求 → 安全组入站：443 端口允许 ✓
3. 回复 → 安全组出站：自动放行（有状态）✓
4. 回复 → NACL 出站：目的端口是 51234，规则只允许 443 ✗ **被丢弃**

**页面永远打不开**，尽管请求已经到达了服务器。

### 解决办法

```
出站 · TCP · 1024–65535 · 0.0.0.0/0 · ALLOW
```

安全组不需要对应的规则，因为它有状态。NACL 需要，因为它无状态。

> **凡是 NACL 引起的故障，先检查临时端口。**

## 第 6 章 — 规则顺序

| | 如何选中规则 |
|---|---|
| 路由表 | **目的地最具体的胜出**（最长前缀匹配）。顺序和位置都不重要。 |
| NACL | 匹配的规则里**编号最小的胜出**。后面的规则会被跳过，哪怕更具体。 |
| 安全组 | **没有顺序。** 所有规则都是允许，所以只看有没有任何一条允许。 |

### NACL 示例

```
规则编号  类型    端口   来源              动作
90        ALL     ALL    198.51.100.77/32  DENY    ← 必须小于 100
100       TCP     443    0.0.0.0/0         ALLOW
*         ALL     ALL    0.0.0.0/0         DENY    （内置的兜底规则）
```

如果把拒绝规则编号为 **200**，规则 100 会先匹配到攻击者并放行，规则 200 永远不会执行。

### 路由表示例

对于 S3 流量，指向 `pl-xxxx`（S3 的地址范围）的路由会胜过 `0.0.0.0/0`，哪怕它排在最后，因为它更具体。（见第 8 章。）

## 第 7 章 — 端到端追踪流量

### 入站：浏览器 → 公有子网里的 Web 服务器

```
浏览器 → 互联网 → IGW → NACL（入站） → 安全组（入站） → Web 服务器

IGW     VPC 的大门；把公有 IP 映射到私有 IP
NACL    子网防火墙（无状态，规则带编号）
安全组  实例防火墙（有状态，只能允许）
```

这条路径上没有 NAT 网关，也没有私有子网。子网仍然是 AWS 的组件：它是 NACL 生效的边界。

### 出站：私有实例下载补丁

```
实例
 → 安全组 ........ 出站（需要允许 TCP 443 → 0.0.0.0/0）
 → 私有 NACL ..... 出站（离开私有子网）
 → 私有路由：      0.0.0.0/0 → NAT 网关
 → 公有 NACL ..... 入站（进入公有子网）
 → NAT 网关        （私有 IP → NAT 网关的公有 IP）
 → 公有 NACL ..... 出站（离开公有子网）
 → 公有路由：      0.0.0.0/0 → IGW
 → IGW → 互联网 → 补丁服务器
```

### 看懂路径的两条规则

- **NACL 的方向取决于站在哪个子网看。** 同一个数据包，对它离开的子网是出站，对它进入的子网是入站。
- **回复会反向再次经过每一个 NACL**，目的端口是临时端口，因为 NACL 无状态。安全组会自动放行回复。

## 第 8 章 — VPC 终端节点

### 问题

没有终端节点时，私有实例访问 S3 要经过 NAT → IGW → 互联网，尽管 S3 本身就是 AWS 的服务，而且 NAT 网关按 GB 收费。每月这样复制 50 TB 会很贵。

### 两种类型

| | 网关终端节点（Gateway endpoint） | 接口终端节点（Interface endpoint，PrivateLink） |
|---|---|---|
| 支持的服务 | **只有 S3 和 DynamoDB** | 大多数其他 AWS 服务 |
| 实现方式 | 路由表里的一个目标 | 我子网里一个带私有 IP 的网络接口 |
| 费用 | **免费** | 按小时 + 按 GB |

### 使用网关终端节点时的路由

```
目的地                       目标
10.0.0.0/16                  local
0.0.0.0/0                    nat-gateway
pl-xxxx（S3 的 IP 范围）     vpce-s3-endpoint
```

- S3 流量同时匹配 `0.0.0.0/0` 和 `pl-xxxx`。**最长前缀匹配**会把它送到终端节点。
- 其他流量仍然走 NAT 网关。补丁和其他互联网流量**仍然需要 NAT 网关**。
- S3 **不在我的子网里**。它是 VPC 之外的区域级服务，终端节点是通往它的一条私有路径。

### 为什么免费，哪些仍然收费

- **同一区域**内 EC2 ↔ S3 的数据传输本来就是免费的。
- 我之前付的其实是 **NAT 网关的处理费**。把 NAT 从路径上拿掉，这笔费用就消失了。
- 仍然收费的：S3 的**存储和请求**（PUT/GET），以及传输到**其他区域**的 S3。

## 第 9 章 — 连接多个 VPC

### VPC 对等连接

- **恰好两个** VPC 之间的私有链路，使用私有 IP。双方都要添加路由。
- CIDR 范围**不能重叠**。不重叠只是让连接成为可能，本身并不会连通任何东西。
- **不可传递：** A–B、B–C 建立了对等连接，A 也不能经过 B 到达 C。A 需要自己的 A–C 对等连接。
- *n* 个 VPC 全互联需要 **n × (n − 1) ÷ 2** 条对等连接：20 个 VPC → **190** 条。无法扩展。
- 多个 VPC 不能合并成一个子网。每个 VPC 都是独立的网络。

### Transit Gateway（TGW）

- 一个**枢纽**，就像航空公司的枢纽机场：每个 VPC 只需连接枢纽**一次**，由枢纽转发流量。20 个 VPC → **20 个挂载**，加第 21 个也只多一个。
- TGW 的**路由表**决定哪些 VPC 可以访问哪些 VPC。
- 还可以通过 VPN 或 Direct Connect 接入**本地数据中心**网络。

> **考试提示：** 看到“大量 VPC”或“可传递路由” → **Transit Gateway**。只有几个 VPC → **对等连接**（更简单、更便宜）。

## 第 10 章 — 诊断测试中的纠正

刚开始时答错或只答对一半的地方，记下来避免再犯：

- **VPC ≠ 连接器。** 它是承载一切的网络。我直觉里的 DMZ 对应的是**公有子网**。
- **IGW ≠ 单向。** 通过它下载并不能保护我，NAT 才能。我家的电脑安全，是因为路由器的 NAT。
- **把凭证写在配置文件里有风险**，但移到密钥存储里又会引出下一个问题（见待解决的问题）。
- **大型媒体文件通常不放在 RDS 里。** 商品目录数据放在那里，图片和视频放在别处（之后在存储和边缘部分学习）。
- **停止的 EC2 实例并不是完全免费。** 它的 EBS 卷仍然计费，没有关联到运行中实例的弹性 IP 也一样。
- **值得继续发展的好直觉：** 层与层之间加缓冲、把实例分散到多个可用区、把内容放到离用户更近的地方。对应的 AWS 服务之后会学到。

### 来自 VPC 复习的纠正

- **打开公有网页是入站流量。** 浏览器的请求从互联网出发，经过 IGW 进入 VPC。卸载 IGW 后，网页就打不开了。
- **卸载 IGW 也会让补丁下载失败。** 请求仍能到达 NAT 网关，但公有子网的互联网路由指向了一个已经不存在的网关。数据包知道目标 IP，只是没有出口。
- **NAT 不负责连接子网。** 同一 VPC 内子网之间的流量走 `local` 路由，直接到达。`10.0.1.5` 同时匹配 `10.0.0.0/16` 和 `0.0.0.0/0`，更具体的路由胜出（最长前缀匹配）。
- **NAT 真正的工作是改写源地址。** 私有 IP 在互联网上不可路由，不改写的话，回复永远回不来。新的源地址是 NAT 网关自己的地址，不是“子网的 IP”。在 VPC 内部，私有 IP 在所有子网之间都通用，不只限于一个子网。

## 第 11 章 — 完整自查清单

只勾选不看笔记也能讲清楚的条目。

### 整体认识

- [ ] VPC 是我的隔离私有网络，不是通往互联网的连接器
- [ ] 每个子网只位于一个可用区，只属于一个 VPC
- [ ] 每个子网都有路由表，每张路由表都有 `local` 路由
- [ ] 路由决定流量能去哪里，防火墙决定是否允许

### 互联网网关与公有子网

- [ ] IGW 是 VPC 通往互联网的唯一一扇门
- [ ] IGW 是双向的
- [ ] IGW 位于 VPC 边缘，所以每个互联网数据包都经过它
- [ ] IGW 把公有 IP 映射到私有 IP
- [ ] 子网是公有的，因为它的路由表有 `0.0.0.0/0 → IGW`
- [ ] 路由指向承载流量的组件，绝不指向实例
- [ ] 把私有子网路由到 IGW，会暴露带公有 IP 的实例

### NAT 网关

- [ ] NAT 把私有 IP 换成公有 IP，并记住会话
- [ ] NAT 网关只负责出站：不接受新的入站连接
- [ ] NAT 网关必须在公有子网，并且我能解释原因
- [ ] 私有路由表：`0.0.0.0/0 → NAT 网关`
- [ ] 公有路由表：`0.0.0.0/0 → IGW`
- [ ] 多个实例可以共用一个 NAT 网关
- [ ] NAT 网关不能移动，只能删除重建
- [ ] NAT 网关按处理的 GB 数收费
- [ ] 同一 VPC 内子网之间的流量走 `local` 路由，不经过 NAT 网关
- [ ] 没有 IGW，入站网页流量和经 NAT 的出站流量都会失败
- [ ] 我能修好“补丁下载失败”（公有子网缺少 IGW 路由）
- [ ] 我能修好“私有子网路由到了 IGW”（四个步骤）

### 安全组与 NACL

- [ ] 安全组 = 实例级别，NACL = 子网级别
- [ ] 安全组 = 只能允许，NACL = 允许 + 拒绝
- [ ] 安全组有状态，NACL 无状态
- [ ] 有状态只管回复；主动发起的连接需要安全组出站规则
- [ ] 安全组没有任何出站规则时，主动发起的请求出不去
- [ ] 新建安全组允许全部出站、不允许任何入站
- [ ] 默认 NACL 全部允许；自定义 NACL 在添加规则之前全部拒绝
- [ ] 无论公有还是私有子网，安全组始终在路径上
- [ ] 屏蔽单个 IP 用 NACL，因为安全组不能拒绝

### 临时端口

- [ ] 临时端口是 1024–65535；端口号最大 65535
- [ ] 回复会对调源端口和目的端口
- [ ] NACL 规则匹配目的端口
- [ ] NACL 出站只“允许 443” → 回复被丢弃，页面打不开
- [ ] 解决：出站允许 TCP 1024–65535 到 0.0.0.0/0
- [ ] NACL 故障：先检查临时端口

### 规则顺序

- [ ] 路由表：最具体的路由胜出（最长前缀匹配），顺序不重要
- [ ] NACL：编号从小到大，第一条匹配的生效
- [ ] 安全组：没有顺序
- [ ] NACL 的拒绝规则，编号必须小于它要覆盖的允许规则
- [ ] 每个 NACL 末尾都有一条 `*` 兜底拒绝规则

### 流量路径

- [ ] 入站到公有 Web 服务器：IGW → NACL → 安全组 → 实例
- [ ] 这条入站路径上没有 NAT，也没有私有子网
- [ ] 私有实例经过 NAT 网关的完整出站路径
- [ ] NACL 的方向取决于我站在哪个子网看
- [ ] 回复会反向再次经过每个 NACL

### VPC 终端节点

- [ ] 没有终端节点时，私有实例的 S3 流量经过 NAT，要付 NAT 费用
- [ ] 网关终端节点：只支持 S3 和 DynamoDB，免费，是路由表的目标
- [ ] 接口终端节点：大多数其他服务，带私有 IP 的接口，收费
- [ ] S3 流量通过最长前缀匹配选中终端节点
- [ ] 互联网流量仍然需要 NAT 网关
- [ ] S3 是区域级服务，不在我的子网里
- [ ] 同区域 EC2 ↔ S3 传输免费，省下的是 NAT 费用
- [ ] S3 的存储、请求和跨区域传输仍然收费

### 连接多个 VPC

- [ ] 对等连接恰好连接两个 VPC
- [ ] 对等连接双方的 CIDR 不能重叠
- [ ] 对等连接不可传递
- [ ] 全互联需要 n × (n − 1) ÷ 2 条对等连接（20 → 190）
- [ ] Transit Gateway 是枢纽：每个 VPC 一个挂载
- [ ] TGW 路由表控制谁能访问谁；TGW 可以接入本地数据中心
- [ ] “大量 VPC / 可传递” → TGW；“几个 VPC” → 对等连接

### 考试陷阱一览

- [ ] “给私有子网加一条 IGW 路由”违反不允许入站的要求
- [ ] NAT 网关放在私有子网里不起作用
- [ ] NACL 没放行临时端口会丢弃回复
- [ ] 安全组不能屏蔽特定 IP
- [ ] NACL 拒绝规则的编号排在允许之后，永远不会执行
- [ ] 有状态不代表主动发起的流量“不需要出站规则”
- [ ] A–B 和 B–C 的对等连接不会让 A–C 连通

## 第 12 章 — 练习场景与答案

先自己想一遍，再看答案。

**1. 私有实例需要下载补丁，但互联网上的任何东西都不能连到它们。**
NAT 网关放在公有子网（`0.0.0.0/0 → IGW`）；私有路由 `0.0.0.0/0 → NAT 网关`；实例没有公有 IP。

**2. 直接给私有子网加上 `0.0.0.0/0 → IGW` 行不行？**
补丁能下载，但子网变成了公有子网，带公有 IP 的实例可以被访问到。违反了第二个要求。

**3. NAT 网关放私有子网还是公有子网？**
公有。它自己需要一条通往 IGW 的路由；在私有子网里，它的路由会指回自己。

**4. NAT 在子网 A，私有路由 → NAT，子网 A 只有 local 路由。补丁下载失败，为什么？**
子网 A 没有通往 IGW 的路由。给子网 A 加上 `0.0.0.0/0 → IGW`。

**5. 安全组允许入站 443；NACL 只允许入站 443 和出站 443。页面能打开吗？**
不能。回复发往临时端口，被 NACL 丢弃。添加出站 TCP 1024–65535 到 0.0.0.0/0。

**6. 屏蔽 198.51.100.77：用安全组还是 NACL？**
NACL。安全组只能允许，无法拒绝某一个地址。

**7. NACL 规则 100 允许来自任何地方的 443。拒绝规则该用什么编号？**
小于 100，比如 90。编号 200 的话永远不会执行。

**8. 每月 50 TB 经 NAT 传到 S3，账单很高。怎么解决？**
S3 网关终端节点：免费，以路由的形式添加（`pl-xxxx → vpce`）。S3 流量绕过 NAT；NAT 留给互联网流量。

**9. A–B 和 B–C 建立了对等连接。A 能到达 C 吗？**
不能。对等连接不可传递。添加 A–C 对等连接，或者使用 Transit Gateway。

**10. 20 个 VPC 需要全部互通。**
对等连接需要 190 条。使用 Transit Gateway：20 个挂载。

**11. 私有子网路由到 IGW，实例带公有 IP，NAT 闲置在私有子网里。哪里有问题？**
实例通过 IGW 暴露了。带 IGW 路由的公有子网 → 在那里新建 NAT → 私有路由指向 NAT → 移除公有 IP。

**12. 浏览器的请求到达公有 Web 服务器，依次经过哪些组件？**
互联网 → IGW → NACL（入站）→ 安全组（入站）→ 实例。

**13. 私有实例的补丁请求依次经过哪些组件？**
安全组（出）→ 私有 NACL（出）→ 私有路由 → 公有 NACL（入）→ NAT → 公有 NACL（出）→ 公有路由 → IGW → 互联网。

**14. 安全组没有任何出站规则：补丁请求出得去吗？需要什么规则？**
出不去。需要出站规则 `TCP · 443 · 0.0.0.0/0 · ALLOW`。

## 第 13 章 — 待解决的问题（还没学到）

接下来：

1. Secrets Manager 的凭证问题已经在 IAM 笔记里回答。
2. Auto Scaling 健康检查的问题已经在计算笔记里回答。

来自诊断测试，等学到相应主题后再好好回答：

3. **存储与成本：** 日志在前 30 天经常读取，之后很少读取，但必须保留 7 年。该放在哪里，怎样控制成本？
4. **计算与韧性：** 单台实例变慢和崩溃的问题已经在计算笔记里回答。
5. **解耦：** 限时抢购期间，订单处理层不堪重负，订单丢失。层与层之间该放什么？
6. **边缘与数据库：** 海外用户加载图片和视频要等很久，唯一的 RDS 商品目录数据库因为读取，CPU 达到 90%。该怎么改？
