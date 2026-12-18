---
title: "AWS SAA Notes — VPC Routing and Firewalls"
title_zh: "AWS SAA 学习笔记 — VPC 路由与防火墙"
date: 2026-12-18
category: Study
tags: [AWS, SAA, VPC, networking, notes]
subtitle: "Public subnets, NAT Gateways, Security Groups vs NACLs, and ephemeral ports."
subtitle_zh: "公有子网、NAT 网关、安全组与网络 ACL 的区别，以及临时端口。"
publish: true
pin: false
---

## Where I am

Studying for the AWS Solutions Architect Associate exam. Target is 4/5 on every area ("can do it on my own"). Current focus: VPC networking.

| Area | Level |
|------|-------|
| IAM & access control | 1/5 |
| VPC networking | 2/5 ← current focus |
| Compute & scaling | 2/5 |
| Storage | 1/5 |
| Databases | 1/5 |
| Resilience & DR | 1/5 |
| Decoupling & integration | 1/5 |
| Data protection & security | 1/5 |
| Cost optimization | 1/5 |
| Edge & hybrid | 0/5 |

Overall: about 28%.

Levels: 0 unaware · 1 heard of it · 2 can follow along · 3 can do with help · 4 can do independently · 5 can teach it / handle edge cases.

## Routing: what makes a subnet public

- Every route table has a `local` route, which only covers traffic inside the VPC. If that's the only route, nothing can reach the internet.
- A subnet is **public** when its route table has `0.0.0.0/0 → Internet Gateway (IGW)`. That route is what makes it public. A public IP alone isn't enough.
- A **NAT Gateway** must sit in a public subnet. Private subnets send `0.0.0.0/0 → NAT Gateway`, and the NAT Gateway then uses the public subnet's IGW route to get out. If the public subnet has no IGW route, the NAT Gateway can't do its job either.

> Routing decides where traffic **can go**. Firewalls decide whether it's **allowed**.

## The two firewalls in a VPC

| | Security Group (SG) | Network ACL (NACL) |
|---|---|---|
| Applies to | One instance (its network interface) | A whole subnet |
| Rules | Allow only | Allow and deny, checked in rule-number order |
| Memory | **Stateful**: if a request is allowed in, the reply is automatically allowed out | **Stateless**: inbound and outbound are checked separately, with no memory of the conversation |

## Ephemeral ports

When a client connects to a server on port 443, the server's reply goes back to the client on a random high-numbered port (1024–65535). This is called an **ephemeral port**.

This matters for stateless firewalls. A NACL doesn't remember the request, so the reply has to match an outbound rule of its own.

## Open questions (to answer myself)

1. A web server in a public subnet. Its **SG** allows inbound TCP 443 from anywhere and has no outbound rules added. Its subnet's **NACL** allows inbound TCP 443 from anywhere, allows outbound TCP 443 to anywhere, and denies everything else. Does an HTTPS page load? Trace the request and the reply through each firewall.
2. An Auto Scaling group sits behind an ALB, with health check type left at the default **EC2**. The web server process crashes but the instance keeps running. What happens, and what would you change so the group replaces it?
