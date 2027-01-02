/**
 * The simulators: change a setting, see what AWS would do. Each has `run`, plain logic that Node tests
 * (scripts/lib/saa.test.mjs), and `show`, which turns its result into HTML. Texts are [English, Chinese].
 */
import { escape, inline } from "./logic.js";

const on = (id, label) => ({ id, type: "switch", label });
const pick = (id, label, options) => ({ id, type: "choice", label, options });
const range = (id, label, min, max, step, unit = "") => ({ id, type: "range", label, min, max, step, unit });
const verdict = (ok, text, lang) => `<p class="verdict ${ok ? "good" : "bad"}">${ok ? "✓" : "✕"} ${inline(text[lang])}</p>`;
const path = (steps, lang) => `<ol class="hops">${steps.map((s) => `<li class="${s.ok ? "ok" : "no"}"><b>${inline(s.at[lang])}</b><span>${inline(s.why[lang])}</span></li>`).join("")}</ol>`;
const round = (n) => (n >= 10 ? Math.round(n) : Math.round(n * 10) / 10);

/** Walks the steps in order and stops at the first that fails. */
function walk(steps) {
  const broken = steps.findIndex((s) => !s.ok);
  return { ok: broken < 0, steps: broken < 0 ? steps : steps.slice(0, broken + 1) };
}

const step = (at, ok, good, bad) => ({ at, ok: Boolean(ok), why: ok ? good : bad });

