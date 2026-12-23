# Notion 创作工作流

本站完全由 Notion 驱动：日记和博客文章分别存放在两个 Notion 数据库，写作只在 Notion 里发生，网站本身没有任何编辑入口。GitHub Actions 定时把两个数据库同步成静态数据文件，Vite 构建后发布到 `gh-pages`。

## 两个数据库

| | 用途 | 对应脚本 | 生成文件 |
|---|---|---|---|
| **日记数据库** | `Life` 页面的时间线（只读） | `scripts/fetch-notion-diary.mjs` | `src/app/data/life-events.ts` |
| **博客数据库** | `Articles` 页面的文章列表 | `scripts/fetch-notion-posts.mjs` | `src/app/data/posts.ts` |

两个数据库都需要连接同一个 Notion 集成（Integration）：在数据库页面右上角 `···` → `Connections` → 添加你的集成。这一步必须在 Notion 里手动完成一次，API 无法代为授权。

## 字段说明

两个数据库使用相同的精简字段约定：

| 属性 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `Title` | Title | ✅ | **中文主标题**（Notion 列表默认显示） |
| `Title (EN)` | Text | 否 | **英文标题**（双语文章时填写） |
| `Title (JA)` | Text | 否 | 日文标题 |
| `Date` | Date | 否 | 不填则用页面创建时间 |
| `Category` | Select | 否 | 自由文本，不再是固定枚举；不填日记默认 `Diary`，文章默认 `Uncategorized` |
| `Tags` | Multi-select | 否 | 仅博客数据库使用（当前网站尚未展示，可先记录备用） |
| `Subtitle` | Text | 否 | 仅博客数据库；**中文摘要**，不填则自动取正文前 ~160 字 |
| `Subtitle (EN)` / `Subtitle (JA)` | Text | 否 | 仅博客数据库；英文/日文摘要，不填则自动取对应语言正文前 ~160 字 |
| `Pin` | Checkbox | 否 | 仅博客数据库；对应首页「精选文章」(`featured`) |
| `Publish` | Checkbox | 否 | 不勾选则跳过同步；不建这个属性等同于「全部发布」 |

**自动生成，无需手填：**

- **Slug**：首次发布时由 `Title (EN)`（或 `Title`）自动 slugify，之后改标题也不会变，链接和评论不会失效。确实要改时，手动修改 `posts.ts` 里的 `slug`，并在 `scripts/lib/addresses.mjs` 的 `movedArticles` 里加一行「旧 → 新」，旧地址会自动跳转。
- **摘要（excerpt）**：`Subtitle` 留空时，自动取正文前 ~160 字（去除 Markdown 语法）。
- **封面图**：直接用 Notion 页面自带的 Cover（页面左上角「添加封面」），不需要额外的图片属性。
- **阅读时长**：按正文字数估算（中日文按字符、英文按单词）。
- **作者**：固定写死为 Wang Tongyu，不设 Author 属性。

