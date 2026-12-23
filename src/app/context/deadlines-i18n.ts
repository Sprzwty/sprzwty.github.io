import type { GateCopy } from '../components/fitness/PasswordGate';
import type { Urgency } from '../lib/deadlines/insights';
import type { Status } from '../lib/deadlines/model';
import type { DurationParts } from '../lib/deadlines/time';

export interface DeadlineTranslations {
  title: string;
  subtitle: string;
  gate: GateCopy;
  wrongPasscode: string;
  notConfigured: string;
  sessionExpired: string;
  lock: string;
  add: string;
  refresh: string;
  synced: (time: string) => string;
  loading: string;
  loadFailed: string;
  saveFailed: string;
  views: { timeline: string; board: string; insights: string };
  duration: (d: DurationParts) => string;
  overdueBy: (duration: string) => string;
  dueNow: string;
  noDue: string;
  doneEarly: (duration: string) => string;
  doneLate: (duration: string) => string;
  done: string;
  uncategorized: string;
  allCategories: string;
  untitled: string;
  stats: { next: string; nothingNext: string; overdue: string; day: string; week: string; onTime: string; onTimeHint: (days: number) => string };
  timeline: { scale: string; day: string; week: string; month: string; now: string; earlier: string; later: string; empty: string; dragHint: string; holdHint: string };
  board: { groupBy: string; status: string; urgency: string; category: string; empty: string; dragHint: string; moveTo: string };
  status: Record<Status, string>;
  urgency: Record<Urgency, string>;
  insights: {
    atRisk: string; atRiskHint: string; atRiskEmpty: string; timeUsed: (percent: number) => string;
    workload: string; workloadHint: (days: number) => string; busiest: (day: string, n: number) => string; count: (n: number) => string;
    categories: string; category: string; open: string; overdue: string; next: string; onTime: string;
    early: (duration: string) => string; late: (duration: string) => string;
  };
  form: {
    create: string; edit: string; title: string; start: string; startTime: string; startHint: string; startAfterDue: string; due: string; status: string;
    category: string; categoryChoose: string; categorySearch: string; categoryNew: string; categoryCreate: (name: string) => string;
    pinned: string; notes: string; save: string; saving: string; cancel: string; delete: string; openInNotion: string; noComma: string;
    deleteTitle: string; deleteDesc: string;
  };
}

const duration = (day: (n: number) => string, hour: (n: number) => string, minute: (n: number) => string, separator: string) =>
  ({ days, hours, minutes }: DurationParts) =>
    [days > 0 && day(days), (days > 0 || hours > 0) && hour(hours), minute(minutes)].filter(Boolean).join(separator);

export const deadlinesEn: DeadlineTranslations = {
  title: 'Deadlines',
  subtitle: 'What is due, and exactly how long is left. Synced with Notion.',
  gate: {
    title: 'Deadlines',
    lockedDesc: 'This page needs a passcode. It unlocks the connection to Notion in this tab. On a shared computer, press Lock when you are done.',
    username: 'Username',
    password: 'Passcode',
    unlock: 'Unlock',
    unlocking: 'Unlocking…',
  },
  wrongPasscode: 'Wrong passcode.',
  notConfigured: 'The deadline board is not set up yet. See “截止日期看板” in docs/NOTION_SYNC.md.',
  sessionExpired: 'Notion no longer accepts this connection. Enter the passcode again.',
  lock: 'Lock',
  add: 'New deadline',
  refresh: 'Refresh',
  synced: (time) => `Synced ${time}`,
  loading: 'Loading from Notion…',
  loadFailed: 'Could not load from Notion.',
  saveFailed: 'Could not save to Notion.',
  views: { timeline: 'Timeline', board: 'Board', insights: 'Insights' },
  duration: duration((n) => `${n} ${n === 1 ? 'day' : 'days'}`, (n) => `${n} hr`, (n) => `${n} min`, ', '),
  overdueBy: (d) => `Overdue by ${d}`,
  dueNow: 'Due now',
  noDue: 'No due date',
  doneEarly: (d) => `Done ${d} early`,
  doneLate: (d) => `Done ${d} late`,
  done: 'Done',
  uncategorized: 'Uncategorized',
  allCategories: 'All',
  untitled: 'Untitled',
  stats: { next: 'Next deadline', nothingNext: 'Nothing coming up', overdue: 'Overdue', day: 'Next 24 hours', week: 'Next 7 days', onTime: 'Finished on time', onTimeHint: (days) => `last ${days} days` },
  timeline: { scale: 'Scale', day: 'Day', week: 'Week', month: 'Month', now: 'Now', earlier: 'Earlier', later: 'Later', empty: 'No open deadlines with a due date.', dragHint: 'Drag across the timeline to add an item for that period.', holdHint: 'Touch and hold, then drag to add an item for that period.' },
  board: { groupBy: 'Group by', status: 'Status', urgency: 'Time left', category: 'Category', empty: 'Nothing here', dragHint: 'Drag a card to another column to change it.', moveTo: 'Move to' },
  status: { todo: 'To do', doing: 'In progress', done: 'Done' },
  urgency: { overdue: 'Overdue', day: 'Next 24 hours', week: 'Next 7 days', later: 'Later', none: 'No due date' },
  insights: {
    atRisk: 'Running out of time', atRiskHint: 'Open items that have used at least 75% of their time.', atRiskEmpty: 'Nothing is running out of time.', timeUsed: (p) => `${p}% of time used`,
    workload: 'Workload', workloadHint: (days) => `Open deadlines per day, next ${days} days. One block is one deadline.`, busiest: (day, n) => `Busiest day: ${day}, ${n} due`, count: (n) => `${n} due`,
    categories: 'Categories', category: 'Category', open: 'Open', overdue: 'Overdue', next: 'Next due in', onTime: 'On time',
    early: (d) => `on average ${d} early`, late: (d) => `on average ${d} late`,
  },
  form: {
    create: 'New deadline', edit: 'Edit deadline', title: 'Title', start: 'Start day', startTime: 'Start', startHint: 'Without a start day, the bar begins when the item was added.', startAfterDue: 'The start must be before the due time.', due: 'Due', status: 'Status',
    category: 'Category', categoryChoose: 'Choose or create a category', categorySearch: 'Search or type a new name', categoryNew: 'Type a name to create a new category', categoryCreate: (name) => `Create “${name}”`,
    pinned: 'Pin to top', notes: 'Notes', save: 'Save', saving: 'Saving…', cancel: 'Cancel', delete: 'Delete', openInNotion: 'Open in Notion', noComma: 'Notion does not allow commas in category names.',
    deleteTitle: 'Delete this deadline?', deleteDesc: 'It moves to the Notion trash, where you can still restore it.',
  },
};

