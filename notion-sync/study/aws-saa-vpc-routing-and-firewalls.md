---
title: "AWS SAA Notes — VPC Routing and Firewalls"
title_zh: "AWS SAA 学习笔记 — VPC 路由与防火墙"
date: 2026-12-18
category: Study
tags: [AWS, SAA, VPC, networking, notes]
subtitle: "How traffic gets in and out of a VPC: gateways, route tables, Security Groups vs NACLs, endpoints, peering and Transit Gateway."
subtitle_zh: "流量如何进出 VPC：网关、路由表、安全组与网络 ACL、终端节点、对等连接与 Transit Gateway。"
publish: true
pin: false
---

I'm studying for the **AWS Solutions Architect Associate (SAA-C03)** exam. These are my notes on VPC networking, the area almost everything else in AWS sits on top of.

## Cheat sheet

If I only remember ten things:

1. A **VPC** is my private network. The **Internet Gateway (IGW)** is its only door to the internet, and that door is **two-way**.
2. A subnet is **public** only because its route table has `0.0.0.0/0 → IGW`.
3. A **NAT Gateway** lets private instances reach out without being reachable. It lives in a **public** subnet.
4. **Security Group** = instance-level, **allow-only**, **stateful**.
5. **NACL** = subnet-level, **allow + deny**, **stateless**, checked **in rule-number order**.
6. Stateful only covers **replies**. A connection the instance starts needs an SG **outbound** rule.
7. NACLs must allow **ephemeral ports (1024–65535)** for replies.
8. Route tables pick the **most specific** route; NACLs pick the **first matching rule number**.
9. **Gateway endpoints** (S3, DynamoDB) are free and cut NAT data costs.
10. Peering is **not transitive**. Many VPCs → **Transit Gateway**.

## A mental model

Think of the VPC as a building:

| AWS | Building | What it does |
|---|---|---|
| VPC | The building | My isolated private network. Not a connector to anything. |
| Subnet | A hallway of rooms | A slice of the VPC in one Availability Zone. |
| Internet Gateway | The front door | The only way in or out to the internet. Two-way. Maps public IPs to private IPs. |
| NAT Gateway | An exit-only turnstile | Private instances can go out; nobody can start a connection in. |
| NACL | The guard for a hallway | Checks traffic entering and leaving a subnet. |
| Security Group | The lock on each room | Checks traffic entering and leaving an instance. |

> Routing decides where traffic **can go**. Firewalls decide whether it's **allowed**.

## Routing

### What makes a subnet public

Every route table starts with a `local` route, which covers traffic inside the VPC only. A subnet becomes **public** when its route table also has:

```
0.0.0.0/0 → Internet Gateway
```

A **private** subnet has no such route.

**Trap:** routing a "private" subnet straight to the IGW makes it public. Any instance there with a public IP can be reached from the internet, and only the firewalls stand in the way.

### NAT Gateway

Private instances often need to reach out (OS patches, APIs) while staying unreachable. That's the NAT Gateway's job. It works like a home router: it swaps the instance's private IP for its own public IP, remembers the conversation so replies get back, and drops anything that tries to start a connection from outside.

The correct setup:

| Subnet | Route table | Contains |
|---|---|---|
| Public | `0.0.0.0/0 → IGW` | NAT Gateway |
| Private | `0.0.0.0/0 → NAT Gateway` | App instances, no public IPs |

Why the NAT Gateway must sit in the **public** subnet:

- It needs its own route to the IGW to get out.
- In the private subnet, its only internet route would point back at itself.
- If the public subnet has only the `local` route, the NAT Gateway is stuck too. That's a common "patches still fail" bug.

## Firewalls

### Security Groups vs NACLs

| | Security Group | Network ACL |
|---|---|---|
| Applies to | One instance (its network interface) | A whole subnet |
| Rules | Allow only | Allow and deny |
| Order | None: traffic passes if *any* rule allows it | Lowest rule number first; first match wins |
| State | **Stateful**: replies are allowed automatically | **Stateless**: each direction checked on its own |
| Default (new) | Outbound: allow all. Inbound: nothing. | Default NACL allows all; custom NACLs deny all until you add rules |

Things worth remembering:

- **Stateful only covers replies.** If the instance *starts* a connection (downloading a patch), the SG needs an outbound rule such as `TCP 443 → 0.0.0.0/0`. It usually "just works" because new SGs allow all outbound by default. Delete that rule and it breaks.
- **The SG is always on the path**, whether the instance is in a public or private subnet.
- **To block one IP, use a NACL.** An SG can only allow, so it can't say "everyone except this address".

