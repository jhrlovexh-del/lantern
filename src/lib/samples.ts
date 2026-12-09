import type { Lang } from './i18n';

export type SampleNotebook = {
  id: string;
  title: Record<Lang, string>;
  blurb: Record<Lang, string>;
  text: Record<Lang, string>;
};

export const SAMPLES: SampleNotebook[] = [
  {
    id: 'kestrel',
    title: { zh: '产品复盘', en: 'Product retro' },
    blurb: { zh: '18 条笔记，来自一个笔记应用团队', en: '18 notes from a note-taking app team' },
    text: {
      en: `Users say the quick capture flow is the best part of the product.
Analytics show most new users abandon the quick capture flow within ten seconds.
Quick capture is the only feature people mention unprompted in support tickets.
People rarely mention quick capture in interviews; they talk about search instead.
The new pricing page lifted trial signups by 18 percent in the first week.
The new pricing page had no measurable effect on trial signups after a month.
Our free tier is too generous, so teams never upgrade to the paid plan.
Our free tier is what gets teams in the door; tightening it would kill word of mouth.
Remote-first work has made our small team faster and more focused.
Remote-first work has slowed our small team down because context gets lost between calls.
We should ship smaller releases more often.
Big, careful releases are the only way we have kept quality high.
Search is the feature that retains power users.
Power users stay for the backlinks graph, not search.
Onboarding emails do not get opened by most new accounts.
A three-email onboarding sequence is what converts our best accounts.
We need to raise prices to fund a second engineer.
Raising prices would push our student users to the free alternatives.`,
      zh: `用户说快速记录是产品里最好用的部分。
数据显示大部分新用户在快速记录里十秒内就流失了。
快速记录是唯一被用户主动写进工单夸奖的功能。
访谈里没人主动提快速记录，他们谈的都是搜索。
新版定价页让第一周的试用注册涨了 18%。
新版定价页上线一个月后，对试用注册没有任何可测量的影响。
免费版太慷慨了，团队根本不会升级到付费版。
免费版是团队愿意走进来的原因，收紧它等于杀掉口碑。
远程办公让我们这个小团队更快、更专注。
远程办公让我们这个小团队变慢了，上下文总在会议之间丢失。
我们应该更小步、更频繁地发布。
大而谨慎的发布，是我们唯一保住质量的办法。
搜索才是留住重度用户的功能。
重度用户留下来是为了双链图谱，而不是搜索。
大部分新账号根本不会打开引导邮件。
三段式引导邮件才是转化最好客户的关键。
我们必须涨价，才能再招一个工程师。
涨价会把学生用户推到免费替代品那边去。`,
    },
  },
  {
    id: 'attention',
    title: { zh: '阅读笔记', en: 'Reading notes' },
    blurb: { zh: '16 条笔记，关于注意力、睡眠与专注', en: '16 notes on attention, sleep and focus' },
    text: {
      en: `Sleep debt accumulates and cannot be repaid in a single long night.
One long night of sleep can fully reset a week of mild sleep debt.
Deep work requires long, uninterrupted blocks of at least ninety minutes.
Short bursts of fifteen minutes are enough to make progress on hard problems.
Checking messages between tasks is the main source of lost focus.
The urge to check messages fades if you wait two minutes.
Caffeine improves alertness but reduces the quality of deep sleep.
Caffeine has no measurable effect on sleep quality for habitual users.
Walking without a podcast is when most of my useful ideas arrive.
Ideas arrive while scrolling, not while walking.
Notifications are the largest single cause of task switching.
Task switching is mostly driven by internal anxiety, not notifications.
Reading on paper leads to better retention than reading on a screen.
Screen reading is fine if the text is long-form and undistracted.
A daily review is the highest-leverage habit I have.
Daily reviews became a ritual that took more time than it saved.`,
      zh: `睡眠债会累积，靠一个长觉是还不清的。
睡一个很长的觉，就能把一周的轻度睡眠债全部清零。
深度工作需要至少九十分钟不被打断的完整时间块。
十五分钟的小段，也足够在难题上往前推一点。
在任务之间查看消息，是专注力流失的主要来源。
想查看消息的冲动，只要等两分钟就会退掉。
咖啡因能提高警觉度，但会拉低深度睡眠的质量。
对长期喝咖啡的人来说，咖啡因对睡眠质量没有可测量的影响。
不听播客的散步，是我大部分有用想法出现的时候。
想法是在刷手机的时候冒出来的，不是散步时。
通知是任务切换最大的单一原因。
任务切换主要来自内在焦虑，而不是通知。
读纸质书比读屏幕记得更牢。
只要文本够长、不被打断，屏幕阅读完全没问题。
每日回顾是我杠杆率最高的习惯。
每日回顾变成了一个仪式，花的时间比它省下的还多。`,
    },
  },
  {
    id: 'move',
    title: { zh: '换一座城市', en: 'Moving abroad' },
    blurb: { zh: '18 条笔记，关于搬去柏林', en: '18 notes about a move to Berlin' },
    text: {
      en: `Renting in Berlin is cheaper than in my current city.
Berlin rents have risen faster than my current city's in the last three years.
I want to move for the design community, not for the cost of living.
The design community in my current city is smaller but much closer.
Learning German is essential for feeling at home.
Most of my future colleagues work in English and never learn German.
Winter in Berlin will be hard for me.
I actually enjoy cold, dark evenings and get more work done in them.
Freelancing gives me the freedom to choose my own projects.
Freelancing means I spend a third of my time finding the next project.
The visa process is slow but predictable.
The visa process is the least predictable part of the whole plan.
I should keep my apartment here as a safety net.
Keeping the apartment would double my fixed costs and force me to earn more.
My family is supportive of the move.
My parents have not said what they really think about the move.
A one-year trial is the lowest-risk way to decide.
A one-year trial is long enough to lose my current clients.`,
      zh: `在柏林租房，比我现在这座城市便宜。
过去三年，柏林房租涨得比我这座城还快。
我搬过去是为了设计社群，不是为了生活成本。
我现在这座城市的设计社群更小，但离得近得多。
学好德语，才可能真的觉得那里是家。
我未来大部分同事都用英语工作，从没学过德语。
柏林的冬天对我来说会很难熬。
我其实喜欢又冷又黑的夜晚，那种晚上我效率更高。
自由职业让我可以挑自己想做的项目。
自由职业意味着三分之一的时间都在找下一个项目。
签证流程很慢，但可预测。
签证流程是整个计划里最不可预测的一环。
我应该把这里的房子留着，当安全网。
留着房子会让固定支出翻倍，逼我去赚更多钱。
家人支持我搬。
我父母并没有说他们真实的想法。
先试一年，是风险最低的决定方式。
一年足够长，长到我会丢掉现在的客户。`,
    },
  },
];

export const SAMPLE_BY_ID = new Map(SAMPLES.map((s) => [s.id, s]));