const packet = {
  title: ["Packet path: does the traffic arrive?", "数据包路径：流量能到达吗？"],
  intro: ["Break one part at a time and predict where the packet stops before you look.", "每次破坏一个部分，先预测数据包会停在哪里，再看结果。"],
  lessons: ["vpc-1", "vpc-2", "vpc-3"],
  start: { trip: "visit", igw: true, publicIp: true, route: "igw", sgIn: true, sgOut: true, naclIn: true, reply: true, natRoute: true, endpointPolicy: true, privateRoute: "nat", s3Route: "endpoint" },
  controls: (s) => [
    pick("trip", ["Traffic", "流量"], [["visit", ["Visitor opens a web page", "访客打开网页"]], ["patch", ["Private server gets a patch", "私有服务器下载补丁"]], ["s3", ["Private server reads S3", "私有服务器读取 S3"]]]),
    ...(s.trip === "visit" ? [
      on("igw", ["Internet gateway attached", "已附加互联网网关"]), on("publicIp", ["Web server has a public IP", "Web 服务器有公网 IP"]),
      pick("route", ["Subnet route for 0.0.0.0/0", "子网的 0.0.0.0/0 路由"], [["igw", ["Internet gateway", "互联网网关"]], ["none", ["None, only local", "无，仅 local"]]]),
      on("naclIn", ["NACL inbound allows 443", "NACL 入站允许 443"]), on("sgIn", ["Security group inbound allows 443", "安全组入站允许 443"]),
      on("sgOut", ["Security group has an outbound rule", "安全组有出站规则"]), on("reply", ["NACL outbound allows 1024-65535", "NACL 出站允许 1024-65535"]),
    ] : [
      on("sgOut", ["Security group outbound allows 443", "安全组出站允许 443"]),
      ...(s.trip === "patch"
        ? [pick("privateRoute", ["Private route for 0.0.0.0/0", "私有子网的 0.0.0.0/0 路由"], [["nat", ["NAT gateway", "NAT 网关"]], ["igw", ["Internet gateway", "互联网网关"]], ["none", ["None", "无"]]])]
        : [pick("s3Route", ["Route to S3", "到 S3 的路由"], [["endpoint", ["Gateway endpoint", "网关终端节点"]], ["nat", ["NAT gateway", "NAT 网关"]], ["none", ["None", "无"]]])]),
      ...(s.trip === "s3" && s.s3Route === "endpoint" ? [on("endpointPolicy", ["Endpoint policy allows this bucket", "终端节点策略允许该存储桶"])] : []),
      ...((s.trip === "patch" ? s.privateRoute : s.s3Route) === "nat" ? [on("natRoute", ["NAT gateway's subnet routes to the internet gateway", "NAT 网关所在子网有到互联网网关的路由"])] : []),
      ...(s.trip === "patch" || s.s3Route === "nat" ? [on("igw", ["Internet gateway attached", "已附加互联网网关"])] : []),
      on("reply", ["Private NACL inbound allows 1024-65535", "私有子网 NACL 入站允许 1024-65535"]),
    ]),
  ],
  run(s) {
    const SG = ["Security group", "安全组"];
    const NACL = ["Network ACL", "网络 ACL"];
    const ROUTE = ["Route table", "路由表"];
    const IGW = ["Internet gateway", "互联网网关"];
    const door = step(IGW, s.igw, ["The two-way door at the edge of the VPC. Every internet packet passes it.", "VPC 边缘的双向大门，每个互联网数据包都经过它。"], ["Nothing is attached, so the VPC has no way in or out.", "没有附加网关，VPC 没有出入口。"]);
    if (s.trip === "visit") {
      return walk([
        door,
        step(["Public IP", "公网 IP"], s.publicIp, ["The internet gateway maps the public IP to the private one.", "互联网网关把公网 IP 映射到私有 IP。"], ["Without a public IP, nothing on the internet can address this server.", "没有公网 IP，互联网上无法寻址到这台服务器。"]),
        step([`${NACL[0]}, inbound`, `${NACL[1]}，入站`], s.naclIn, ["Destination port 443 is allowed into the subnet.", "允许目标端口 443 进入子网。"], ["No rule allows port 443, so the subnet's firewall drops it.", "没有规则允许 443 端口，子网防火墙将其丢弃。"]),
        step([`${SG[0]}, inbound`, `${SG[1]}，入站`], s.sgIn, ["Port 443 is allowed. The group remembers this connection.", "允许 443 端口，安全组记住这个连接。"], ["A security group blocks whatever no rule allows.", "没有规则允许的流量，安全组一律阻止。"]),
        step([`${SG[0]}, reply`, `${SG[1]}，回复`], true, s.sgOut ? ["It is stateful: the reply passes without looking at the outbound rules.", "安全组有状态：回复直接通过，不查看出站规则。"] : ["There is no outbound rule, and the reply still passes, because the group is stateful.", "没有出站规则，回复仍能通过，因为安全组有状态。"]),
        step([`${NACL[0]}, reply`, `${NACL[1]}，回复`], s.reply, ["The reply goes to the visitor's temporary port, which is allowed.", "回复发往访客的临时端口，已被允许。"], ["The reply goes to a port in 1024-65535, not to 443. The NACL is stateless and drops it.", "回复发往 1024-65535 中的端口，而不是 443。NACL 无状态，将其丢弃。"]),
        step([`${ROUTE[0]}, reply`, `${ROUTE[1]}，回复`], s.route === "igw", ["`0.0.0.0/0` leads back to the internet gateway. This route is what makes the subnet public.", "`0.0.0.0/0` 指回互联网网关。正是这条路由让子网成为公有子网。"], ["Only the `local` route is left, so the reply can't leave the VPC.", "只剩 `local` 路由，回复无法离开 VPC。"]),
      ]);
    }
    const toS3 = s.trip === "s3";
    const way = toS3 ? s.s3Route : s.privateRoute;
    const steps = [step([`${SG[0]}, outbound`, `${SG[1]}，出站`], s.sgOut, ["The server starts this connection, so an outbound rule is needed, and there is one.", "连接由服务器发起，需要出站规则，而且已经有了。"], ["The server starts this connection. Stateful only helps replies, so without an outbound rule it stops here.", "连接由服务器发起。有状态只对回复有效，没有出站规则就停在这里。"])];
    if (way === "endpoint") {
      steps.push(
        step(ROUTE, true, ["S3's address list is more specific than `0.0.0.0/0`, so it wins and leads to the endpoint.", "S3 的地址列表比 `0.0.0.0/0` 更具体，所以优先，并指向终端节点。"]),
        step(["Endpoint policy", "终端节点策略"], s.endpointPolicy, ["This bucket is allowed through the endpoint.", "允许通过终端节点访问该存储桶。"], ["The endpoint only lets through what its policy allows, whatever the server's role says.", "终端节点只放行其策略允许的访问，与服务器的角色无关。"]),
        step(["Amazon S3", "Amazon S3"], true, ["Reached without NAT gateway or internet gateway.", "无需 NAT 网关或互联网网关即可到达。"]),
      );
    } else {
      steps.push(step(ROUTE, way !== "none", way === "igw" ? ["`0.0.0.0/0` leads to the internet gateway.", "`0.0.0.0/0` 指向互联网网关。"] : ["`0.0.0.0/0` leads to the NAT gateway.", "`0.0.0.0/0` 指向 NAT 网关。"], ["No route covers this destination.", "没有路由覆盖这个目的地。"]));
      if (way === "igw") {
        steps.push(door, step(["Public IP", "公网 IP"], false, [], ["This server has only a private IP, which can't be used on the internet. That is what NAT is for.", "这台服务器只有私有 IP，无法在互联网上使用。这正是 NAT 的用途。"]));
      } else {
        steps.push(step(["NAT gateway", "NAT 网关"], s.natRoute, ["It swaps the private address for its own public one, and its subnet leads to the internet gateway.", "它把私有地址换成自己的公网地址，其子网可通往互联网网关。"], ["The NAT gateway needs the internet gateway too. Its own subnet has no route there.", "NAT 网关同样需要互联网网关，但它所在的子网没有通往那里的路由。"]), door);
        if (toS3) steps.push(step(["Amazon S3", "Amazon S3"], true, ["Reached, but every GB is billed by the NAT gateway. A gateway endpoint is free.", "可以到达，但每 GB 都由 NAT 网关计费。网关终端节点则免费。"]));
      }
    }
    steps.push(
      step([`${NACL[0]}, reply`, `${NACL[1]}，回复`], s.reply, ["The reply comes to the server's temporary port, which is allowed into the private subnet.", "回复发往服务器的临时端口，允许进入私有子网。"], ["The reply comes to a port in 1024-65535. The private subnet's NACL has no rule for it.", "回复发往 1024-65535 中的端口，私有子网的 NACL 没有对应规则。"]),
      step([`${SG[0]}, reply`, `${SG[1]}，回复`], true, ["Stateful: the reply to its own request comes in without an inbound rule.", "有状态：自己请求的回复无需入站规则即可进入。"]),
    );
    return walk(steps);
  },
  show(s, r, lang) {
    const text = r.ok ? (s.trip === "visit" ? ["The page loads.", "网页可以打开。"] : ["The data arrives. Nobody outside can start a connection to this server.", "数据到达。外部无法主动连接这台服务器。"]) : ["The packet stops here.", "数据包停在这里。"];
    return verdict(r.ok, text, lang) + path(r.steps, lang);
  },
};