### Ephemeral ports: the classic trap

A client connects to a server on port 443 from a random high port. The reply swaps source and destination:

```
Request:  browser:51234 → server:443
Reply:    server:443    → browser:51234   ← ephemeral port (1024–65535)
```

NACL rules match the **destination** port. So a NACL whose only outbound rule is "allow TCP 443" **drops every reply**. The request reaches the server, but the page never loads. The fix:

```
Outbound · TCP · 1024–65535 · 0.0.0.0/0 · ALLOW
```

**Rule of thumb:** when something fails because of a NACL, check ephemeral ports first.

### Rule order

| | How it picks a rule |
|---|---|
| Route table | **Most specific destination** (longest prefix match). Order is irrelevant. |
| NACL | **Lowest rule number** that matches. Later rules never run. |
| Security Group | No order. All rules are allow rules. |

Example: to block `198.51.100.77` when rule 100 already allows `TCP 443` from everywhere, the deny needs a **lower** number, such as 90. Numbered 200, it is never reached.

## Tracing traffic end to end

### Inbound: browser → web server in a public subnet

```
Browser → Internet → IGW → NACL (inbound) → SG (inbound) → web server
```

No NAT Gateway and no private subnet are involved.

### Outbound: private instance downloads a patch

```
Instance
 → SG ................ outbound   (needs allow TCP 443 → 0.0.0.0/0)
 → Private NACL ...... outbound   (leaving the private subnet)
 → Private route:      0.0.0.0/0 → NAT Gateway
 → Public NACL ....... inbound    (entering the public subnet)
 → NAT Gateway         (private IP → public IP)
 → Public NACL ....... outbound   (leaving the public subnet)
 → Public route:       0.0.0.0/0 → IGW
 → IGW → Internet → patch server
```

Whether a NACL check counts as inbound or outbound depends on **which subnet you're looking from**: the same packet leaves one subnet and enters another. Because NACLs are stateless, the reply goes through all three NACL checks again in reverse, to an ephemeral port.

## VPC endpoints

Without an endpoint, a private instance reaches S3 through the NAT Gateway and the IGW, and the **NAT Gateway charges per GB** it processes.

| | Gateway endpoint | Interface endpoint (PrivateLink) |
|---|---|---|
| Services | S3 and DynamoDB only | Most other AWS services |
| How | A target in the route table | A network interface with a private IP in my subnet |
| Cost | **Free** | Hourly + per GB |

With an S3 Gateway endpoint, the private route table becomes:

```
Destination                Target
10.0.0.0/16                local
0.0.0.0/0                  nat-gateway
pl-xxxx (S3's IP ranges)   vpce-s3-endpoint
```

- S3 traffic matches both `0.0.0.0/0` and `pl-xxxx`. The more specific route wins, so it goes to the endpoint.
- The **NAT Gateway is still needed** for everything else, such as patches.
- S3 isn't inside my subnet. It's a regional service, and the endpoint is a private path to it.
- The saving comes from skipping the NAT fee. EC2 ↔ S3 in the same region was already free; S3 storage, request and cross-region charges still apply.

## Connecting VPCs

### VPC peering

- A private link between **exactly two** VPCs.
- Their CIDR ranges **must not overlap**.
- **Not transitive:** with A–B and B–C peered, A still can't reach C. It needs its own A–C peering.
- Connecting 20 VPCs to each other takes 20 × 19 ÷ 2 = **190** peerings. That doesn't scale.

### Transit Gateway

A hub that every VPC attaches to once: 20 VPCs means 20 attachments. Its route tables decide which VPCs can talk, and it can also connect on-premises networks over VPN or Direct Connect.

**Exam cue:** "many VPCs" or "transitive routing" → **Transit Gateway**. A handful of VPCs → **peering** (simpler and cheaper).

## Progress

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

*Levels: 0 unaware · 1 heard of it · 2 can follow along · 3 can do with help · 4 can do on my own · 5 can teach it.*

## Open questions

1. An Auto Scaling group sits behind an ALB, with the health check type left at the default **EC2**. The web server process crashes but the instance keeps running. What happens, and what would I change so the group replaces it?
2. An app on EC2 keeps its AWS access keys in Secrets Manager instead of a config file. What credentials does the app use to call Secrets Manager in the first place, and what's wrong with that chain?