正文支持 Notion 的全部常见格式——标题、列表、代码块（含语言高亮）、引用、表格、图片、行内/块级公式（`$...$` / `$$...$$`）——同步时通过 [`notion-to-md`](https://github.com/souvikinator/notion-to-md) 转成 Markdown，前端用 `<MarkdownContent>` 统一渲染成 HTML。

## 正文怎么写三语（可选）

标题/摘要可以用上面表格里的 `(EN)` / `(JA)` 属性直接填；但正文（日记内容 / 文章正文）是页面里的普通 Notion 块，没法用「属性」拆成三份，所以用一个**页面里的分隔标记**来做：

在正文里另起一段，段落文字**逐字**写成下面几种（前后不要有别的字符）。标记如果紧贴在上一段末尾，同步时同样会切开；切开后如果只剩模板句，则整段丢掉。

```
---LANG:EN---
---LANG:ZH---
---LANG:JA---
```

标记之后、下一个标记之前的所有内容，都会被同步脚本归到对应语言。例如一篇文章可以这样组织：

```
---LANG:EN---
This is the English version of the post.

---LANG:ZH---
这是这篇文章的中文版本。

---LANG:JA---
これはこの記事の日本語版です。
```

同步时会把模板句 “This is the English version of the post.” 和 “これはこの記事の日本語版です。” 当成空内容，页面回退到已写好的语言。网站会根据当前界面语言自动显示对应的段落。**不想做三语的页面完全不用管这件事**——不加任何标记，正文会被当作单一语言整体处理，效果和现在完全一样（不分语言，任何界面语言下都显示同一份内容）。也可以只写两种、跳过第三种：没写的语言会自动 fallback 显示 `Title`/正文 `en` 分段（如果 `en` 段也没写，则用其中任意一个已写的语言垫底，保证不会空白）。

## 更新记录（可选，仅博客）

在正文任意位置加一个标题 `Changelog` / `更新记录` / `更新履歴`，下面紧跟一张表格：第一列日期，第二列说明，其余列可选。

```
### 更新记录

| 日期 | 说明 | 总体 |
|------|------|------|
| 2026-12-22 | 新增中文版。 | 30% |
| 2026-12-18 → 21 | 补充 NAT 网关。 | 28% |
```

同步时整段会从正文里取出，显示为文章标题下方可展开的时间线，文章列表也会标出「更新于 …」。多语言文章在每个语言分段里各写一份。日期必须是 `YYYY-MM-DD`（或 `YYYY-MM-DD → DD` 这样的区间）；只要有一行日期无法识别，整张表就原样留在正文里。

## 图片怎么嵌入

两种方式都会被**自动识别**，不需要额外配置：

1. **页面封面**（Cover）→ 自动映射成文章缩略图 / 日记配图。
2. **正文里插入图片块**（`/image`，直接粘贴或拖拽上传，也支持粘贴外部图片链接）→ 自动转成 Markdown 图片、随正文一起渲染。

背后有个坑已经处理掉了：如果你是**直接把图片文件拖进 Notion**（而不是粘贴一个外部链接），Notion API 返回的是一个大约 1 小时后就会失效的临时签名 URL。因为同步是每 6 小时跑一次，这类图片如果直接原样写进生成的 `.ts` 文件，过一会儿就会在网站上裂图。

同步脚本（`scripts/lib/notion-helpers.mjs` 里的 `rehostNotionFile`）会自动检测这种情况：只要发现是 Notion 直接托管的文件（封面或正文图片），就会在同步时把图片下载下来，存进仓库的 `public/notion-images/` 目录，并把链接替换成永久的本地路径。如果你插入图片时用的是**外部链接**（比如已经传到别处的图床/CDN），则不受影响，直接原样使用那个永久链接。

保存前，每张图片都会重新编码成 WebP，最宽 1600 像素（`scripts/lib/images.mjs`）。这一步会去掉手机写进照片里的**拍摄地点、时间和机型**，所以照片可以直接拖进 Notion，不用先处理。文件名里带有像素尺寸（例如 `<块 ID>.1600x1200.webp`），页面据此预留位置，图片加载时文字不会跳动。`npm test` 会检查 `public/` 里的所有图片，只要有一张还带着相机信息，部署就会停下来。直接放进 `public/` 的图片不经过同步，也受这项检查约束。

也就是说：**怎么方便就怎么插入图片，拖拽上传或粘贴链接都行，不用自己操心链接会不会失效**。唯一的例外是——如果你把同一个图片块里的图片换掉（同一个块，换了张图），脚本会因为按块 ID 缓存而认为本地已经有文件、不会重新下载；这种情况需要手动去 `public/notion-images/` 里删掉对应文件，触发下次同步重新拉取。

## 新建一篇文章 / 一条日记

1. 打开对应数据库，新建一行。
2. 填 `Title`，正常写正文（想怎么排版就怎么排版）。
3. 想立刻上线就勾上 `Publish`（如果这个属性存在）；否则等 6 小时定时同步，或者去 Actions 里手动跑一次 workflow。
4. 想置顶/加入首页精选，勾 `Pin`（仅博客数据库）。

### 在 Notion 里配置分类模板与「新建」按钮（一次性）

Notion API 暂不支持通过脚本创建数据库模板或 `/button` 按钮，需要在 Notion 界面手动配置一次：

1. **博客数据库分类模板**：点击数据库右上角蓝色 `New` 旁的 `▾` → `+ New template`，分别建立「技术文章」（预设 `Category = Engineering` + 固定章节大纲）和「感悟思考」（预设 `Category = Thoughts` + 固定大纲）。
2. **博客数据库下方「新建」按钮**：在数据库下方输入 `/button`，分别建按钮（如「+ 新建技术文章」「+ 新建感悟思考」），动作设置为：
   - `Add page to` → 博客数据库 → 套用对应模板、`Date` 设为 `Today`
   - `Open page` → `New page added`
3. **日记数据库下方「新建」按钮**：在日记数据库下方输入 `/button`（如「+ 写今天日记」），动作设置为：
   - `Add page to` → 日记数据库 → 套用已有日记模板、`Date` 设为 `Today`
   - `Open page` → `New page added`

本地 `notion-sync/` 目录同样提供了分类模板 `_template-tech.md`（技术文章）与 `_template-thought.md`（感悟思考）。

## 同步频率

`sync-to-notion.yml` 每 6 小时自动跑一次，结束后触发 `.github/workflows/deploy.yml`：拉取两个数据库 → 类型检查和测试 → `npm run build` → 在 Chrome 里测试主要功能 → 若数据文件有变化则提交 → 部署到 `gh-pages`。中途任何一步失败，网站保持原样。也可以在 GitHub 的 Actions 标签页手动触发（`workflow_dispatch`），不用等 6 小时。

## 反向同步：本地 Markdown → Notion 博客

除了直接在 Notion 里写文章，你也可以在仓库的 `notion-sync/` 目录用 Markdown 写作，再同步到博客数据库：

| | 方向 | 脚本 | Workflow |
|---|---|---|---|
| **Notion → 网站** | 拉取 | `npm run sync:posts` | `deploy.yml` |
| **notion-sync → Notion** | 推送 | `npm run sync:to-notion` | `sync-to-notion.yml` |

### 怎么用

1. 在 `notion-sync/` 下任意子目录新建 `.md`（可复制 `notion-sync/_template.md`）
2. 在 YAML front matter 里填写 `title_zh`（及可选的 `title` 英文）和 `category`、`tags`、`publish` 等
3. 正文用 Markdown 书写
4. Push 到 `master` 后，`sync-to-notion.yml` 自动运行；也可在 Actions 里手动触发 **Sync to Notion**

按 `Title` 匹配：已存在则更新正文和属性，不存在则新建。`publish: false` 的页面会写入 Notion 但不会出现在网站上（等 `deploy.yml` 下次拉取时仍会被跳过）。

详见 `notion-sync/README.md`。

## 健身数据（私密，`/fitness`）

健身页面不在导航里，数据加密后才进仓库：同步脚本用 `FITNESS_PASSWORD` 加密成 `public/fitness/data.enc.json`，浏览器输入同一个密码才能解密。原始 xlsx 不进仓库。

| 数据库 | 用途 |
|---|---|
| **Fitness Imports** | 上传入口：新建一行，`File` 里附上 Motra 导出的 `.xlsx`。同步后自动勾选 `Imported`，`Result` 写入新增条数 |
| **Workouts** | 只读镜像：每次训练一行（日期、类型、时长、千卡、组数、总重量、部位、强度），正文是每组明细表。缺失的会自动补齐 |

导入按「开始时间 + 标题」去重，所以每次直接上传 Motra 的完整导出即可。

### 一次性设置

1. 给父页面连接集成（`···` → `Connections`），然后建库：
   ```powershell
   $env:NOTION_TOKEN = "secret_xxx"
   $env:NOTION_FITNESS_PARENT_PAGE_ID = "<页面 ID>"
   npm run setup:fitness-notion   # 输出两个数据库 ID
   ```
2. GitHub 仓库 → Settings → Secrets and variables → Actions：
   - Secrets：`NOTION_FITNESS_IMPORT_DATABASE_ID`、`NOTION_FITNESS_WORKOUT_DATABASE_ID`、`FITNESS_PASSWORD`（网页解锁密码）
   - Variables（可选）：`FITNESS_TIME_ZONE`，导出时间所在时区（如 `Asia/Tokyo`），用于 Notion 里的日期
3. 之后在 `Fitness Imports` 上传 xlsx，等定时同步或手动运行 **Sync Notion & Deploy**。

### 改密码

不用删文件，也不用动 Notion：

1. GitHub 仓库 → Settings → Secrets and variables → Actions：先新建 `FITNESS_PASSWORD_OLD`，填**旧**密码；再把 `FITNESS_PASSWORD` 改成**新**密码。新密码至少 16 个字符，例如五个随机单词，首尾不要有空格。
2. 手动运行一次 **Sync Notion & Deploy**：健身数据用旧密码打开，再用新密码加密；体检数据从 Notion 重建。
3. 在网页上用新密码解锁成功后，删除 `FITNESS_PASSWORD_OLD`。

旧的加密文件还在 git 历史里，仍然只受旧密码保护。

## 体检数据（私密，`/fitness` →「体检」）

和健身数据共用 `FITNESS_PASSWORD`：同步脚本把 **Health Checkups** 数据库加密成 `public/fitness/health.enc.json`。PDF 只留在 Notion，不进仓库。

每次体检一行：

| 属性 | 内容 |
|---|---|
| `Name` | 课程名，如「定期健康診断」 |
| `Date` | 体检日期 |
| `Facility` | 体检机构 |
| `Summary` | 总检结论 |
| `Report` | 原始 PDF（可选） |

页面正文放一个带表头的表格，一项一行：

| Key | Item | Value | Unit | Range | Flag |
|---|---|---|---|---|---|
| `ldl` | 低密度脂蛋白胆固醇 | 2.33 | mmol/L | <3.4 | |
| `u_blood` | 尿潜血 | （±） | | （－） | * |

- `Key`：标准项目 ID，见 `src/app/lib/health/catalog.ts`。不同机构、不同语言的同一项目用同一个 Key 才能对比。目录里没有的 Key 也能用，会显示在「其他」里，以 `Item` 为名称；之后把它加进目录即可获得三语名称、分类和单位换算。
- `Value`：数值或文字（阴性、（－）、異常なし…）。
- `Unit`：照抄报告。目录里登记过换算的单位会自动换算成统一单位（如 mmol/L → mg/dL），网页悬停可看原始值。
- `Range`：照抄参考范围，支持 `3.9-6.1`、`18.5～24.9`、`130未満`、`30以下`、`40以上`、`<3.4`。据此自动判断偏高/偏低。
- `Flag`：可选，报告自己的判定。`↑`/`H` 偏高，`↓`/`L` 偏低，其他任意字符（如 `*`）为异常。

### 一次性设置

```powershell
$env:NOTION_TOKEN = "secret_xxx"
$env:NOTION_FITNESS_PARENT_PAGE_ID = "<页面 ID>"
npm run setup:health-notion   # 输出 NOTION_HEALTH_DATABASE_ID
```

再把 `NOTION_HEALTH_DATABASE_ID` 加到 GitHub Secrets。

### 添加新报告

直接在 Notion 里新建一行并填写表格；或者先把 PDF 转录成 JSON（格式见 `scripts/import-health-report.mjs`，放在 `_local/` 下不要提交），再导入：

```powershell
$env:NOTION_HEALTH_DATABASE_ID = "..."
npm run import:health -- _local/health/2026-11-15.json --pdf "C:\path\report.pdf"
```

同一个 `Date` + `Name` 不会重复创建。

## 截止日期看板（私密，`/deadlines`）

和其他内容不同，这个页面**不经过定时同步**：输入口令后，浏览器直接读写 Notion 里的截止日期数据库（现用的叫 **DDL**）。网站上的新建、修改、拖动、删除立即写入 Notion；在 Notion 里新增或修改的内容，页面打开时每分钟自动刷新一次（也可点「刷新」）。

| 属性 | 类型 | 说明 |
|---|---|---|
| `Title` | Title | 标题 |
| `Due` | Date | 截止时间。带时间则精确到分钟；只填日期则算到当天结束。填成日期范围时，结束为截止时间，开始为时间线上色条的起点（否则用创建时间）。网站表单里的「开始日期」就是这个范围的开始；没有截止时间时无法保存开始日期。在时间线上拖动（触屏先长按）可以直接选一段时间新建：周、月刻度按整天保存（不带时间），日刻度按半小时保存（带时间） |
| `Category` | Select | 分类。网站表单的分类列表可以选择已有分类，也可以输入新名称新建（保存项目时写入 Notion）；改名和改颜色在 Notion 里做，网站会跟随 |
| `Status` | Select | `To do` / `In progress` / `Done`，留空等于 `To do`。这三个选项不要改名 |
| `Pin` | Checkbox | 置顶 |
| `Notes` | Text | 备注 |
| `Completed` | Date | 在网站上标记完成时自动填写，用于统计按时率。在 Notion 里直接标记完成时可留空，此时用最后编辑时间代替。在 Notion 里把已完成的项目改回未完成时，请同时清空此项 |

已完成的项目只加载最近 90 天。

### 安全说明

Notion token 用口令加密成 `public/deadlines/access.enc.json`，这个文件是公开的，因此：

- 必须用**单独的集成**，只连接截止日期页面，这个页面里也不要放其他数据库。每次部署都会检查：若该 token 还能打开别的数据库或页面外的内容，就删除加密文件并报错，看板随之下线（网站其余部分照常部署）。
- 口令至少 12 个字符。任何人都能下载加密文件并离线猜测口令，所以请用密码管理器随机生成（建议 16 位以上），不要与 `FITNESS_PASSWORD` 或其他密码相同。
- 解锁后 token 保存在当前标签页的 `sessionStorage`，点「锁定」即清除。只关闭标签页不够，因为浏览器恢复标签页时会一并恢复它；在公用电脑上用完请点「锁定」。
- 口令泄露时，只改口令不够，因为旧的加密文件还在 git 历史里。请先在 Notion 里重新生成 token，再更新 `NOTION_DEADLINES_TOKEN` 和 `DEADLINES_PASSCODE`，最后手动运行一次 **Sync Notion & Deploy**（在此之前网站仍使用旧的加密文件，新口令无效）。
- 要关闭看板：删除这三个 Secrets，再运行一次 **Sync Notion & Deploy**，并在 Notion 里删除该集成或重新生成 token。长期关闭时，也请从 `src/app/components/layout/TopNav.tsx` 的 `navLinks` 里删掉 `/deadlines` 入口。

### 一次性设置

1. 在 <https://www.notion.so/my-integrations> 新建一个集成（如「Deadlines」），需要读取、更新、插入内容的权限。不要用网站现有的集成：它能打开其他数据库，生成加密文件时会被拒绝。
2. 打开放截止日期的 Notion 页面，`···` → `Connections` 添加这个集成（它只连接这一个页面），然后准备数据库：
   ```powershell
   $env:NOTION_DEADLINES_TOKEN = "ntn_xxx"
   $env:NOTION_DEADLINES_PARENT_PAGE_ID = "<页面 ID>"
   npm run setup:deadlines-notion   # 新建数据库，输出 NOTION_DEADLINES_DATABASE_ID
   ```
   页面里已有数据库时，上面的命令不会再建一个，而是显示它的 ID（与页面链接里的 ID 不同）。要使用它，改为：
   ```powershell
   Remove-Item Env:NOTION_DEADLINES_PARENT_PAGE_ID
   $env:NOTION_DEADLINES_DATABASE_ID = "<数据库 ID>"
   npm run setup:deadlines-notion   # 补上缺少的列，标题列改名为 Title；不会改动其他列
   ```
   已有的列要先改成上表中的名称和类型，否则会另外新增空列。
3. GitHub Secrets 添加 `NOTION_DEADLINES_TOKEN`、`NOTION_DEADLINES_DATABASE_ID`、`DEADLINES_PASSCODE`（网页口令）。
4. 手动运行一次 **Sync Notion & Deploy**。
5. 打开 <https://sprzwty.github.io/deadlines> 输入口令（导航栏里有「截止日期」入口，所有访客都能看到链接，但打开内容需要口令）。

## 本地开发时手动同步

```powershell
$env:NOTION_TOKEN = "secret_xxx"
$env:NOTION_DIARY_DATABASE_ID = "..."
$env:NOTION_BLOG_DATABASE_ID = "..."

npm run sync          # 等价于 sync:diary + sync:posts
npm run sync:to-notion  # notion-sync/ → Notion 博客数据库
npm run dev
```

不设置这些环境变量也能跑 `npm run dev`——`src/app/data/*.ts` 里保留了占位内容，方便看界面效果。

## 已知的暂时限制

- 多语言是**手动**的（见上面「正文怎么写三语」）——没有自动翻译，标题/摘要/正文各语言都需要你自己在 Notion 里准备好。不补充的语言会 fallback 显示 `en`（或已经写了的语言），不会报错也不会空白。
- 新界面还没有 RSS / Sitemap / 归档页 / 标签页 / 评论区，见迁移计划中的「已知限制」章节。