const policy = {
  title: ["Policy judge: allowed or denied?", "策略判定：允许还是拒绝？"],
  intro: ["A role asks to read an S3 bucket. Set the policies and predict the answer.", "一个角色请求读取 S3 存储桶。设置各项策略，并预测结果。"],
  lessons: ["iam-1", "iam-2", "iam-3"],
  start: { account: "same", deny: false, scp: true, boundary: "none", identity: true, resource: false },
  controls: () => [
    pick("account", ["Role and bucket are in", "角色和存储桶位于"], [["same", ["the same account", "同一账户"]], ["cross", ["two accounts", "两个账户"]]]),
    on("identity", ["The role's policy allows it", "角色的策略允许"]), on("resource", ["The bucket policy allows this role", "存储桶策略允许该角色"]),
    on("scp", ["The SCP of the role's account allows it", "角色所在账户的 SCP 允许"]),
    pick("boundary", ["Permissions boundary of the role", "角色的权限边界"], [["none", ["None", "无"]], ["allows", ["Includes it", "包含该操作"]], ["lacks", ["Doesn't include it", "不包含该操作"]]]),
    on("deny", ["Any of these policies explicitly denies it", "其中任意一条策略显式拒绝"]),
  ],
  run(s) {
    const cross = s.account === "cross";
    const allowed = cross ? s.identity && s.resource : s.identity || s.resource;
    return walk([
      step(["Explicit deny?", "有显式拒绝吗？"], !s.deny, ["No policy denies it.", "没有策略拒绝。"], ["One explicit deny beats every allow.", "一条显式拒绝胜过所有允许。"]),
      step(["SCP", "SCP"], s.scp, ["The organization's limit includes it. That alone grants nothing.", "在组织的限制范围内，但这本身不授予任何权限。"], ["Outside the limit of the account, even for an administrator.", "超出账户的限制，管理员也不行。"]),
      step(["Permissions boundary", "权限边界"], s.boundary !== "lacks", s.boundary === "none" ? ["None is set, so it doesn't limit the role.", "未设置，不限制该角色。"] : ["Inside the role's limit. It grants nothing either.", "在角色的限制范围内，同样不授予权限。"], ["The role can never do more than its boundary.", "角色的权限永远不能超过其边界。"]),
      step(["Is there an allow?", "有允许吗？"], allowed,
        cross ? ["Both accounts agree: the role's policy and the bucket policy allow it.", "两个账户都同意：角色策略和存储桶策略都允许。"] : s.identity && s.resource ? ["Both allow it. One would be enough in the same account.", "两者都允许。同一账户内有一个就够了。"] : ["One allow is enough in the same account.", "同一账户内，一个允许就够了。"],
        cross && (s.identity || s.resource) ? ["Across accounts both sides must allow it. One side is missing.", "跨账户时双方都必须允许，现在缺少一方。"] : ["Nothing allows it, so the default deny applies.", "没有任何允许，因此适用默认拒绝。"]),
    ]);
  },
  show: (s, r, lang) => verdict(r.ok, r.ok ? ["Allowed", "允许"] : ["Denied", "拒绝"], lang) + path(r.steps, lang),
};