export const deadlinesZh: DeadlineTranslations = {
  title: '截止日期',
  subtitle: '哪些事快到期，还剩多少时间，精确到分钟。与 Notion 同步。',
  gate: {
    title: '截止日期',
    lockedDesc: '此页面需要口令。口令会在当前标签页中解锁与 Notion 的连接。在公用电脑上，用完请点「锁定」。',
    username: '用户名',
    password: '口令',
    unlock: '解锁',
    unlocking: '解锁中…',
  },
  wrongPasscode: '口令错误。',
  notConfigured: '截止日期看板尚未配置。请参阅 docs/NOTION_SYNC.md 中的「截止日期看板」。',
  sessionExpired: 'Notion 不再接受当前连接，请重新输入口令。',
  lock: '锁定',
  add: '新建',
  refresh: '刷新',
  synced: (time) => `${time} 已同步`,
  loading: '正在从 Notion 读取…',
  loadFailed: '无法从 Notion 读取。',
  saveFailed: '无法保存到 Notion。',
  views: { timeline: '时间线', board: '看板', insights: '洞察' },
  duration: duration((n) => `${n} 天`, (n) => `${n} 小时`, (n) => `${n} 分钟`, ' '),
  overdueBy: (d) => `已逾期 ${d}`,
  dueNow: '现在到期',
  noDue: '无截止时间',
  doneEarly: (d) => `提前 ${d}完成`,
  doneLate: (d) => `晚了 ${d}完成`,
  done: '已完成',
  uncategorized: '未分类',
  allCategories: '全部',
  untitled: '无标题',
  stats: { next: '下一个截止', nothingNext: '暂无即将到期的事项', overdue: '已逾期', day: '24 小时内', week: '7 天内', onTime: '按时完成', onTimeHint: (days) => `最近 ${days} 天` },
  timeline: { scale: '刻度', day: '日', week: '周', month: '月', now: '现在', earlier: '更早', later: '更晚', empty: '没有带截止时间的未完成事项。', dragHint: '在时间线上拖动选择一段时间，即可新建该时段的事项。', holdHint: '长按后拖动选择一段时间，即可新建该时段的事项。' },
  board: { groupBy: '分组', status: '状态', urgency: '剩余时间', category: '分类', empty: '暂无', dragHint: '把卡片拖到其他列即可修改。', moveTo: '移动到' },
  status: { todo: '待办', doing: '进行中', done: '已完成' },
  urgency: { overdue: '已逾期', day: '24 小时内', week: '7 天内', later: '更晚', none: '无截止时间' },
  insights: {
    atRisk: '时间紧迫', atRiskHint: '已用掉至少 75% 时间的未完成事项。', atRiskEmpty: '没有时间紧迫的事项。', timeUsed: (p) => `已用 ${p}% 的时间`,
    workload: '工作量', workloadHint: (days) => `未来 ${days} 天每天到期的事项，一格代表一项。`, busiest: (day, n) => `最忙的一天：${day}，${n} 项到期`, count: (n) => `${n} 项到期`,
    categories: '分类', category: '分类', open: '未完成', overdue: '逾期', next: '最近到期', onTime: '按时',
    early: (d) => `平均提前 ${d}`, late: (d) => `平均晚 ${d}`,
  },
  form: {
    create: '新建截止日期', edit: '编辑截止日期', title: '标题', start: '开始日期', startTime: '开始时间', startHint: '不填开始日期时，色条从添加该项目的时间开始。', startAfterDue: '开始时间必须早于截止时间。', due: '截止时间', status: '状态',
    category: '分类', categoryChoose: '选择或新建分类', categorySearch: '搜索，或输入新名称', categoryNew: '输入名称即可新建分类', categoryCreate: (name) => `新建“${name}”`,
    pinned: '置顶', notes: '备注', save: '保存', saving: '保存中…', cancel: '取消', delete: '删除', openInNotion: '在 Notion 中打开', noComma: 'Notion 的分类名称不能包含逗号。',
    deleteTitle: '删除这个截止日期？', deleteDesc: '它会移到 Notion 的回收站，之后仍可恢复。',
  },
};

