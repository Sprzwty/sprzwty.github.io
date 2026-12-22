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

I'm studying for the **AWS Solutions Architect Associate (SAA-C03)** exam. This post collects every point I've learned so far, from the very first question onward. It's organized as chapters, and ends with a full checklist, worked practice scenarios, and the questions I haven't covered yet.

**How to use it:** read the chapters once, then come back to the checklist in Chapter 11 and tick only what I can explain *without looking*.

## Chapter 0 — Progress

Target: **4/5** in every area ("can do it on my own").

| Area | Level |
|------|-------|
| IAM & access control | 1/5 ← next |
| VPC networking | 3/5 |
| Compute & scaling | 2/5 |
| Storage | 1/5 |
| Databases | 1/5 |
| Resilience & DR | 1/5 |
| Decoupling & integration | 1/5 |
| Data protection & security | 1/5 |
| Cost optimization | 1/5 |
| Edge & hybrid | 0/5 |

Overall: about **30%**.

*Levels: 0 unaware · 1 heard of it · 2 can follow along · 3 can do with help · 4 can do on my own · 5 can teach it / handle edge cases.*

The exam's four domains: secure architectures, resilient architectures, high-performing architectures, cost-optimized architectures. VPC networking shows up in all four.

### Changelog

Each milestone (a level change or a finished topic) is logged here, newest first.

| Date | Milestone | Overall |
|------|-----------|---------|
| 2026-12-22 | Started **IAM**. First question: if the app's keys move to Secrets Manager, what credentials does it use to call Secrets Manager? Added this changelog. | 30% |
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

**4. NAT in subnet A, private route → NAT, subnet A has only `local`. Patches fail. Why?**
Subnet A has no route to the IGW. Add `0.0.0.0/0 → IGW` to subnet A.

**5. SG allows inbound 443; NACL allows inbound 443 and outbound 443 only. Does the page load?**
No. The reply goes to an ephemeral port and the NACL drops it. Add outbound TCP 1024–65535 to 0.0.0.0/0.

**6. Block `198.51.100.77`: SG or NACL?**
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

1. An app on EC2 keeps its AWS access keys in Secrets Manager instead of a config file. What credentials does the app use to call Secrets Manager in the first place, and what's wrong with that chain?
2. An Auto Scaling group sits behind an ALB, with the health check type left at the default **EC2**. The web server process crashes but the instance keeps running. What happens, and what would I change so the group replaces it?

From my diagnostic, to answer properly once I've covered the topic:

3. **Storage & cost:** logs are read often for 30 days, then rarely, but must be kept 7 years. Where do they go, and how do I keep the cost down?
4. **Compute & resilience:** one EC2 instance slows down every evening and once crashed for two hours. How do I make it handle spikes and survive an instance failure on its own?
5. **Decoupling:** during a flash sale the order-processing tier is overwhelmed and orders are lost. What goes between the tiers?
6. **Edge & databases:** overseas users wait on images and videos, and the single RDS catalog database is at 90% CPU from reads. What changes?