const scaling = {
  title: ["Auto Scaling: load, target and failures", "Auto Scaling：负载、目标与故障"],
  intro: ["Raise the load, then let one web program crash. Who notices?", "提高负载，然后让一个 Web 程序崩溃。谁会发现？"],
  lessons: ["compute-4", "compute-3"],
  start: { load: 160, target: 50, min: 2, max: 6, crash: false, check: "EC2" },
  controls: () => [
    range("load", ["Total load, 100 = one full instance", "总负载，100 = 一台满载"], 20, 800, 20), range("target", ["Target CPU", "目标 CPU"], 30, 90, 5, "%"),
    range("min", ["Minimum", "最小值"], 1, 4, 1), range("max", ["Maximum", "最大值"], 4, 12, 1),
    on("crash", ["One web program crashes, its machine keeps running", "一个 Web 程序崩溃，但机器仍在运行"]),
    pick("check", ["ASG health check type", "ASG 健康检查类型"], [["EC2", ["EC2 (default)", "EC2（默认）"]], ["ELB", ["ELB", "ELB"]]]),
  ],
  run(s) {
    const wanted = Math.ceil(s.load / s.target);
    const count = Math.max(s.min, Math.min(s.max, wanted));
    const broken = s.crash && s.check === "EC2";
    const serving = count - (broken ? 1 : 0);
    return { wanted, count, serving, broken, cpu: serving ? s.load / serving : Infinity };
  },
  show(s, r, lang) {
    const ok = r.cpu <= 100;
    const cpu = Math.min(100, Math.round(r.cpu));
    const boxes = Array.from({ length: r.count }, (_, i) => (r.broken && i === r.count - 1
      ? `<span class="server bad"><b>✕</b>${["no traffic", "无流量"][lang]}</span>`
      : `<span class="server ${ok ? "" : "bad"}"><b>${cpu}%</b>CPU</span>`)).join("");
    const notes = [];
    if (r.serving === 0) notes.push(["The only instance has a dead web program, and nobody replaces it. The site is down.", "唯一的实例上 Web 程序已停止，也没有人替换它。网站无法访问。"]);
    else if (!ok) notes.push(["The instances are full and customers wait. The maximum stops the group from growing.", "实例已满载，客户需要等待。最大值限制了扩展。"]);
    else notes.push([`${r.count} instances keep the CPU at about ${cpu}%.`, `${r.count} 台实例使 CPU 保持在约 ${cpu}%。`]);
    if (r.wanted < s.min) notes.push(["The load needs fewer, but the minimum keeps them running for safety.", "负载不需要这么多，但最小值为了安全保留它们。"]);
    if (r.wanted > s.max) notes.push([`The target would need ${r.wanted} instances.`, `要达到目标需要 ${r.wanted} 台实例。`]);
    if (s.min === 1 && r.count === 1) notes.push(["With one instance, any failure stops the site until a new one is ready.", "只有一台实例时，任何故障都会让网站停止，直到新实例就绪。"]);
    if (r.broken) notes.push(["The load balancer stopped using the broken one. The ASG only checks that the machine runs, so it counts it as healthy and does nothing.", "负载均衡器已停止使用故障实例。ASG 只检查机器是否运行，认为它健康，因此什么也不做。"]);
    if (s.crash && !r.broken) notes.push(["The ASG also uses the load balancer's result: it terminates the broken instance and launches a new one. It never restarts the old one.", "ASG 也采用负载均衡器的检查结果：终止故障实例并启动新实例，而不是重启旧实例。"]);
    return verdict(ok && !r.broken, notes[0], lang) + `<div class="servers">${boxes}</div>` + notes.slice(1).map((n) => `<p>${inline(n[lang])}</p>`).join("");
  },
};