export const deadlinesJa: DeadlineTranslations = {
  title: '締め切り',
  subtitle: '何がいつまでか、残り時間を分単位で表示します。Notion と同期しています。',
  gate: {
    title: '締め切り',
    lockedDesc: 'このページにはパスコードが必要です。入力すると、このタブから Notion に接続できます。共用のパソコンでは、使い終わったら「ロック」を押してください。',
    username: 'ユーザー名',
    password: 'パスコード',
    unlock: 'ロック解除',
    unlocking: '解除中…',
  },
  wrongPasscode: 'パスコードが違います。',
  notConfigured: '締め切りボードはまだ設定されていません。docs/NOTION_SYNC.md の「截止日期看板」を参照してください。',
  sessionExpired: 'Notion に接続できなくなりました。パスコードをもう一度入力してください。',
  lock: 'ロック',
  add: '新規作成',
  refresh: '更新',
  synced: (time) => `${time} に同期`,
  loading: 'Notion から読み込み中…',
  loadFailed: 'Notion から読み込めませんでした。',
  saveFailed: 'Notion に保存できませんでした。',
  views: { timeline: 'タイムライン', board: 'ボード', insights: '分析' },
  duration: duration((n) => `${n}日`, (n) => `${n}時間`, (n) => `${n}分`, ' '),
  overdueBy: (d) => `${d} 超過`,
  dueNow: 'ちょうど期限です',
  noDue: '期限なし',
  doneEarly: (d) => `期限の${d}前に完了`,
  doneLate: (d) => `期限から${d}遅れて完了`,
  done: '完了',
  uncategorized: '未分類',
  allCategories: 'すべて',
  untitled: '無題',
  stats: { next: '次の締め切り', nothingNext: '予定はありません', overdue: '期限切れ', day: '24時間以内', week: '7日以内', onTime: '期限内に完了', onTimeHint: (days) => `過去${days}日間` },
  timeline: { scale: '目盛り', day: '日', week: '週', month: '月', now: '現在', earlier: '前へ', later: '後へ', empty: '期限のある未完了の項目はありません。', dragHint: 'タイムライン上をドラッグすると、その期間の項目を作成できます。', holdHint: '長押ししてからドラッグすると、その期間の項目を作成できます。' },
  board: { groupBy: 'グループ', status: 'ステータス', urgency: '残り時間', category: 'カテゴリ', empty: 'なし', dragHint: 'カードを別の列にドラッグすると変更できます。', moveTo: '移動先' },
  status: { todo: '未着手', doing: '進行中', done: '完了' },
  urgency: { overdue: '期限切れ', day: '24時間以内', week: '7日以内', later: 'それ以降', none: '期限なし' },
  insights: {
    atRisk: '残り時間わずか', atRiskHint: '時間の75%以上を使った未完了の項目。', atRiskEmpty: '差し迫った項目はありません。', timeUsed: (p) => `時間の${p}%を使用`,
    workload: '作業量', workloadHint: (days) => `今後${days}日間の1日ごとの締め切り。1ブロックが1件です。`, busiest: (day, n) => `最も多い日：${day}（${n}件）`, count: (n) => `${n}件`,
    categories: 'カテゴリ', category: 'カテゴリ', open: '未完了', overdue: '期限切れ', next: '次の期限まで', onTime: '期限内',
    early: (d) => `平均 ${d} 早く完了`, late: (d) => `平均 ${d} 遅れて完了`,
  },
  form: {
    create: '締め切りを作成', edit: '締め切りを編集', title: 'タイトル', start: '開始日', startTime: '開始日時', startHint: '開始日がない場合、バーは項目を追加した時点から始まります。', startAfterDue: '開始は期限より前にしてください。', due: '期限', status: 'ステータス',
    category: 'カテゴリ', categoryChoose: 'カテゴリを選択または作成', categorySearch: '検索、または新しい名前を入力', categoryNew: '名前を入力すると新しいカテゴリを作成できます', categoryCreate: (name) => `「${name}」を作成`,
    pinned: '上に固定', notes: 'メモ', save: '保存', saving: '保存中…', cancel: 'キャンセル', delete: '削除', openInNotion: 'Notion で開く', noComma: 'Notion のカテゴリ名にカンマは使えません。',
    deleteTitle: 'この締め切りを削除しますか？', deleteDesc: 'Notion のゴミ箱に移動します。後から復元できます。',
  },
};
