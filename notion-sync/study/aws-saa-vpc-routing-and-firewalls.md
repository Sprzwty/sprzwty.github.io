---
title: "AWS SAA Notes — VPC Routing and Firewalls"
title_zh: "AWS SAA 学习笔记 — VPC 路由与防火墙"
date: 2026-12-18
category: Study
tags: [AWS, SAA, VPC, networking, notes]
subtitle: "Public subnets, NAT Gateways, Security Groups vs NACLs, ephemeral ports, VPC endpoints, peering and Transit Gateway."
subtitle_zh: "公有子网、NAT 网关、安全组与网络 ACL、临时端口、VPC 终端节点、对等连接与 Transit Gateway。"
publish: true
pin: false
---

## Where I am

Studying for the AWS Solutions Architect Associate exam. Target is 4/5 on every area ("can do it on my own"). VPC networking is done for now (I'll be quizzed on it again without warning); IAM is next.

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

Overall: about 30%.

Levels: 0 unaware · 1 heard of it · 2 can follow along · 3 can do with help · 4 can do independently · 5 can teach it / handle edge cases.

## Mental model

- **VPC** = the whole building (my private network). It is *not* a connector to the internet.
- **Internet Gateway (IGW)** = the front door. The VPC's only door to the internet, and it is **two-way**. It sits at the edge of the VPC, outside the subnets, so every packet to or from the internet passes through it. It also maps an instance's public IP to its private IP.
- **NAT Gateway** = an exit-only turnstile for private rooms. Private instances can *start* connections out; nothing on the internet can start a connection in through it.
- **NACL** = the guard for a hallway (a subnet).
- **Security Group (SG)** = the lock on each room (an instance).

## Routing: what makes a subnet public

- Every route table has a `local` route, which only covers traffic inside the VPC. If that's the only route, nothing can reach the internet.
- A subnet is **public** when its route table has `0.0.0.0/0 → Internet Gateway`. That route is what makes it public.
- Routing a "private" subnet straight to the IGW turns it into a public subnet, and any instance there with a public IP is reachable from the internet. Only firewalls stand in the way.
- A **NAT Gateway** must sit in a **public** subnet. Private subnets send `0.0.0.0/0 → NAT Gateway`, and the NAT Gateway then uses the public subnet's `0.0.0.0/0 → IGW` route to get out.
  - If the NAT Gateway sat in the private subnet, its only internet route would point back at itself and never reach the IGW.
  - If the public subnet has only the `local` route, the NAT Gateway can't get out either.
- Correct setup for private instances that need patches: NAT Gateway in a public subnet (`0.0.0.0/0 → IGW`), private route table `0.0.0.0/0 → NAT`, no public IPs on the private instances.

> Routing decides where traffic **can go**. Firewalls decide whether it's **allowed**.

## The two firewalls in a VPC

| | Security Group (SG) | Network ACL (NACL) |
|---|---|---|
| Applies to | One instance (its network interface) | A whole subnet |
| Rules | Allow only | Allow and deny, checked in rule-number order |
| Memory | **Stateful**: replies to allowed traffic are automatically allowed back | **Stateless**: inbound and outbound are checked separately, with no memory of the conversation |

- **Stateful only covers replies.** A connection the instance *starts* itself (like downloading a patch) needs an SG **outbound** rule, e.g. `TCP 443 → 0.0.0.0/0`.
- A newly created SG has **one outbound rule allowing everything, and no inbound rules**. That's why outbound usually "just works". Delete that rule and new outbound connections fail.
- The SG is always on the path, whether the instance is in a public or private subnet.
- **To block one specific IP, use the NACL.** An SG can only allow, so it can't express "everyone except this IP".

## Ephemeral ports (classic exam trap)

When a client connects to a server on port 443, the reply goes back to the client's random high-numbered port (1024–65535), an **ephemeral port**. The reply swaps source and destination:

```
Request:  browser:51234 → server:443
Reply:    server:443    → browser:51234
```

NACL rules match the **destination** port. So a NACL with outbound "allow TCP 443" only **drops the reply** and the page never loads, even though the request reached the server. Fix:

```
Outbound · TCP · 1024–65535 · 0.0.0.0/0 · ALLOW
```

If something fails because of a NACL, check ephemeral ports first.

## Rule order: route tables vs NACLs vs SGs

| | Decides by |
|---|---|
| Route table | **Most specific destination wins** (longest prefix match). Order doesn't matter. |
| NACL | **Lowest rule number first; first match wins.** Later rules are skipped. |
| Security Group | No order: all rules are allow, so it only asks whether *any* rule allows the traffic. |

Blocking an attacker: if rule 100 is `ALLOW TCP 443 0.0.0.0/0`, the deny for `198.51.100.77` must have a **lower** number (e.g. 90). Numbered 200, it never runs.

## Full traffic paths

**Inbound: browser → web server in a public subnet**

```
Browser → Internet → IGW → NACL (inbound) → SG (inbound) → web server
```

No NAT Gateway and no private subnet on this path.

**Outbound: private instance downloads a patch**

```
Instance
 → SG ................ OUTBOUND  (needs allow TCP 443 → 0.0.0.0/0)
 → Private NACL ...... OUTBOUND  (leaving private subnet)
 → Private route table: 0.0.0.0/0 → NAT
 → Public NACL ....... INBOUND   (entering public subnet)
 → NAT Gateway (private IP → its public IP)
 → Public NACL ....... OUTBOUND  (leaving public subnet)
 → Public route table: 0.0.0.0/0 → IGW
 → IGW → Internet → patch server
```

Whether a NACL check is inbound or outbound depends on which subnet you're looking from. NACLs are stateless, so the reply passes all three NACL checks again in reverse, to ephemeral ports.

## VPC endpoints

Without one, private instances reach S3 through NAT → IGW → internet, and the **NAT Gateway charges per GB processed**.

- **Gateway endpoint**: S3 and DynamoDB only. **Free.** Added as a route table target.
- **Interface endpoint (PrivateLink)**: most other AWS services. A network interface with a private IP in my subnet. Paid hourly plus per GB.

After adding an S3 Gateway endpoint, the private route table looks like this:

```
Destination              Target
10.0.0.0/16              local
0.0.0.0/0                nat-gateway
pl-xxxx (S3's IP ranges) vpce-s3-endpoint
```

- S3 traffic matches both `0.0.0.0/0` and `pl-xxxx`. The more specific one wins, so S3 goes to the endpoint.
- **The NAT Gateway is still needed** for patches and other internet traffic.
- S3 isn't inside my subnet. It's a regional service; the endpoint is a private path to it.
- Why it saves money: EC2 ↔ S3 in the same region is free anyway. What I was paying was the NAT Gateway's processing fee. S3 storage/request charges and cross-region transfer still apply.

## Connecting VPCs

- **VPC peering**: a private link between exactly two VPCs. CIDRs must **not overlap**. **Not transitive**: with A–B and B–C peered, A still can't reach C. A needs its own A–C peering.
- Full mesh of 20 VPCs = 20 × 19 ÷ 2 = **190** peerings. Non-overlapping CIDRs are required but don't connect anything on their own.
- **Transit Gateway (TGW)**: a hub. Each VPC attaches once (20 VPCs = 20 attachments), and TGW route tables decide who can reach whom. Can also attach on-prem via VPN or Direct Connect.
- Exam cue: "many VPCs" or "transitive routing" → **Transit Gateway**. A few VPCs → peering (simple, cheap).

## Open questions (to answer myself)

1. An Auto Scaling group sits behind an ALB, with health check type left at the default **EC2**. The web server process crashes but the instance keeps running. What happens, and what would you change so the group replaces it?
2. An app on EC2 keeps its AWS access keys in Secrets Manager instead of a config file. What credentials does the app use to call Secrets Manager in the first place, and what's the problem with that chain?