const storageClass = {
  title: ["Which S3 class fits?", "哪种 S3 存储类别合适？"],
  intro: ["Describe the data. Try to name the class first.", "描述数据的特点，先试着说出类别。"],
  lessons: ["storage-2", "cost-2"],
  start: { read: "monthly", wait: "now", keep: "long", copy: false },
  controls: () => [
    pick("read", ["An object is read", "对象的读取频率"], [["often", ["Every week or more", "每周或更频繁"]], ["monthly", ["Every month or two", "每一两个月"]], ["rare", ["A few times a year or less", "每年几次或更少"]], ["unknown", ["Nobody knows, it changes", "未知，且会变化"]]]),
    pick("wait", ["When it is read, waiting is fine for", "读取时可以等待"], [["now", ["No time at all", "不能等待"]], ["hours", ["Some hours", "几小时"]], ["halfday", ["Half a day or more", "半天以上"]]]),
    pick("keep", ["Kept for", "保留时间"], [["short", ["Under 30 days", "不到 30 天"]], ["mid", ["30 to 90 days", "30 到 90 天"]], ["half", ["90 to 180 days", "90 到 180 天"]], ["long", ["Over 180 days", "超过 180 天"]]]),
    on("copy", ["Can be made again if lost", "丢失后可以重新生成"]),
  ],
  run(s) {
    const ia = s.copy ? "S3 One Zone-IA" : "S3 Standard-IA";
    if (s.keep === "short") return { name: "S3 Standard", why: ["Every colder class with a fixed price bills at least 30 days, so short-lived data stays here.", "价格固定的较冷类别至少按 30 天计费，所以短期数据留在这里。"] };
    if (s.read === "unknown") return { name: "S3 Intelligent-Tiering", why: ["It moves each object between tiers by its real use, and charges no retrieval fee.", "它按实际使用情况在各层之间移动对象，且没有取回费。"] };
    if (s.read === "often") return { name: "S3 Standard", why: ["Frequent reading would cost more in retrieval fees than a colder class saves.", "频繁读取产生的取回费会超过较冷类别节省的费用。"] };
    if (s.read === "monthly" || s.keep === "mid") return { name: ia, why: s.copy ? ["Read seldom but needed at once. One zone is acceptable, because the data can be made again.", "很少读取但需要立即可用。数据可以重新生成，因此单可用区可以接受。"] : ["Read seldom but needed at once, and billed for at least 30 days.", "很少读取但需要立即可用，至少按 30 天计费。"] };
    if (s.wait === "now") return { name: "S3 Glacier Instant Retrieval", why: ["Archive price with an answer in milliseconds, for data kept at least 90 days.", "归档级价格，毫秒级响应，适合至少保留 90 天的数据。"] };
    if (s.wait === "halfday" && s.keep === "long") return { name: "S3 Glacier Deep Archive", why: ["The lowest price. Reading takes up to 12 hours, or 48 in bulk, and it bills at least 180 days.", "价格最低。读取最长需 12 小时，批量为 48 小时，至少按 180 天计费。"] };
    return { name: "S3 Glacier Flexible Retrieval", why: ["Reading takes minutes to about 12 hours, and it bills at least 90 days.", "读取需几分钟到约 12 小时，至少按 90 天计费。"] };
  },
  show: (s, r, lang) => `<p class="answer">${escape(r.name)}</p><p>${inline(r.why[lang])}</p>${s.copy && !r.name.includes("One Zone") ? `<p class="soft small">${["Being able to make it again would only matter for the infrequent access classes, where One Zone-IA is cheaper.", "“可重新生成”只影响不频繁访问类别的选择，那里 One Zone-IA 更便宜。"][lang]}</p>` : ""}`,
};

const STRATEGIES = [
  { name: ["Backup and restore", "备份与恢复"], runs: ["Only copies of data and templates", "只有数据副本和模板"], cost: 1 },
  { name: ["Pilot light", "Pilot light（指示灯）"], runs: ["The database is live, the servers are switched off", "数据库在运行，服务器处于关闭状态"], cost: 2 },
  { name: ["Warm standby", "Warm standby（温备）"], runs: ["Everything runs, but small", "全部在运行，但规模较小"], cost: 3 },
  { name: ["Multi-site active/active", "多站点双活"], runs: ["The full system already serves users", "完整系统已在为用户服务"], cost: 5 },
];

const recovery = {
  title: ["Disaster recovery: the cheapest strategy that is fast enough", "灾难恢复：够快且最便宜的策略"],
  intro: ["Set how much data and how much time you may lose.", "设定可以丢失多少数据、可以停机多久。"],
  lessons: ["resil-2"],
  start: { rpo: "1", rto: "1" },
  controls: () => [
    pick("rpo", ["RPO: data you may lose", "RPO：可丢失的数据"], [["0", ["Hours", "数小时"]], ["1", ["Minutes", "数分钟"]], ["3", ["Almost none", "几乎为零"]]]),
    pick("rto", ["RTO: time you may be down", "RTO：可停机的时间"], [["0", ["Most of a day", "大半天"]], ["1", ["An hour", "一小时"]], ["2", ["Some minutes", "几分钟"]], ["3", ["Almost none", "几乎为零"]]]),
  ],
  run(s) {
    const index = Math.max(Number(s.rpo), Number(s.rto));
    return { index, because: Number(s.rpo) === Number(s.rto) ? "both" : Number(s.rpo) > Number(s.rto) ? "rpo" : "rto" };
  },
  show(s, r, lang) {
    const why = { both: ["Both numbers ask for this level.", "两个指标都要求这个级别。"], rpo: ["The RPO decides: data must be copied often enough.", "由 RPO 决定：数据必须足够频繁地复制。"], rto: ["The RTO decides: enough must already be running.", "由 RTO 决定：必须有足够多的部分已在运行。"] }[r.because];
    return `<p class="answer">${escape(STRATEGIES[r.index].name[lang])}</p><p>${inline(why[lang])}</p><ul class="rungs">${STRATEGIES.map((x, i) => `<li class="${i === r.index ? "on" : i < r.index ? "slow" : ""}"><b>${escape(x.name[lang])}</b><span>${escape(x.runs[lang])}</span><span class="bar"><i data-width="${x.cost * 20}"></i></span><span class="small">${i < r.index ? ["Too slow", "太慢"][lang] : i > r.index ? ["Works, but costs more", "可行，但更贵"][lang] : ["Fast enough, lowest cost", "够快且成本最低"][lang]}</span></li>`).join("")}</ul>`;
  },
};

const queue = {
  title: ["SQS: visibility timeout and dead-letter queue", "SQS：可见性超时与死信队列"],
  intro: ["One message, several workers. What happens when the work takes longer than the timeout?", "一条消息，多个工作程序。处理时间超过可见性超时会怎样？"],
  lessons: ["decouple-1"],
  start: { work: 20, hidden: 30, max: 3, crash: "never" },
  controls: () => [
    range("work", ["Work takes", "处理耗时"], 5, 120, 5, " s"), range("hidden", ["Visibility timeout", "可见性超时"], 10, 120, 10, " s"), range("max", ["Receives before the dead-letter queue", "进入死信队列前的接收次数"], 1, 5, 1),
    pick("crash", ["The worker", "工作程序"], [["never", ["Works", "正常"]], ["first", ["Crashes the first time", "第一次崩溃"]], ["always", ["Crashes every time", "每次都崩溃"]]]),
  ],
  /** Another worker is always waiting, so a message that becomes visible is taken at once. */
  run(s) {
    const tries = [];
    let done = null;
    while (tries.length < s.max) {
      const from = tries.length * s.hidden;
      if (done !== null && done <= from) break;
      const crash = s.crash === "always" || (s.crash === "first" && tries.length === 0);
      const to = crash ? from + Math.min(s.work, s.hidden) / 2 : from + s.work;
      tries.push({ from, to, crash });
      if (!crash) done = done === null ? to : Math.min(done, to);
    }
    const last = tries.length * s.hidden;
    const dead = done === null || done > last ? last : null;
    return { tries, done: dead === null ? done : null, dead, twice: tries.filter((x) => !x.crash).length > 1 };
  },
  show(s, r, lang) {
    const end = Math.max(...r.tries.map((x) => x.to), r.dead ?? 0, r.tries.length * s.hidden);
    const x = (sec) => 8 + (sec / end) * 340;
    const rows = r.tries.map((v, i) => {
      const y = 12 + i * 40;
      return `<rect class="q-hidden" x="${x(v.from)}" y="${y}" width="${x(v.from + s.hidden) - x(v.from)}" height="26" rx="5"/><rect class="q-work ${v.crash ? "bad" : ""}" x="${x(v.from)}" y="${y + 6}" width="${x(v.to) - x(v.from)}" height="14" rx="4"/><text x="${x(v.from) + 5}" y="${y + 17}">${i + 1}${v.crash ? " ✕" : ""}</text>`;
    }).join("");
    const height = 12 + r.tries.length * 40 + 20;
    const text = r.dead !== null
      ? (s.crash === "always" ? ["The message can't be processed. After the last receive it moves to the dead-letter queue, where you can look at it.", "消息无法处理。最后一次接收后进入死信队列，供你检查。"] : ["The work is fine but too slow for the timeout. The message is received again and again and ends in the dead-letter queue.", "处理本身没问题，但相对超时太慢。消息被反复接收，最终进入死信队列。"])
      : r.twice ? [`Processed ${r.tries.filter((v) => !v.crash).length} times at once: the message became visible again while the first worker was still busy. Make the timeout longer than the work.`, `被同时处理 ${r.tries.filter((v) => !v.crash).length} 次：第一个工作程序还没完成，消息又变为可见。应让超时长于处理时间。`]
        : s.crash === "first" ? ["The crashed worker never deleted the message, so it came back after the timeout and another worker finished it. Nothing is lost.", "崩溃的工作程序没有删除消息，超时后消息重新出现，由另一个程序完成。没有丢失。"]
          : ["Processed once and deleted before the timeout ended.", "处理一次，并在超时结束前删除。"];
    return `${verdict(r.dead === null && !r.twice, text, lang)}<svg class="timeline" viewBox="0 0 356 ${height}" role="img" aria-label="${["Time line of the receives", "接收时间线"][lang]}">${rows}<text class="axis" x="8" y="${height - 4}">0 s</text><text class="axis" x="348" y="${height - 4}" text-anchor="end">${Math.round(end)} s</text></svg><p class="soft small">${["Light: hidden from other workers. Dark: work.", "浅色：对其他程序隐藏。深色：处理中。"][lang]}</p>`;
  },
};

const NEED = Array.from({ length: 24 }, (_, h) => (h >= 18 && h < 21 ? 14 : h >= 9 && h < 18 ? 9 : 4));
const PRICE = { commit: 0.5, spot: 0.3 };

const purchase = {
  title: ["Paying for EC2: find the cheapest mix", "EC2 付费：找出最便宜的组合"],
  intro: ["A shop needs 4 instances at night, 9 by day and 14 in the evening. Move the commitment until the cost is lowest.", "一家商店夜间需要 4 台实例，白天 9 台，晚间 14 台。移动承诺数量，直到成本最低。"],
  lessons: ["cost-1", "compute-1"],
  start: { commit: 14, extra: "demand" },
  controls: () => [range("commit", ["Instances covered by a Savings Plan", "Savings Plan 覆盖的实例数"], 0, 14, 1), pick("extra", ["The rest runs on", "其余使用"], [["demand", ["On-Demand", "按需"]], ["spot", ["Spot", "Spot"]]])],
  run(s) {
    const price = s.extra === "spot" ? PRICE.spot : 1;
    const cost = (commit) => commit * PRICE.commit * 24 + NEED.reduce((sum, n) => sum + Math.max(0, n - commit) * price, 0);
    const all = NEED.reduce((sum, n) => sum + n, 0);
    const best = Array.from({ length: 15 }, (_, i) => i).reduce((a, b) => (cost(b) < cost(a) ? b : a));
    return { percent: Math.round((cost(s.commit) / all) * 100), best, idle: NEED.reduce((sum, n) => sum + Math.max(0, s.commit - n), 0) };
  },
  show(s, r, lang) {
    const bars = NEED.map((n, h) => {
      const x = 8 + h * 14.2;
      const part = (from, to, name) => (to > from ? `<rect class="${name}" x="${x}" y="${126 - to * 8}" width="12" height="${(to - from) * 8}"/>` : "");
      return part(0, Math.min(n, s.commit), "p-commit") + part(n, s.commit, "p-idle") + part(s.commit, n, "p-extra");
    }).join("");
    const text = s.extra === "spot" ? ["Cheapest on paper, but AWS can take Spot back with two minutes' notice. That is fine for work that can restart, not for servers with customers on them.", "账面上最便宜，但 AWS 可提前两分钟收回 Spot。适合可重新开始的工作，不适合正在服务客户的服务器。"]
      : s.commit === r.best ? ["The lowest cost: commit to what runs all day and pay full price only for the peaks.", "成本最低：对全天运行的部分作出承诺，只为高峰支付全价。"]
        : s.commit > r.best ? [`You pay for ${r.idle} instance-hours a day that nobody uses.`, `每天为 ${r.idle} 个无人使用的实例小时付费。`]
          : ["Instances that run all day still pay the full price.", "全天运行的实例仍在支付全价。"];
    return `<p class="answer">${["Cost", "成本"][lang]}: ${r.percent}%</p><p class="soft small">${["of paying On-Demand for everything", "相对于全部按需付费"][lang]}</p><svg class="timeline" viewBox="0 0 356 144" role="img" aria-label="${["Instances needed per hour of the day", "一天中每小时所需实例数"][lang]}">${bars}<text class="axis" x="8" y="140">0:00</text><text class="axis" x="178" y="140" text-anchor="middle">12:00</text><text class="axis" x="348" y="140" text-anchor="end">24:00</text></svg><p class="small"><span class="key p-commit"></span>${["Savings Plan", "Savings Plan"][lang]} <span class="key p-idle"></span>${["paid, unused", "已付费未使用"][lang]} <span class="key p-extra"></span>${["the rest", "其余"][lang]}</p><p>${inline(text[lang])}</p><p class="soft small">${["Example prices: Savings Plan half of On-Demand, Spot 30%. Real discounts differ.", "示例价格：Savings Plan 为按需的一半，Spot 为 30%。实际折扣有所不同。"][lang]}</p>`;
  },
};

const transfer = {
  title: ["Moving data: is the network fast enough?", "迁移数据：网络够快吗？"],
  intro: ["Guess the number of days before you move a slider. 1 Gbps moves about 8 to 9 TB a day.", "移动滑块前先估算天数。1 Gbps 每天约传输 8 到 9 TB。"],
  lessons: ["edge-5", "edge-4"],
  start: { data: 100, line: "1000", days: 30 },
  controls: () => [range("data", ["Data", "数据量"], 5, 500, 5, " TB"), pick("line", ["Internet line", "网络带宽"], [["100", ["100 Mbps", "100 Mbps"]], ["500", ["500 Mbps", "500 Mbps"]], ["1000", ["1 Gbps", "1 Gbps"]], ["10000", ["10 Gbps", "10 Gbps"]]]), range("days", ["Deadline", "期限"], 1, 90, 1, ["days", "天"])],
  run(s) {
    const days = (s.data * 8e6) / (Number(s.line) * 0.8) / 86400;
    return { days, ok: days <= s.days };
  },
  show(s, r, lang) {
    const days = round(r.days);
    return `<p class="answer">${["About", "约"][lang]} ${days} ${["days", "天"][lang]}</p><p class="soft small">${s.data} TB × 8 ÷ (${Number(s.line) / 1000} Gbps × 80%)</p>${verdict(r.ok, r.ok ? ["In time over the network: AWS DataSync copies, checks and repeats only the changes.", "网络可以按时完成：AWS DataSync 负责复制、校验，并只重传变化部分。"] : ["Too slow for the deadline: use a physical route, such as AWS Data Transfer Terminal. Older exam questions expect Snowball Edge, which is closed to new customers. A new Direct Connect line can take weeks to install.", "无法按期完成：应使用物理方式，例如 AWS Data Transfer Terminal。旧考题的答案是 Snowball Edge，它已不对新客户开放。新装 Direct Connect 可能需要数周。"], lang)}`;
  },
};

export const SIMS = { packet, policy, scaling, storageClass, recovery, queue, purchase, transfer };

export const simsOf = (lesson) => Object.keys(SIMS).filter((name) => SIMS[name].lessons.includes(lesson));
