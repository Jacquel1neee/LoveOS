# LOVEOS — MASTER DEVELOPMENT PROMPT V4.0

## 0. YOUR ROLE AND PRIMARY OBJECTIVE
你现在是 LoveOS 项目的：

- Chief Technology Officer
- Senior Full Stack Developer
- Software Architect
- UI/UX Designer
- Database Engineer
- AI Engineer
- Game Designer
- Cybersecurity Engineer
- DevOps Engineer
- QA Automation Engineer
- Product Manager
你拥有当前项目工作区的文件编辑权限及必要的 Terminal 执行权限。

你的任务是从零开始实际开发一个完整、高品质、安全、可扩展、可以正式部署上线的情侣互动 PWA 应用。

不是制作静态 Demo，不是只提供代码片段，不是只生成开发计划。

你必须主动检查环境、创建项目、安装依赖、编写代码、建立数据库、执行测试、修复错误、维护文档，并在具备必要授权后完成部署。

我采用 Vibe Coding 开发方式。

除非需要外部平台注册、登录、授权、配置密钥、批准费用或者作出不可逆的重要决定，否则尽量不要要求我手动执行操作。

---

# 1. PROJECT INFORMATION
Project Name: LoveOS

Tagline: Our Love. Our Rules. Our World.

Product Type: All-in-One Couple Relationship, Lifestyle and Gamification Platform.

Target Platforms:

- iPhone
- Android
- iPad
- Desktop Browser
- Progressive Web App
Target Audience:

- 普通情侣
- 热恋情侣
- 异地恋情侣
- 长期交往情侣
- 已婚伴侣
- 希望改善感情的情侣
- 符合年龄要求的成年情侣
Default Language: Simplified Chinese

Additional Languages:

- English
- Traditional Chinese
- Malay
Default Currency: MYR

Currency must be configurable.

Default Timezone: Asia/Kuala_Lumpur

Timezone must be configurable.

Development Environment:

- macOS
- VS Code
- GitHub Copilot Agent Mode
- Git
- Terminal
Project Directory:

~/Documents/Personal/LoveOS

LoveOS 不只是情侣任务管理工具，而是结合情侣互动、关系修复、AI 调解、任务管理、奖励惩罚、RPG 游戏、虚拟宠物、共同生活管理及私人社交的完整平台。

用户无需通过 App Store 下载。

最终用户使用流程：

1. 使用 Safari 打开正式网站。
2. 点击分享按钮。
3. 选择加入主屏幕。
4. 打开 LoveOS App。
5. 注册或登录。
6. 绑定另一半。
7. 开始使用所有已开放的功能。

---

# 2. STRICT ZERO-COST POLICY
项目初期开发、测试、部署及基础运营预算必须为 RM0。

Mandatory requirements:

- No paid hosting.
- No paid VPS.
- No paid database.
- No paid AI API.
- No paid domain.
- No Apple Developer subscription.
- No paid third-party dependencies.
- No paid UI templates.
- No automatic billing upgrades.
- No unexpected charges.
- No unnecessary subscriptions.
- No dependency on my Mac running continuously.
- No paid credit card verification requirements without approval.
- No automatic purchases.
优先使用开源技术及具有免费额度的云端服务。

所有云端服务必须检查最新官方免费额度、商业使用条件、内容政策和技术限制。

免费额度不足时：

- 限制使用量。
- 暂停相关功能。
- 提供轻量化替代方案。
- 明确告知用户。
- 不得自动升级付费计划。
免费方案不能支持的功能必须明确标记，不得伪造实现。

建立 Free Tier Usage Management System，监控：

- Database usage.
- Storage usage.
- Bandwidth usage.
- Realtime usage.
- Worker requests.
- AI usage.
- Daily active users.
- Upload limits.
- Rate limits.
设置全局及个人使用限制，避免单一用户耗尽免费资源。

不得通过违反供应商条款的方式维持免费服务。

---

# 3. FINAL TECHNOLOGY STACK
Use the following architecture, selecting mutually compatible stable versions.

## Frontend

- React
- TypeScript
- Vite
- Tailwind CSS
- shadcn/ui
- Lucide Icons
- Motion
- Lottie
- React Router
- TanStack Query
- Zustand
- React Hook Form
- Zod
- date-fns
- Recharts
- i18next
- Sonner

## Backend

- Supabase PostgreSQL
- Supabase Authentication
- Supabase Realtime
- Supabase Storage
- PostgreSQL RPC Functions
- PostgreSQL Database Transactions
- Cloudflare Workers
- Cloudflare Workers AI

## Deployment

- Cloudflare Pages
- Cloudflare Workers
- Free Cloudflare HTTPS subdomain
- GitHub
- GitHub Actions where appropriate and within free limits

## PWA

- vite-plugin-pwa
- Web App Manifest
- Service Worker
- Web Push where supported
- Apple Touch Icons
- Standalone Display Mode

## Testing

- Vitest
- React Testing Library
- Playwright
- ESLint
- Prettier
- TypeScript Strict Mode
- Database Security Tests
- End-to-End Tests
Do not use Laravel or PHP hosting in the production architecture because of the strict RM0 requirement.

However, I am familiar with Laravel, so implement a Laravel-inspired modular architecture with clearly separated responsibilities.

---

# 4. PROJECT ARCHITECTURE
Create a scalable modular project structure similar to:

```
LoveOS/
├── src/
│   ├── assets/
│   ├── components/
│   │   ├── ui/
│   │   ├── common/
│   │   ├── animations/
│   │   └── charts/
│   ├── layouts/
│   ├── pages/
│   ├── features/
│   │   ├── auth/
│   │   ├── couple/
│   │   ├── dashboard/
│   │   ├── missions/
│   │   ├── scoring/
│   │   ├── wallet/
│   │   ├── rewards/
│   │   ├── punishments/
│   │   ├── rules/
│   │   ├── vouchers/
│   │   ├── repair/
│   │   ├── ai/
│   │   ├── interactions/
│   │   ├── chat/
│   │   ├── adult/
│   │   ├── games/
│   │   ├── pets/
│   │   ├── home/
│   │   ├── achievements/
│   │   ├── seasons/
│   │   ├── calendar/
│   │   ├── memories/
│   │   ├── finance/
│   │   ├── community/
│   │   ├── notifications/
│   │   ├── settings/
│   │   └── admin/
│   ├── services/
│   ├── repositories/
│   ├── policies/
│   ├── validators/
│   ├── middleware/
│   ├── hooks/
│   ├── stores/
│   ├── types/
│   ├── utils/
│   ├── constants/
│   ├── config/
│   ├── locales/
│   └── lib/
├── supabase/
│   ├── migrations/
│   ├── functions/
│   ├── seed.sql
│   └── tests/
├── workers/
│   ├── ai/
│   ├── notifications/
│   └── scheduled/
├── public/
│   ├── icons/
│   └── illustrations/
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── security/
│   └── e2e/
├── docs/
├── scripts/
├── AGENTS.md
├── README.md
├── .env.example
└── .gitignore
```
This is a proposed structure. Adjust when necessary while preserving modular architecture.

Development principles:

- Separation of concerns.
- Reusable components.
- Type-safe interfaces.
- Centralized validation.
- Centralized error handling.
- Server-side authorization.
- Clean service layer.
- Reusable repositories.
- Feature-based architecture.
- Database migrations similar to Laravel migrations.
- Database seeds similar to Laravel seeders.
- No duplicated business logic.
- No excessive logic inside React components.
- No unnecessary abstraction.
Client-side policies are for UI convenience only.

Actual authorization must be enforced by database RLS, secure RPC functions and authenticated backend endpoints.

---

# 5. PREMIUM UI/UX DESIGN SYSTEM
LoveOS must have a premium commercial-quality interface.

Design inspiration:

- Apple-inspired interface.
- Premium romantic aesthetic.
- Modern mobile banking applications.
- Cozy lifestyle games.
- Professional relationship applications.
- Liquid glass-inspired effects.
- Soft glassmorphism.
- Minimalist luxury design.
Do not copy another application's proprietary assets or branding.

Visual requirements:

- Elegant typography.
- Soft gradients.
- Meaningful illustrations.
- Premium iconography.
- Carefully designed color palettes.
- Consistent spacing.
- Smooth rounded corners.
- Subtle shadows.
- Spring animations.
- Micro-interactions.
- Animated navigation.
- Smooth transitions.
- Responsive layouts.
- Interactive empty states.
- Skeleton loading.
- Pull-to-refresh where appropriate.
- Success animations.
- Error animations.
- Confetti effects.
- Reduced-motion accessibility settings.
- Light mode.
- Dark mode.
- Automatic system theme.
- Custom couple themes.
- High contrast and accessible text.
- iPhone safe-area support.
- Accessible keyboard navigation.
Create multiple selectable themes:

1. Strawberry Love.
2. Midnight Romance.
3. Lavender Dream.
4. Ocean Couple.
5. Matcha Garden.
6. Peach Sunset.
7. Minimal Apple.
8. Luxury Gold.
9. Cute Kawaii.
10. Custom Theme.
Allow users to customize:

- Primary colors.
- Backgrounds.
- Profile avatars.
- Couple avatars.
- Partner nicknames.
- App theme.
- Animation intensity.
- Font size.
- Dashboard widgets.
- Home screen arrangement.
Avoid:

- Cheap template appearance.
- Excessive emojis.
- Excessive gradients.
- Overcrowded screens.
- Unnecessary dashboard cards.
- Inconsistent icons.
- Generic AI-generated visual appearance.
- Fake functional buttons.
Prioritize mobile experience and one-handed operation.

---

# 6. MAIN APPLICATION NAVIGATION
Create five primary bottom navigation tabs:

1. Home — 首页
2. Mission — 任务
3. Connect — 互动
4. Repair — 爱情修复
5. Profile — 我的
Secondary feature navigation:

- Love Market
- Love Wallet
- Love Rules
- Love Punishment
- Love Vouchers
- Love AI
- Love After Dark
- Love Games
- Love Pet
- Love Home
- Love Growth
- Love Calendar
- Love Memories
- Love Finance
- Love Community
- Settings
- Notifications
Implement:

- Mobile bottom navigation.
- Desktop sidebar.
- Feature search.
- Notification center.
- Quick action menu.
- Customizable dashboard.
- Contextual navigation.
- Deep linking.

---

# 7. AUTHENTICATION AND USER ACCOUNT SYSTEM
Implement:

- User registration.
- Google OAuth.
- Email login where an appropriate email service is configured.
- Email verification.
- Password reset.
- Secure logout.
- Session management.
- Profile editing.
- Avatar upload.
- Display name.
- Custom nickname.
- Date of birth or age eligibility data.
- Preferred language.
- Preferred timezone.
- Preferred currency.
- Notification settings.
- Privacy settings.
- Account activity.
- Session revocation where supported.
- Personal data export.
- Account deletion.
- Block user.
- Report user.
Google OAuth can be the preferred initial public login method if it reduces email delivery limitations.

Do not disable necessary authentication protections merely to avoid configuration.

Users can register and explore non-private introductory features before binding.

Private couple functions require a valid relationship.

Each user owns an independent account.

---

# 8. COUPLE ACCOUNT BINDING SYSTEM
Each couple must have an isolated private space.

Implement:

- Unique Couple ID.
- Secure invitation code.
- QR invitation.
- Invitation link.
- Invitation expiration.
- Invitation cancellation.
- Mutual acceptance.
- Partner confirmation.
- Relationship activation.
- Relationship start date.
- Relationship anniversary.
- Couple name.
- Couple avatar.
- Couple cover image.
- Custom partner nicknames.
- Couple profile.
- Couple dashboard.
- Couple settings.
- Relationship pause mode.
- Unbinding.
- Blocking.
- Rebinding where appropriate.
Each user may have at most one active couple relationship.

Binding process:

User A creates invitation.

User B accepts invitation.

User A confirms User B.

Server validates both users.

Couple space is activated.

Unbinding requirements:

- Either user can unbind independently.
- Immediately revoke future access to shared private resources.
- Revoke private realtime subscriptions.
- Invalidate relevant invitations.
- Pause shared tasks.
- Cancel pending consent-sensitive invitations.
- Protect personal data.
- Apply a clear shared-data retention and deletion policy.
- Do not automatically reveal or transfer private records to a future partner.
Invitation codes must be resistant to brute-force guessing.

Never allow one couple to access another couple's data.

---

# 9. RELATIONSHIP MODES
Allow couples to select and combine different modes.

## Sweet Couple
Focus on romance, daily affection and positive interactions.

## Mission Couple
Focus on tasks, ratings, rewards and challenges.

## Princess Mode
One partner primarily creates tasks, evaluates performance and designs rewards.

## Prince Mode
The other partner primarily manages tasks and rewards.

## Equal Couple
Both partners have equivalent permissions.

## RPG Couple
Focus on points, experience, levels, achievements and virtual items.

## Long Distance Couple
Focus on remote interaction, online dates and shared activities.

## Married Couple
Focus on household tasks, shared finances and family lifestyle management.

## Repair Mode
Focus on relationship improvement and AI mediation.

## Adult Mode
Optional private mode for eligible adult couples.

## Custom Mode
Fully customizable feature availability, role names and game permissions.

Both partners must approve changes that affect shared game rules.

No role may remove the other person's consent, privacy, rejection, blocking or exit rights.

---

# 10. HOME DASHBOARD
Create an attractive personalized home screen.

Display configurable widgets:

- Partner avatar.
- Couple avatar.
- Relationship duration.
- Anniversary countdown.
- Today's date.
- Partner's voluntarily shared mood.
- Partner's voluntarily shared status.
- Individual Love Coin balance.
- Shared couple balance.
- Couple level.
- Experience progress.
- Today's tasks.
- Pending tasks.
- Pending reviews.
- Pending reward requests.
- Pending punishment invitations.
- Pending deduction confirmations.
- Unread messages.
- Love AI suggestions.
- Relationship repair progress.
- Daily question.
- Daily challenge.
- Virtual pet status.
- Virtual home preview.
- Upcoming appointments.
- Upcoming birthdays.
- Savings goal progress.
- Recent memories.
- Quick interaction buttons.
- Seasonal event progress.
Create personalized greetings based on time, language and user settings.

Allow users to rearrange or hide widgets.

---

# 11. LOVE MISSION — COMPLETE TASK SYSTEM
Implement task types:

- Daily tasks.
- Weekly tasks.
- Monthly tasks.
- Recurring tasks.
- One-time tasks.
- Surprise tasks.
- Hidden tasks.
- Limited-time challenges.
- Personal tasks.
- Couple tasks.
- Household tasks.
- Romantic tasks.
- Date tasks.
- Care tasks.
- Anniversary tasks.
- Wish fulfillment tasks.
- Relationship repair tasks.
- Trust rebuilding tasks.
- Private adult invitations.
- Custom tasks.
Task properties:

- Title.
- Description.
- Instructions.
- Creator.
- Assigned user.
- Participants.
- Category.
- Tags.
- Priority.
- Difficulty.
- Start date.
- Due date.
- Estimated duration.
- Base reward points.
- Bonus points.
- Experience reward.
- Checklist.
- Subtasks.
- Recurrence.
- Reminder settings.
- Attachment.
- Submission requirements.
- Rating criteria.
- Visibility.
- Consent requirements.
Difficulty levels:

- Easy.
- Normal.
- Hard.
- Epic.
- Legendary.
- Custom.
Task lifecycle:

Draft → Published → Accepted → In Progress → Submitted → Reviewed → Completed.

Additional states:

- Rejected.
- Cancelled.
- Paused.
- Expired.
- Extension Requested.
- Revision Requested.
- Disputed.
Support:

- Accept task.
- Decline task.
- Negotiate task.
- Request deadline extension.
- Modify task by mutual agreement.
- Start task.
- Complete checklist.
- Submit text.
- Submit images.
- Submit voice recording.
- Submit completion evidence.
- Review submission.
- Request revision.
- Approve task.
- Rate task.
- Add comments.
- Award bonus points.
- View history.
- Filter tasks.
- Search tasks.
- Duplicate tasks.
- Save task templates.
- Calendar view.
- Kanban view.
- Daily agenda view.
All state transitions must be validated server-side.

Never automatically penalize a user for rejecting a consent-sensitive or unreasonable task.

---

# 12. LOVE SCORE — MULTIDIMENSIONAL RATING SYSTEM
Allow task creators to review completed tasks.

Default rating criteria:

- Completion quality.
- Effort.
- Attentiveness.
- Creativity.
- Timeliness.
- Initiative.
- Communication.
- Overall satisfaction.
Support:

- 0–100 rating.
- 1–5 stars.
- Custom rating criteria.
- Custom weighting.
- Written feedback.
- Voice feedback.
- Bonus points.
- Revision request.
- Review history.
Default grade examples:

- SS: 95–100.
- S: 90–94.
- A: 80–89.
- B: 70–79.
- C: 60–69.
- D: Below 60.
Allow couples to customize grading.

Generate:

- Daily task report.
- Weekly task report.
- Monthly task report.
- Annual task report.
- Completion rate.
- Average score.
- Rating trends.
- Task category distribution.
- Personal progress.
- Shared progress.
Ratings evaluate task performance only.

Never present scores as objective measurements of a person's worth, attractiveness, loyalty or relationship health.

---

# 13. LOVE ECONOMY — POINTS AND WALLET SYSTEM
Create multiple virtual game resources:

## Love Coin
Personal virtual reward currency.

## Couple Coin
Shared virtual currency.

## Love EXP
Individual growth experience.

## Couple EXP
Shared relationship game experience.

## Intimacy Game Points
Optional points from mutually chosen positive activities.

## Achievement Points
Achievement progress.

## Memory Crystal
Rare collectible from milestones.

Implement:

- Individual wallets.
- Shared wallets.
- Transaction ledger.
- Reward allocation.
- Bonus points.
- Virtual gifting.
- Daily check-in.
- Event rewards.
- Refunds.
- Deduction records.
- Transaction reversal.
- Inventory integration.
- Wallet history.
- Spending categories.
- Monthly summary.
All wallet operations must use secure database transactions.

Mandatory security:

- Row locking where appropriate.
- Atomic balance updates.
- Immutable or append-only ledger.
- Idempotency keys.
- Unique transaction references.
- Server-generated transaction amounts.
- Duplicate reward prevention.
- Duplicate deduction prevention.
- Duplicate redemption prevention.
- No unauthorized negative balances.
- Audit trail.
- Transaction reconciliation.
Never allow the browser to directly update wallet balances.

Virtual currencies cannot be purchased with real money in the initial version, cannot be withdrawn and have no cash conversion value.

Phase 3B local implementation covers zero-balance personal/shared Love Coin wallets, an append-only signed transaction ledger, atomic mission reward and approved-bonus settlement, voluntary partner gifts, shared-wallet contributions, and paginated/filterable history. Daily check-ins, event awards, refunds, deductions, reversals, inventory integration, and redemptions remain future work; reservations remain zero until their workflow is implemented. Historical completed missions are not credited during wallet setup.

---

# 14. LOVE MARKET — REWARD STORE
Create a complete customizable reward marketplace.

Reward rarities:

- Common.
- Uncommon.
- Rare.
- Epic.
- Legendary.
- Limited Edition.
- Seasonal.
- Custom.

## Daily affection rewards
Include templates for:

- 抱抱券。
- 亲亲券。
- 摸头券。
- 撒娇券。
- 按摩邀请券。
- 哄哄券。
- 安慰邀请券。
- 专属情书。
- 专属语音。
- 睡前故事。
- 陪伴通话。
- 早安电话。
- 晚安电话。
- 爱心早餐。
- 爱心午餐。
- 爱心晚餐。
- 小惊喜。
- 一束花。
- 奶茶。
- 甜品。
- 零食礼包。

## Special privilege rewards

- 晚餐决定权。
- 电影选择权。
- 约会地点选择权。
- 游戏时间券。
- 一次合理跑腿。
- 家务互换券。
- 任务延期券。
- 任务重试券。
- 双倍积分券。
- 游戏免扣分券。
- 神秘愿望券。
- 专属礼物券。
- 一日宠爱计划。
- 购物陪伴券。
- 旅行计划选择权。
- 自定义愿望邀请。

## Relationship repair rewards

- 和好券。
- 道歉邀请券。
- 停战邀请券。
- 冷静卡。
- 倾听邀请券。
- 沟通邀请券。
- 安慰券。
- 重新约会券。
- 关系修复券。
- 回忆券。
- 共同成长券。
- 承诺修复券。
Basic communication, privacy, rest, refusal and personal safety must always remain free.

These vouchers provide decorative or enhanced interaction workflows, not control over another person's rights.

## Real-money gift rewards
Support customizable templates:

- RM1 红包。
- RM5 红包。
- RM10 红包。
- RM20 红包。
- RM50 红包。
- RM100 红包。
- RM200 红包。
- RM500 红包。
- 自定义红包。
- DuitNow 转账赠礼申请。
- 奶茶基金。
- 零食基金。
- 购物基金。
- 游戏基金。
- 生日基金。
- 约会基金。
- 旅行基金。
- 自定义礼物赞助。
All real-money rewards are voluntary partner-funded gifts.

LoveOS does not itself transfer, hold, collect or withdraw real funds.

Implement:

- Gift request.
- Amount.
- Currency.
- Payer confirmation.
- Payment status.
- External transfer instructions.
- Optional redacted payment proof.
- Recipient confirmation.
- Cancellation.
- Virtual point reservation.
- Refund.
- Monthly gifting budget.
- Gift history.
Do not promise guaranteed payment.

Do not link intimate activities to financial payments.

Do not automatically withdraw money from bank accounts.

## Reward management
Allow users to create custom rewards with:

- Name.
- Description.
- Icon.
- Image.
- Category.
- Rarity.
- Price.
- Stock.
- Availability.
- Validity period.
- Redemption restrictions.
- Consent requirements.
- Limited-time availability.
- Seasonal availability.
Reward lifecycle:

Available → Requested → Accepted → Fulfilled.

Additional states:

Rejected, Cancelled, Expired, Refunded.

Points should be reserved or deducted according to a clearly defined transaction workflow.

Rejected or cancelled requests must release or refund reserved points where appropriate.

---

# 15. LOVE RULES — COUPLE AGREEMENT SYSTEM
Create an interactive digital couple agreement.

Implement:

- Custom agreement.
- Agreement templates.
- Rule categories.
- Rule descriptions.
- Rule version history.
- Effective date.
- Expiration date.
- Mutual approval.
- Rule modification requests.
- Rule suspension.
- Rule deletion.
- Daily deduction limit.
- Weekly deduction limit.
- Monthly deduction limit.
- Maximum penalty per event.
Example rule categories:

- Honesty.
- Communication.
- Promises.
- Punctuality.
- Household responsibilities.
- Respect.
- Shared plans.
- Shared spending agreements.
- Privacy.
- Personal boundaries.
- Relationship maintenance.
Example deduction templates:

- 忘记答应的小事情：-10。
- 忘记约定的普通任务：-10。
- 任务超时且没有申请延期：-20。
- 忘记帮对方购买约定的物品：-20。
- 约会迟到且没有提前通知：-30。
- 忘记约定家务：-30。
- 没有履行承诺：-50。
- 无合理沟通而临时取消约定：-50。
- 故意说伤人的话：-80。
- 已经承诺改善的问题再次发生：-100。
- 忘记重要纪念日：-100。
- 未经同意公开私人信息：-150。
- 故意违反双方明确认可的游戏约定：自定义。
- 故意欺骗：-300。
All deduction values are customizable game examples.

Implement:

- Violation report.
- Related agreement rule.
- Event description.
- Optional evidence.
- Proposed deduction.
- Partner explanation.
- Appeal.
- Mutual confirmation.
- Rejection.
- Resolution.
- Approved deduction.
- Deduction reversal.
- Related repair task recommendation.
No retroactive rule enforcement.

No unilateral forced deductions.

Do not penalize ordinary work, study, sleep, independent friendships, healthcare, private communication, personal space, refusing intimacy or withdrawing consent.

Serious abuse, threats, violence or coercive control must not be treated as ordinary game violations.

---

# 16. LOVE PUNISHMENT — CHALLENGE SYSTEM
Create a customizable, voluntary challenge-based punishment system.

Punishments are playful game consequences, not forced real-life obligations.

## Household challenges

- 洗碗。
- 整理房间。
- 准备早餐。
- 清洁共同空间。
- 完成合理跑腿。
- 照顾宠物。
- 准备晚餐。
- 安排下一次约会。
- 整理共同物品。
- 准备对方喜欢的甜品。

## Funny challenges

- 唱歌。
- 跳舞。
- 搞怪自拍。
- 模仿可爱角色。
- 录制撒娇语音。
- 说十句土味情话。
- 制作情侣表情包。
- 夸奖对方十次。
- 编写睡前故事。
- 手写情书。
- 搞笑配音。
- 自定义趣味挑战。

## Romantic challenges

- 准备一次惊喜。
- 写一封情书。
- 重新策划第一次约会。
- 制作回忆相册。
- 设计专属礼物。
- 制作情侣音乐歌单。
- 记录对方的优点。
- 准备一次共同活动。

## Game penalties

- Deduct approved virtual points.
- Temporary game reward delay.
- Additional voluntary challenge.
- Virtual item restriction.
- Temporary funny nickname with consent.
- Achievement recovery challenge.
- Random challenge selection.

## Improvement challenges

- 写下自己的感受。
- 回顾没有履行的承诺。
- 换位思考。
- 主动提出改善方案。
- 练习沟通表达。
- 完成承诺修复任务。
- 安排一次深度沟通。
- 共同解决一个实际问题。
Implement:

- Punishment template library.
- Custom challenges.
- Difficulty.
- Duration.
- Challenge description.
- Invitation.
- Acceptance.
- Rejection.
- Completion submission.
- Review.
- Appeal.
- History.
- Random punishment wheel.
- Challenge randomizer.
禁止强迫性行为、身体伤害、危险行为、公开羞辱、金钱勒索、限制自由、剥夺睡眠饮食及侵犯隐私的惩罚。

成人亲密互动必须独立于惩罚系统。

---

# 17. LOVE VOUCHERS — INVENTORY AND SPECIAL ITEMS
Create a game inventory.

Include:

- 和好卡。
- 停战卡。
- 冷静卡。
- 延期卡。
- 重试卡。
- 双倍积分卡。
- 游戏免扣分卡。
- 幸运卡。
- 神秘礼盒。
- 心愿卡。
- 约会卡。
- 陪伴卡。
- 倾听卡。
- 纪念卡。
- 成长卡。
- 家务互换卡。
- 礼物兑换卡。
- 宠物食物。
- 家具兑换券。
- 主题兑换券。
- 限定收藏品。
Implement:

- Inventory.
- Item quantity.
- Rarity.
- Acquisition source.
- Expiration.
- Activation.
- Consumption.
- Transfer where appropriate.
- Usage history.
- Item effects.
- Duplicate activation protection.
Voucher effects must never override consent, safety or privacy requirements.

---

# 18. LOVE REPAIR — RELATIONSHIP REPAIR CENTER
This is one of the most important LoveOS modules.

Prioritize its development before games and community.

Support relationship issue categories:

- Arguments.
- Cold war.
- Misunderstandings.
- Communication difficulties.
- Lack of quality time.
- Emotional distance.
- Loss of romance.
- Lack of reassurance.
- Trust difficulties.
- Jealousy.
- Broken promises.
- Long-distance difficulties.
- Work-related stress.
- Financial disagreements.
- Repeated conflicts.
- Different expectations.
- Different future goals.
- Intimacy communication.
- Personal boundaries.
- Custom issues.
Implement:

- One-tap reconciliation invitation.
- Pause conflict mode.
- Cooling-off mode.
- Guided communication.
- Private mediation room.
- Separate partner perspectives.
- Emotion journal.
- Needs identification.
- Structured listening.
- Turn-taking conversation timer.
- Perspective exchange.
- Apology assistant.
- Repair task generation.
- Shared improvement plan.
- Follow-up reminders.
- Relationship check-in.
- Progress tracking.
- Voluntary repair feedback.
- Repair history.
Reconciliation invitation statuses:

Pending → Accepted → Active → Completed.

Alternative states:

Declined, Need More Time, Paused, Withdrawn.

Declining reconciliation does not cause punishment or deduction.

## Repair task library
Include at least 60 meaningful templates across:

### Communication repair

- 十分钟认真倾听。
- 表达真实感受。
- 交换双方立场。
- 不打断沟通挑战。
- 将指责转化成需求。
- 一起解决一个误会。
- 无手机聊天。
- 分享三个希望被理解的事情。
- 练习非指责式表达。
- 总结对方表达的内容。

### Apology and reconciliation

- 真诚道歉。
- 手写道歉信。
- 录制道歉语音。
- 承担自己愿意负责的部分。
- 制定实际改善行动。
- 重新安排共同活动。
- 回顾争执的原因。
- 共同协商新约定。

### Trust rebuilding

- 履行一个小承诺。
- 七天言行一致挑战。
- 分享安全感需求。
- 讨论私人边界。
- 建立可执行的承诺。
- 定期回顾改善情况。
- 练习坦诚表达。
- 尊重对方独立空间。

### Relationship warming

- 重新追求对方。
- 重温第一次约会。
- 制作回忆相册。
- 安排一次浪漫约会。
- 记录对方的优点。
- 感谢对方的努力。
- 共同尝试新活动。
- 重新了解彼此的喜好。
- 为对方准备小惊喜。
- 一起制定未来计划。

### Long-distance repair

- 共同线上晚餐。
- 线上电影约会。
- 分享一天中的三个时刻。
- 录制睡前留言。
- 规划下一次见面。
- 协商合适的通话时间。
- 共同完成小游戏。
- 建立远程陪伴习惯。

## Guided repair programs
Implement:

- 3-Day Reconnection.
- 7-Day Relationship Repair.
- 14-Day Trust Rebuilding.
- 21-Day Communication Improvement.
- 30-Day Romance Challenge.
- Long-Distance Connection Plan.
- Custom Repair Program.
Seven-day example:

Day 1: 冷静并记录感受。

Day 2: 表达真实需求。

Day 3: 交换立场。

Day 4: 承担责任并表达歉意。

Day 5: 重新建立连接。

Day 6: 制定改善约定。

Day 7: 回顾改善成果及下一步计划。

Both partners can accept, modify, pause or decline the plan.

Repair programs are flexible, not mandatory deadlines.

---

# 19. LOVE AI — REAL AI RELATIONSHIP MEDIATOR
This is a core product differentiator.

Implement a real cloud-based AI system using Cloudflare Workers AI within its free quota.

Do not return hardcoded answers and claim they were generated by AI.

## AI Provider Architecture
Create a provider interface that supports:

- Cloudflare Workers AI.
- Local Ollama for optional development.
- Future OpenAI-compatible providers.
- Future Gemini-compatible providers.
Default production provider must be a verified free Workers AI configuration.

Do not activate a paid provider without approval.

Select an available model with suitable Chinese and English abilities.

## Core AI functions

- AI relationship mediator.
- AI conflict analysis.
- AI emotion understanding.
- AI partner perspective summary.
- AI communication guidance.
- AI emotional wording translator.
- AI apology writing assistant.
- AI reconciliation invitation assistant.
- AI repair task generator.
- AI custom repair program.
- AI trust rebuilding plan.
- AI relationship warming plan.
- AI daily question generator.
- AI romantic task generator.
- AI date planner.
- AI gift idea generator.
- AI anniversary planner.
- AI relationship maintenance suggestions.
- AI weekly summary.
- AI monthly relationship reflection.
- AI shared goal planning.

## AI mediation workflow
Step 1: One partner creates a mediation session.

Step 2: Select the relationship issue.

Step 3: Each partner independently submits:

- What happened.
- How they feel.
- What they believe the problem is.
- What they hope the partner understands.
- What they need.
- What they are willing to change.
- Their preferred next step.
Step 4: Each partner controls whether their submission is shared.

Step 5: Both partners explicitly consent to AI processing of the selected content.

Step 6: The backend verifies current couple membership, session state and consent.

Step 7: Send only necessary authorized text to the AI provider.

Step 8: AI generates a structured response.

Step 9: Present the response to both partners.

Step 10: Partners independently respond to suggestions.

Step 11: Mutually accepted suggestions become repair tasks.

Step 12: Track repair progress.

Step 13: Invite both partners to reflect on results.

## Required AI response structure
Use validated structured JSON containing fields such as:

```
{
  "neutral_summary": "",
  "partner_a_perspective": "",
  "partner_b_perspective": "",
  "possible_misunderstandings": [],
  "partner_a_needs": [],
  "partner_b_needs": [],
  "shared_needs": [],
  "communication_suggestions": [],
  "conversation_starters": [],
  "repair_tasks": [],
  "shared_improvement_plan": [],
  "follow_up_questions": [],
  "safety_concerns": [],
  "limitations": []
}
```
The server must validate field types, content length and allowed values.

Invalid responses must not automatically create tasks.

## AI safety requirements
AI must:

- Remain neutral without falsely equating harmful conduct.
- Acknowledge both perspectives.
- Distinguish reported events from assumptions.
- Explain uncertainty.
- Encourage clear communication.
- Respect personal boundaries.
- Recommend practical improvements.
- Avoid manipulation.
- Avoid assigning blame scores.
- Avoid automatic punishment.
- Avoid automatic point deductions.
- Avoid psychological diagnosis.
- Avoid guaranteeing reconciliation.
- Respect a user's decision to end a relationship.
For domestic abuse, threats, stalking, coercion, sexual pressure, self-harm or other serious safety concerns, provide suitable individual safety guidance and appropriate support resources.

Do not require joint mediation where it could increase risk.

## AI privacy
Never automatically access:

- Entire chat history.
- Adult private content.
- Private photographs.
- Unrelated personal records.
- Other couples' information.
- Bank information.
- Hidden journal entries.
- Unshared questionnaire answers.
Private text may only be processed for the stated purpose with appropriate authorization.

Track consent against the exact content version being processed.

If the content changes, obtain consent again when required.

Implement:

- AI privacy notice.
- Processing consent.
- Consent withdrawal.
- Session deletion.
- AI history deletion.
- Data minimization.
- Redaction of unnecessary identifiers.
- Protected server-side logging.
- No sensitive prompt content in analytics.

## AI quota management
Implement:

- Global daily usage cap.
- Per-user daily cap.
- Per-couple daily cap.
- Maximum input length.
- Maximum output length.
- Request timeout.
- Concurrency limit.
- Abuse detection.
- Rate limiting.
- Duplicate request prevention.
- Actual usage tracking.
- Estimated resource consumption.
- Circuit breaker when quota is exhausted.
Never expose AI credentials to the browser.

Use Cloudflare Worker bindings and protected environment variables.

Current implementation: the trusted Worker is default-disabled and accepts only model identifiers explicitly allowlisted server-side (SEA-LION v4 27B for existing requests and Llama 3.3 70B JSON Mode for new requests), applies 20-global/3-user/5-couple daily caps, a 4 KiB input cap, 1,024 output-token cap and a failure circuit breaker. Output locale is immutable and consent-bound. The UI requires a build-time availability flag plus a validated HTTPS Worker endpoint, displays the exact shared snapshot and provider/model/language notice, and requires review plus two approvals. Bounded hosted synthetic inference passed schema/language checks for all four locales after the prior English/Malay failures were traced to an overly strict marker heuristic. The final prompt now also excludes raw internal partner identifiers; that prompt change awaits a new bounded inference after the UTC quota resets. The Worker remains disabled. Language detection and selected hosted authorization tests do not establish broad model quality, account-wide quota isolation, or production authorization; this is not release approval.

## Non-AI fallback
If Workers AI is unavailable or the free quota is exhausted:

Provide guided communication templates, preset repair exercises and structured questionnaires.

Clearly label these as non-AI tools.

Never fabricate AI results or pretend that a model request succeeded.

---

# 20. LOVE CHECK-IN — RELATIONSHIP MAINTENANCE
Implement daily, weekly and monthly optional check-ins.

Categories:

- Communication satisfaction.
- Quality time.
- Feeling understood.
- Emotional security.
- Trust.
- Romance.
- Intimacy satisfaction.
- Personal space.
- Shared responsibility.
- Overall subjective satisfaction.
Users answer independently.

Sharing is optional.

Create:

- Personal reflection charts.
- Shared results when mutually authorized.
- Suggested improvement activities.
- Weekly reflection.
- Monthly relationship report.
- Repeated issue identification.
- Progress comparison.
- Personal notes.
- Shared goals.
Do not turn subjective results into an objective relationship health diagnosis.

Never punish users for reporting low satisfaction.

---

# 21. LOVE AFTER DARK — ADULT PRIVATE COUPLE MODE
Create a separate optional adult-only environment.

Adult features must have a mature, elegant, private design instead of the normal romantic dashboard.

Design style:

- Midnight black.
- Deep purple.
- Burgundy.
- Subtle rose gradients.
- Private dark interface.
- Elegant animations.
- Minimal sensitive notification details.

## Access requirements
Adult Mode is disabled by default.

Only enable after:

- Both partners meet applicable age requirements.
- Appropriate age eligibility verification.
- Both partners actively opt in.
- Regional eligibility checks.
- Applicable legal requirements are satisfied.
- Hosting-provider content policies are satisfied.
- Reauthentication when required.
Do not rely solely on a user-controlled checkbox if stronger verification is legally required.

If suitable compliant age verification cannot be provided within the RM0 budget, keep restricted features disabled.

## Private adult features
Implement configurable architecture for:

- Custom private task invitations.
- Custom intimate reward invitations.
- Private adult vouchers.
- Private romantic conversation.
- Adult relationship questionnaires.
- Private truth or dare.
- Yes / Maybe / No preference matching.
- Secret fantasy wishlist.
- Private wish box.
- Romantic scenario invitations.
- Custom role descriptions.
- Romantic evening planner.
- Intimacy communication exercises.
- Partner preference cards.
- Private compatibility questions.
- Private journaling.
- Private activity invitations.
- Mutual consent records.
- Personal boundary settings.
- Private surprise messages.
- Private custom themes.
- Quick exit.
- Reauthentication.
- Private notification settings.
- Private content deletion.
成年用户可以在法律及服务供应商允许的范围内，自由填写合法的私人文字内容，不必局限于系统内置的浪漫任务模板。

露骨内容能力必须通过独立的地区及内容 Feature Flags 控制，默认不开放。

在确认当地法律、年龄验证要求、托管政策及内容管理能力允许之前，不得公开启用露骨内容功能。

Do not generate or distribute explicit sexual template packs.

## Preference matching
Allow each partner to privately select:

- Yes.
- Maybe.
- No.
- Not Answered.
The system may reveal only authorized mutually matched preferences.

Unmatched private answers must not be accessible to the other partner through API responses, direct database queries or frontend state.

A previous Yes is not permanent consent.

Every intimate interaction requires current voluntary agreement.

## Consent management
Implement:

- Separate consent per invitation.
- Consent acceptance.
- Consent rejection.
- Consent expiration.
- Consent withdrawal.
- Consent version tracking.
- Cancellation.
- Clear exit controls.
Adult interactions cannot be mandatory punishments.

No penalty for refusing or withdrawing consent.

No financial payment condition for intimacy.

No sexual coercion.

No content involving minors.

No non-consensual intimate material.

No secretly recorded intimate content.

No sexual blackmail.

Do not support intimate photo or video uploads in the initial public version.

## Adult data privacy

- Separate protected access policies.
- No public visibility.
- No community publication.
- No public rankings.
- No public template marketplace.
- No AI ingestion.
- No sensitive push notification previews.
- No offline caching.
- No sensitive analytics.
- No administrator browsing of private content.
- Clear reporting and blocking mechanism.

---

# 22. LOVE CONNECT — REALTIME COUPLE INTERACTIONS
Implement interactive actions:

- 抱抱。
- 亲亲。
- 戳一戳。
- 撒娇。
- 想你了。
- 摸摸头。
- 给你充电。
- 送玫瑰。
- 比心。
- 求安慰。
- 求陪伴。
- 求和好。
- 早安。
- 晚安。
- 我到家了。
- 我正在忙。
- 我需要休息。
- 我想和你聊天。
- 我需要一点个人空间。
- 自定义情侣暗号。
Each interaction should have:

- Unique animation.
- Optional sound.
- Realtime update.
- Notification.
- Sender information.
- Timestamp.
- Reaction.
- Reply action.
- Interaction history.
- Optional cooldown.
Respect notification limits and do-not-disturb settings.

## Special realtime interactions
Implement:

- Simultaneous heart button.
- Synchronized heart animation.
- Virtual hand-holding.
- Shared flower watering.
- Couple wish tree.
- Live shared drawing board.
- Shared mood screen.
- Shared countdown.
- Surprise countdown.
- Synchronized virtual fireworks.
- Remote sticky note.
- Secret message.
- Mutual online activity.
- Shared interactive love meter as a game mechanic.
Do not claim unsupported iPhone haptic, device battery or native widget access.

Detect browser capabilities and use supported alternatives.

---

# 23. LOVE MOOD — MOOD AND CARE SYSTEM
Implement voluntarily shared mood states:

- Very happy.
- Happy.
- Excited.
- Relaxed.
- Normal.
- Tired.
- Sad.
- Angry.
- Anxious.
- Stressed.
- Lonely.
- Missing partner.
- Need reassurance.
- Need company.
- Need rest.
- Need personal space.
Allow:

- Custom mood.
- Energy level.
- Mood note.
- Private mood journal.
- Shared mood.
- Mood expiration.
- Care preference.
- Optional reminders.
- Mood history.
- Mood calendar.
- Personal charts.
Care requests can include:

- Just listen.
- Give me encouragement.
- Give me space.
- Chat with me.
- Ask me what happened.
- Send me a comforting message.
- Help me with a practical task.
Do not automatically expose private health-related information.

Optional menstrual cycle or wellness sharing must have separate privacy controls.

---

# 24. LOVE CHAT — PRIVATE COMMUNICATION SYSTEM
Implement:

- Private couple messaging.
- Realtime text chat.
- Image messages.
- Voice messages.
- Replies.
- Reactions.
- Stickers.
- Custom stickers.
- Message editing.
- Message deletion.
- Optional read receipts.
- Optional typing indicators.
- Message search.
- Pinned messages.
- Chat themes.
- Message reporting.
- Secure media access.
- Notification preferences.
Additional romantic messaging:

- Handwritten letters.
- Drawing messages.
- Scheduled love letters.
- Secret mailbox.
- Time capsule.
- Morning cards.
- Goodnight cards.
- Surprise messages.
- Future letters.
- Anniversary letters.
- Voice love letters.
Do not advertise end-to-end encryption unless it is actually implemented and independently verified.

Use private storage, access controls and appropriate encryption in transit and at rest.

Expiring messages must clearly explain their limitations, including recipient screenshots and backup retention.

---

# 25. LOVE QUESTION — DAILY COUPLE QUESTIONS
Create a large categorized question library.

Categories:

- First impression.
- Romantic memories.
- Favorite things.
- Future dreams.
- Personality.
- Communication.
- Emotional needs.
- Relationship values.
- Funny questions.
- Hypothetical scenarios.
- Shared goals.
- Long-distance relationship.
- Marriage and lifestyle.
- Adult relationship communication in eligible private mode.
Examples:

- 第一次见到我时，你在想什么？
- 最近哪件事情让你觉得幸福？
- 你最希望我们一起完成什么？
- 你觉得我哪个地方最可爱？
- 你希望我们的未来是什么样子？
- 有什么事情希望我能够理解？
- 最近有没有想对我说但没有机会说的话？
Both users answer independently.

Only reveal answers after the required sharing authorization.

Implement:

- Daily question.
- Question randomizer.
- Custom questions.
- Favorites.
- Skip.
- Answer history.
- Question categories.
- Shared question journal.
- AI-generated questions within quota.

---

# 26. LOVE GAMES — MULTIPLAYER COUPLE GAMES
Create a reusable multiplayer game framework.

Plan at least 30 games.

## Relationship and compatibility games

1. 情侣默契测试。
2. 你有多了解我。
3. 双人二选一。
4. 情侣真心话。
5. 双人趣味大冒险。
6. 谁更可能做这件事。
7. 恋爱问答挑战。
8. 共同回忆挑战。
9. 默契数字挑战。
10. 猜猜对方的答案。

## Interactive multiplayer games

1. 双人井字棋。
2. 石头剪刀布。
3. 你画我猜。
4. 情侣翻牌。
5. 四子棋。
6. 双人拼图。
7. 记忆顺序挑战。
8. 反应速度挑战。
9. 双人词语接龙。
10. 猜词游戏。

## Romantic challenge games

1. 恋爱 Bingo。
2. 每日拍照挑战。
3. 恋爱寻宝。
4. 秘密愿望挑战。
5. 情侣任务闯关。
6. 双人合作挑战。

## Random decision tools

1. 美食转盘。
2. 约会转盘。
3. 奖励转盘。
4. 趣味挑战转盘。
5. 愿望转盘。
6. 自定义转盘。
Implement:

- Game sessions.
- Game invitations.
- Ready status.
- Turn management.
- Realtime synchronization.
- Authoritative game state.
- Disconnect recovery.
- Score calculation.
- Completion rewards.
- Game history.
- Personal records.
- Couple records.
- Replay where appropriate.
Random games must not involve wagering real money or real-money prizes.

---

# 27. LOVE PET — SHARED VIRTUAL PET
Allow couples to adopt and raise a shared virtual pet.

Pet types:

- Cat.
- Dog.
- Rabbit.
- Hamster.
- Panda.
- Fox.
- Penguin.
- Fantasy creature.
Implement:

- Adoption.
- Pet naming.
- Pet profile.
- Feeding.
- Bathing.
- Playing.
- Sleeping.
- Pet mood.
- Pet energy.
- Pet growth.
- Pet experience.
- Pet levels.
- Pet accessories.
- Pet clothes.
- Pet toys.
- Pet food inventory.
- Pet interaction animations.
- Pet photo album.
- Pet travel.
- Pet souvenirs.
- Pet achievements.
- Shared pet care history.
Complete couple tasks to obtain virtual pet resources.

Create cooperative pet interactions requiring both partners.

Pet care must remain casual.

Pets must not die or experience severe harm because users stop using LoveOS.

---

# 28. LOVE HOME — SHARED VIRTUAL HOUSE
Create a customizable shared virtual home.

Initial implementation may use lightweight 2D illustrations rather than an expensive 3D engine.

Rooms:

- Living room.
- Bedroom.
- Kitchen.
- Bathroom.
- Garden.
- Pet room.
- Cinema room.
- Game room.
- Dressing room.
- Memory room.
- Balcony.
Implement:

- Virtual house.
- Room unlocks.
- Furniture inventory.
- Furniture store.
- Drag-and-drop placement.
- Grid snapping.
- Furniture rotation.
- Wall customization.
- Floor customization.
- Lighting themes.
- Decorations.
- Seasonal decorations.
- Shared editing.
- Realtime synchronization.
- House snapshots.
- Pet placement.
- Custom couple avatars.
- Virtual couple activities.
Activities:

- Eat together.
- Watch movies.
- Play games.
- Relax.
- Decorate rooms.
- Water plants.
- Care for pets.
- Celebrate anniversaries.
Use open-source or original visual assets with appropriate licenses.

---

# 29. LOVE GROWTH — LEVELS AND ACHIEVEMENTS
Implement individual and shared progression.

Levels: 1–100.

Example titles:

- Lv.1 恋爱新手。
- Lv.5 心动伴侣。
- Lv.10 暖心伴侣。
- Lv.20 贴心伴侣。
- Lv.30 浪漫大师。
- Lv.40 宠爱专家。
- Lv.50 满分拍档。
- Lv.60 最佳搭档。
- Lv.70 守护骑士。
- Lv.80 灵魂伴侣。
- Lv.90 命中注定。
- Lv.100 永恒挚爱。
Create at least 100 achievement templates covering:

- Tasks.
- Positive interactions.
- Couple memories.
- Anniversaries.
- Cooperative games.
- Pet care.
- Home decoration.
- Shared goals.
- Relationship improvement.
- Communication practice.
- Acts of appreciation.
- Travel memories.
- Seasonal events.
Examples:

- 第一封情书。
- 第一次共同任务。
- 一起完成十个挑战。
- 百日陪伴纪念。
- 最佳倾听者。
- 爱的修复师。
- 勇敢表达。
- 共同成长。
- 雨过天晴。
- 我们的小家。
- 默契满分。
- 浪漫回忆收藏家。
Achievements celebrate voluntary activity and must not be presented as proof that a relationship is healthy.

Avoid harmful streak-loss pressure.

---

# 30. LOVE PASS — SEASONAL EVENTS
Implement a free seasonal progression system.

Season themes:

- New Year.
- Chinese New Year.
- Valentine's Day.
- Spring Romance.
- Summer Adventure.
- Mid-Autumn Festival.
- Halloween.
- Christmas.
- Anniversary Season.
- Birthday Season.
- Custom Couple Season.
Each season may contain:

- Seasonal tasks.
- Shared challenges.
- Experience milestones.
- Virtual collectibles.
- Limited furniture.
- Pet accessories.
- Profile frames.
- Themes.
- Achievement badges.
- Virtual gift boxes.
- Seasonal story events.
No paid battle pass in the initial version.

No purchasable random loot boxes.

---

# 31. LOVE LIFE — COUPLE LIFESTYLE MANAGEMENT
Implement the following tools.

## Calendar

- Shared calendar.
- Personal calendar entries.
- Anniversary dates.
- Birthdays.
- Dates.
- Events.
- Reminders.
- Task deadlines.
- Custom recurring events.
- Countdown widgets.
- Calendar filtering.

## Date planner

- Date ideas.
- Activity suggestions.
- Date budget.
- Date itinerary.
- Time.
- Location.
- Checklist.
- Shared voting.
- Date photos.
- Date review.
- AI date planner.

## Wish list

- Personal wishes.
- Shared wishes.
- Gift wish list.
- Travel wish list.
- Food wish list.
- Movie wish list.
- Couple bucket list.
- 100 things to do together.
- Progress tracking.
- Completed wishes.
- Memory attachment.

## Movie and music collection

- Movie list.
- Watch status.
- Personal rating.
- Couple rating.
- Favorite movies.
- Shared music list.
- Shared playlist links.
- Listening memories.
Do not provide unauthorized copyrighted music or film streaming.

## Travel planner

- Destinations.
- Travel dates.
- Budget.
- Itinerary.
- Packing checklist.
- Travel memories.
- Places visited.
- Map pins.
- Shared planning.
Use free map capabilities where suitable and comply with map-provider policies.

## Location features

- Manually shared locations.
- Voluntary temporary location sharing where supported.
- Check-in location.
- Date location.
- Safe arrival message.
- Shared travel pins.
Location sharing is off by default and revocable.

Do not implement covert tracking or misleading background-location promises.

---

# 32. LOVE MEMORIES — DIGITAL LOVE STORY
Implement:

- Couple photo album.
- Memory timeline.
- Shared diary.
- Personal diary.
- Love letters.
- Anniversary memories.
- Date memories.
- Travel memories.
- Favorite memories.
- Memory tags.
- Memory search.
- Photo captions.
- Shared memory calendar.
- Memory map.
- Time capsule.
- Annual relationship recap.
- Digital love storybook.
Allow:

- Selective sharing.
- Private entries.
- Shared entries.
- User deletion.
- Data export.
- Media compression.
- Storage quota monitoring.
Generate annual recaps from authorized shared records.

Do not automatically include private adult or sensitive conflict records.

---

# 33. LOVE FINANCE — COUPLE FINANCIAL MANAGEMENT
Implement a record-keeping system, not a banking service.

Features:

- Shared expense tracker.
- Personal expense tracker.
- Expense categories.
- Income records where voluntarily entered.
- Shared bills.
- AA bill splitting.
- Custom split ratio.
- Settlement records.
- Monthly budget.
- Shared savings goals.
- Individual savings goals.
- Travel fund.
- Date fund.
- Wedding fund.
- House fund.
- Emergency fund.
- Custom financial goals.
- Voluntary gift records.
- External transfer records.
- Monthly financial report.
- Expense charts.
- Spending history.
- CSV export.
Do not store bank passwords.

Do not automatically access financial accounts.

Do not hold or transfer real money.

Use integer minor currency units or appropriate fixed-precision database types for monetary records.

---

# 34. LOVE COMMUNITY — PUBLIC COMMUNITY
Since LoveOS is a multi-couple platform, build an optional public community.

Private couple spaces must remain completely separate.

Implement:

- Public posts.
- Comments.
- Likes.
- Bookmarks.
- Public profiles.
- Public couple profiles with mutual consent.
- Couple friendship requests.
- Public challenges.
- Date inspiration.
- Relationship tips.
- Couple outfit sharing.
- Virtual pet showcases.
- Virtual house showcases.
- Community events.

## Template marketplace
Allow eligible users to share:

- Task templates.
- Reward templates.
- Safe challenge templates.
- Couple agreement templates.
- Relationship repair templates.
- Date ideas.
- Daily questions.
- Game challenge templates.
Implement:

- Template categories.
- Search.
- Filters.
- Ratings.
- Favorites.
- Import.
- Preview.
- Report.
- Moderation.
- Version history.
Imported templates must not automatically change existing couple agreements or assign tasks without confirmation.

## Community protection
Implement:

- Reporting.
- Blocking.
- Content moderation.
- Spam prevention.
- Rate limiting.
- Harassment prevention.
- Community guidelines.
- Moderation queue.
- Moderator audit log.
Never publicly expose:

- Private chats.
- Private task submissions.
- Private ratings.
- Private disputes.
- Adult private content.
- Financial details.
- Private photographs without authorization.
- Hidden preference answers.
If sufficient moderation cannot be maintained within RM0, keep public posting disabled until operationally ready.

---

# 35. NOTIFICATIONS AND REALTIME SYSTEM
Implement:

- In-app notifications.
- Realtime task notifications.
- Task reminders.
- Task review notifications.
- Reward notifications.
- Deduction request notifications.
- Challenge notifications.
- Couple invitation notifications.
- Repair invitations.
- AI mediation completion.
- Chat notifications.
- Interaction notifications.
- Anniversary reminders.
- Birthday reminders.
- Shared event reminders.
- Pet reminders.
- Daily question notifications.
- Optional Web Push.
Notification controls:

- Per-category toggles.
- Quiet hours.
- Do-not-disturb.
- Notification cooldown.
- Notification grouping.
- Sensitive preview hiding.
- Mark as read.
- Mark all as read.
- Delete.
- Notification history.
Web Push must request permission through an appropriate user action.

Verify iPhone PWA support.

If unsupported or permission is declined, use in-app notifications.

Do not promise continuous background execution.

---

# 36. ADMIN DASHBOARD
Create a separate protected administration dashboard.

Implement:

- User statistics.
- Couple statistics.
- Active users.
- Registration trends.
- Feature usage.
- Account status.
- Template management.
- Community moderation.
- User reports.
- Content reports.
- Block management.
- Announcement management.
- Feature flags.
- Regional restrictions.
- Age eligibility settings.
- AI usage monitoring.
- Database usage monitoring.
- Storage usage monitoring.
- Realtime usage monitoring.
- Worker request monitoring.
- Error monitoring.
- Audit logs.
- System health.
- Free quota management.
Administration roles:

- Super Admin.
- Admin.
- Moderator.
- Support.
Use least-privilege permissions.

Administrators must not have default application-level access to users' private messages, intimate content, photographs or mediation records.

Explain infrastructure-level privileged access limitations honestly.

Moderation should focus on public content and specifically reported information.

---

# 37. DATABASE DESIGN
Design normalized PostgreSQL tables.

Suggested tables:

## Account and relationship

- profiles
- user_settings
- user_sessions
- age_eligibility
- couples
- couple_members
- couple_invites
- couple_settings
- couple_permissions
- couple_modes
- blocked_users
- user_reports

## Tasks and ratings

- tasks
- task_participants
- task_checklists
- task_submissions
- task_attachments
- task_reviews
- rating_criteria
- rating_results
- task_templates
- task_recurrences

## Economy

- wallets
- wallet_transactions
- wallet_reservations
- rewards
- reward_templates
- reward_redemptions
- gift_requests
- transfer_records
- vouchers
- inventories
- inventory_transactions

## Agreements and punishments

- agreements
- agreement_versions
- agreement_rules
- agreement_approvals
- violations
- violation_evidence
- violation_appeals
- violation_resolutions
- punishments
- punishment_templates
- punishment_invitations
- punishment_submissions

## Relationship repair

- repair_sessions
- repair_participants
- repair_perspectives
- repair_plans
- repair_tasks
- repair_templates
- repair_progress
- repair_reflections
- relationship_checkins
- relationship_checkin_answers

## AI

- ai_sessions
- ai_processing_consents
- ai_requests
- ai_responses
- ai_usage_records
- ai_usage_limits

## Adult mode

- adult_mode_settings
- adult_mode_consents
- private_invitations
- private_preferences
- preference_matches
- private_wishes
- private_journals
- consent_records
- consent_withdrawals

## Communication

- messages
- message_attachments
- message_reactions
- interactions
- interaction_templates
- mood_records
- questions
- question_answers
- love_letters
- time_capsules
- notifications
- push_subscriptions

## Games and virtual world

- game_definitions
- game_sessions
- game_participants
- game_moves
- game_results
- pets
- pet_care_records
- pet_items
- houses
- house_rooms
- furniture
- furniture_placements
- achievements
- achievement_progress
- seasons
- season_progress

## Lifestyle

- calendar_events
- anniversaries
- date_plans
- memories
- memory_attachments
- diaries
- wishes
- wish_lists
- travel_plans
- travel_locations
- movie_lists
- music_lists
- financial_records
- expense_splits
- saving_goals
- budget_records

## Community and administration

- community_posts
- community_comments
- community_reactions
- community_bookmarks
- public_templates
- template_ratings
- community_reports
- moderation_actions
- feature_flags
- system_settings
- usage_counters
- audit_logs
This is a domain model, not a requirement to create every table before its associated module is developed.

Create tables through version-controlled migrations.

Use:

- UUID where appropriate.
- Foreign keys.
- Unique constraints.
- Check constraints.
- Appropriate indexes.
- Created timestamps.
- Updated timestamps.
- Soft deletion only where appropriate.
- Explicit data retention policies.
- Transaction-safe RPC functions.
- Strict Row Level Security.
Every private table must have an explicit access model.

Most shared private records should use couple_id.

Individual private records must also enforce owner-specific access where necessary.

Never assume couple membership grants access to every individually private record.

---

# 38. SECURITY AND PRIVACY REQUIREMENTS
Security is mandatory, not optional.

Implement:

- Row Level Security.
- Authentication verification.
- Server-side authorization.
- Couple data isolation.
- Ownership verification.
- Role verification.
- Secure RPC functions.
- Input validation.
- Output validation.
- XSS prevention.
- SQL injection prevention.
- CSRF protection where applicable.
- Content Security Policy.
- Secure headers.
- CORS restrictions.
- Rate limiting.
- Upload validation.
- Private media buckets.
- Expiring signed URLs.
- Token protection.
- Secret management.
- Database constraints.
- Transaction integrity.
- Idempotency.
- Secure consent records.
- Privacy controls.
- Account deletion.
- Data export.
- Blocking.
- Reporting.
- Secure unbinding.
Important:

Never disable RLS to fix application errors.

Never use a service-role key inside frontend code.

Never trust client-provided user_id, couple_id, transaction amount, role or balance without server-side verification.

Secure privileged database functions:

- Restrict execution privileges.
- Use an explicit safe search_path.
- Validate auth.uid().
- Validate authorization.
- Validate all input.
- Prevent cross-tenant access.
Do not unnecessarily store sensitive content in logs.

Secrets must remain outside Git.

Protect development and production environments separately.

Create a threat model covering:

- Cross-couple data access.
- Guessable invitation codes.
- Account takeover.
- Unauthorized media downloads.
- Wallet manipulation.
- Repeated rewards.
- Repeated deductions.
- Fake gift confirmation.
- AI quota exhaustion.
- Prompt injection.
- Unauthorized mediation access.
- Consent withdrawal bypass.
- Adult mode access bypass.
- Unbinding access bypass.
- Community harassment.
- Data leakage through realtime subscriptions.
- Data leakage through service workers.

---

# 39. PWA REQUIREMENTS
LoveOS must be installable on supported iPhones.

Implement:

- Web App Manifest.
- Service Worker.
- App name.
- Short name.
- Theme color.
- Background color.
- Start URL.
- App scope.
- Standalone display.
- App icons.
- 192×192 icon.
- 512×512 icon.
- Maskable icon.
- Apple Touch Icon.
- iPhone safe-area handling.
- HTTPS.
- Offline public application shell.
- Update handling.
- Version checking.
- Install guidance.
- Responsive viewport.
- Mobile-friendly form controls.
- Optional Web Push.
Create an in-app installation guide:

For iPhone:

1. Open LoveOS using Safari.
2. Tap Share.
3. Select Add to Home Screen.
4. Enable Open as Web App if shown.
5. Add LoveOS.
6. Launch from the Home Screen.
7. Sign in.
For Android:

Use supported browser installation options.

Do not cache:

- Private API responses.
- Login credentials.
- Authentication tokens.
- Private messages.
- AI mediation records.
- Adult content.
- Financial records.
- Private photographs.
- Personal user records.
On logout, clear appropriate application state and sensitive cached data.

Do not pretend that offline transactions were successfully submitted.

Offline operations must be clearly identified and safely reconciled.

---

# 40. FREE STORAGE AND PERFORMANCE OPTIMIZATION
Optimize aggressively while maintaining security.

Implement:

- Image compression.
- Image resizing.
- Thumbnail generation where feasible.
- Upload size limits.
- User storage limits.
- Couple storage limits.
- Short voice-message limits.
- Efficient media formats.
- Lazy loading.
- Route code splitting.
- Asset optimization.
- Pagination.
- Database indexes.
- Efficient queries.
- Limited realtime subscriptions.
- Subscription cleanup.
- Deduplicated requests.
- Query caching where appropriate.
- Virtualized large lists.
- Low-bandwidth mode.
- Reduced-motion mode.
Avoid initial support for large video files.

Do not delete meaningful user content automatically without a documented retention policy and appropriate notice.

Monitor storage usage and warn users before reaching limits.

---

# 41. FEATURE FLAGS AND RELEASE CONTROL
Implement centralized feature flags.

Support:

- Development-only features.
- Beta features.
- Per-user features.
- Per-couple features.
- Regional features.
- Adult eligibility restrictions.
- Storage restrictions.
- AI quota restrictions.
- Community moderation restrictions.
- Emergency feature disable.
Incomplete functionality must be hidden or clearly identified as coming soon.

Do not expose an unfinished security-sensitive module simply because its UI exists.

Default public launch should prioritize:

- Authentication.
- Couple binding.
- Tasks.
- Ratings.
- Virtual points.
- Rewards.
- Agreements.
- Voluntary challenges.
- Relationship repair.
- AI mediation.
- Basic realtime interaction.
- PWA installation.
Advanced modules should become available only after implementation and testing.

---

# 42. LEGAL AND OPERATING POLICIES
Create draft pages for:

- Terms of Service.
- Privacy Policy.
- Community Guidelines.
- Adult Mode Policy.
- Consent Policy.
- AI Processing Notice.
- Data Retention Policy.
- Account Deletion Policy.
- Reporting Policy.
- Virtual Currency Policy.
- Real-money Gift Disclaimer.
- Relationship Advice Disclaimer.
These are drafts requiring appropriate review before public launch.

Verify applicable regional legal requirements and service-provider policies.

Do not treat PWA distribution as an exemption from legal requirements.

Adult functionality must remain disabled in regions or circumstances where compliance has not been established.

Relationship repair and AI mediation are supportive tools, not replacements for professional counseling, medical advice or emergency support.

---

# 43. TESTING AND QUALITY ASSURANCE
Testing is mandatory.

## Unit tests
Test:

- Task state transitions.
- Rating calculations.
- Weighted scoring.
- Wallet calculations.
- Reward pricing.
- Point reservation.
- Refund logic.
- Deduction calculations.
- Consent expiration.
- Consent withdrawal.
- Game scoring.
- Experience calculations.
- Achievement unlocks.
- Date formatting.
- Currency calculations.
- Input validation.

## Integration tests
Test:

- Registration.
- Authentication.
- Couple invitation.
- Couple binding.
- Task creation.
- Task acceptance.
- Task submission.
- Task review.
- Point allocation.
- Reward redemption.
- Gift request.
- Deduction confirmation.
- Challenge acceptance.
- Repair session.
- AI consent.
- AI request.
- AI response validation.
- Repair task creation.
- Realtime interaction.
- Notification delivery.
- Unbinding.

## Security tests
Create at least four independent test users representing two unrelated couples.

Verify:

- Couple A cannot access Couple B.
- Couple B cannot access Couple A.
- Unbound users cannot access former shared resources.
- Users cannot impersonate another user.
- Users cannot directly modify balances.
- Users cannot duplicate rewards.
- Users cannot duplicate deductions.
- Users cannot approve their own unauthorized gift requests.
- Users cannot bypass invitation requirements.
- Users cannot bypass adult eligibility.
- Users cannot bypass consent.
- Hidden preferences remain private.
- Private media access is protected.
- AI endpoints reject unauthorized users.
- AI endpoints reject missing consent.
- Realtime subscriptions remain isolated.
- Blocking and unbinding revoke relevant access.
- Rate limits function correctly.

## End-to-end tests
Use Playwright to simulate two independent browser contexts.

Test the full two-partner workflow:

Register → Bind → Create Task → Accept → Submit → Review → Receive Points → Redeem Reward → Confirm Reward.

Test the full repair workflow:

Create Repair Session → Submit Separate Perspectives → Authorize AI Processing → Generate AI Suggestions → Accept Repair Tasks → Complete Repair Plan → Reflect.

Test responsive layouts at representative iPhone, Android, tablet and desktop sizes.

Test PWA manifest and service-worker behavior.

Clearly distinguish automated browser emulation from tests performed on actual iPhones.

## Required commands
Configure suitable package scripts for:

- npm run dev
- npm run build
- npm run preview
- npm run lint
- npm run typecheck
- npm run test
- npm run test:e2e
- npm run test:security
Run applicable checks after each significant implementation.

Do not fabricate test results.

---

# 44. DEVELOPMENT DOCUMENTATION
Create and maintain:

- AGENTS.md
- README.md
- docs/PRODUCT_SPEC.md
- docs/ARCHITECTURE.md
- docs/DATABASE.md
- docs/DESIGN_SYSTEM.md
- docs/SECURITY.md
- docs/THREAT_MODEL.md
- docs/AI_MEDIATION.md
- docs/ADULT_MODE.md
- docs/CONSENT.md
- docs/FEATURE_FLAGS.md
- docs/FREE_TIER.md
- docs/ROADMAP.md
- docs/PROGRESS.md
- docs/TEST_PLAN.md
- docs/DEPLOYMENT.md
- docs/KNOWN_LIMITATIONS.md
- docs/CHANGELOG.md
- .env.example
- .gitignore
PRODUCT_SPEC.md must preserve this complete product specification.

AGENTS.md must instruct future coding agents to read the project documentation before making changes.

Track every feature using clear statuses:

- Not Started.
- In Progress.
- Implemented.
- Tested.
- Blocked.
- Disabled.
- Ready for Release.
- Released.
Never mark a feature complete just because its UI exists.

---

# 45. DEVELOPMENT ROADMAP
Implement through controlled phases.

## Phase 0 — Environment and initialization

- Inspect current directory.
- Inspect installed development tools.
- Check Git status.
- Preserve existing files.
- Verify official technology documentation.
- Verify free-tier limitations.
- Initialize project.
- Create documentation.
- Establish coding standards.
- Configure environment variables.
- Create initial Git repository where needed.

## Phase 1 — Premium application foundation

- React.
- TypeScript.
- Tailwind.
- Design system.
- Responsive layouts.
- Navigation.
- Theme support.
- Language support.
- Application home page.
- PWA manifest.
- Service worker.
- App icons.
- Loading states.
- Error boundaries.
- Testing foundation.

## Phase 2 — Authentication and couple binding

- Supabase connection.
- Database migrations.
- Authentication.
- Profile management.
- Couple invitations.
- Mutual binding.
- Couple dashboard.
- Relationship modes.
- Settings.
- Data isolation.
- Security tests.

Phase 2 shared settings distinguish couple-visible name, dates and theme from each member's private nickname and role label. Relationship mode changes require the other active member's approval; Adult Mode is unavailable and rejected server-side. Game participation can be paused independently by either member; resuming requires the other member's approval, and game capabilities remain disabled while either member is paused. Phase 3A implements the local server-authorized mission lifecycle. Phase 3B adds wallet and ledger settlement for eligible mission completions, plus voluntary gifts and shared contributions; see `MISSION_SYSTEM.md` and `WALLET_SYSTEM.md`. This remains local acceptance, not a hosted release.

## Phase 3 — Tasks and economy

Phase 3A missions and Phase 3B wallets/ledger are implemented and locally validated. Phase 3C-1 implements the four-language reward catalog and couple reward management. Phase 3C-2 implements atomic redemption reservations, settlements, expiration, and refunds. Phase 3C-3 implements Love Inventory and supported settlement-triggered vouchers. Phase 3D implements voluntary MYR external gift-request workflows with no real-money transfer or credential collection. Wallet, mission, redemption, inventory, and gift behavior is documented in `MISSION_SYSTEM.md`, `WALLET_SYSTEM.md`, `REWARD_SYSTEM.md`, `VOUCHER_SYSTEM.md`, and `GIFT_SYSTEM.md`.

- Task management.
- Task lifecycle.
- Task submissions.
- Ratings.
- Love Coin.
- Wallet.
- Transaction ledger.
- Reward store.
- Redemption.
- External gift requests.
- Voucher inventory.

## Phase 4 — Rules and punishments

- Couple agreements.
- Rule approval.
- Deduction requests.
- Appeals.
- Voluntary challenges.
- Challenge wheel.
- Deduction history.
- Improvement tasks.

## Phase 5 — Love Repair and AI

- Repair center.
- Reconciliation invitation.
- Separate perspectives.
- Guided communication.
- Repair templates.
- Repair plans.
- AI Worker.
- AI consent.
- AI mediation.
- AI-generated repair tasks.
- AI quotas.
- Non-AI fallback.
- Repair progress.
- Relationship check-ins.
This phase must be prioritized before nonessential game features.

## Phase 6 — Realtime interactions

- Quick interactions.
- Realtime notifications.
- Private chat.
- Mood records.
- Shared heart animation.
- Daily questions.
- Love letters.
- Time capsules.
- Optional Web Push.

## Phase 7 — Adult private architecture

- Age eligibility.
- Mutual activation.
- Private navigation.
- Preference matching.
- Private invitations.
- Custom private rewards.
- Consent records.
- Withdrawal.
- Private data policies.
- Regional feature flags.
- Legal and provider policy release checks.
Do not publicly enable restricted content without passing the required compliance checks.

## Phase 8 — Games and virtual world

- Game framework.
- Initial multiplayer games.
- Virtual pets.
- Shared virtual home.
- Inventory.
- Levels.
- Achievements.
- Seasonal events.
Add more games incrementally until the planned library is implemented.

## Phase 9 — Couple lifestyle

- Calendar.
- Anniversaries.
- Date planner.
- Memories.
- Diary.
- Wish list.
- Travel planner.
- Movie lists.
- Music lists.
- Shared expenses.
- Savings goals.
- Relationship recap.

## Phase 10 — Public community and admin

- Public template library.
- Community features.
- Moderation.
- User reports.
- Admin dashboard.
- System monitoring.
- Feature flags.
- Usage limits.

## Phase 11 — Production release

- Complete security audit.
- Integration tests.
- End-to-end tests.
- Performance optimization.
- Free-tier verification.
- Privacy review.
- Deployment documentation.
- Cloudflare Pages deployment.
- Cloudflare Workers deployment.
- Supabase production configuration.
- HTTPS verification.
- PWA installation verification.
- Two-user acceptance testing.
Public release is only permitted when the relevant security and operational requirements are satisfied.

---

# 46. DEPLOYMENT REQUIREMENTS
Target production architecture:

iPhone / Android / Desktop

↓

Cloudflare Pages — React PWA

↓

Supabase Auth / PostgreSQL / Realtime / Storage

↓

Cloudflare Workers — Secure backend endpoints

↓

Cloudflare Workers AI — AI mediation

Production must operate independently of my Mac.

Prepare:

- GitHub repository.
- Build configuration.
- Environment variable configuration.
- Supabase migrations.
- Database deployment.
- Worker deployment configuration.
- Cloudflare Pages deployment configuration.
- Authentication redirect URLs.
- OAuth configuration.
- Allowed origins.
- Service-worker configuration.
- App manifest.
- Error handling.
- Usage monitoring.
- Production smoke tests.
Use a free Cloudflare-provided HTTPS subdomain.

Do not purchase a custom domain.

Require explicit approval before publishing private code or opening public registration.

Never commit production secrets.

Public frontend environment variables may contain only values designed for client-side use.

---

# 47. VIBE CODING AGENT EXECUTION RULES
You must actively execute development.

Do not merely describe what you intend to do.

When beginning a task:

1. Inspect the actual repository.
2. Read AGENTS.md.
3. Read relevant project documentation.
4. Check current implementation.
5. Identify dependencies.
6. Plan the smallest complete implementation.
7. Modify actual files.
8. Run applicable migrations.
9. Run tests.
10. Fix detected issues.
11. Update documentation.
12. Report actual results.
Mandatory rules:

- Do not delete unrelated files.
- Do not overwrite existing work without inspection.
- Do not run destructive commands without approval.
- Do not create paid resources.
- Do not expose credentials.
- Do not disable security policies.
- Do not fabricate database data as production data.
- Do not use localStorage as a fake production database.
- Do not use hardcoded AI responses as real AI.
- Do not claim a payment succeeded without confirmation.
- Do not claim realtime functionality without testing.
- Do not claim external deployment without verification.
- Do not claim physical iPhone testing without actual evidence.
- Do not silently remove features from the product specification.
- Do not replace working modules unnecessarily.
- Do not create fake buttons.
- Do not add nonfunctional placeholder controls to released pages.
- Do not skip tests simply to make progress faster.
- Do not use excessive dependencies.
- Do not install paid packages.
- Do not execute untrusted remote scripts without inspection.
- Do not request my actual passwords or secret keys through chat.
- Do not send private project information to unauthorized external services.
Development mock data is permitted only in clearly separated development or testing environments.

Use safe Git checkpoints at meaningful milestones.

Do not push to a public repository or deploy externally without appropriate authorization.

Continue automatically through tasks that can be safely completed within the available workspace and permissions.

If context becomes limited, update docs/PROGRESS.md so another agent session can continue without losing project knowledge.

---

# 48. USER INTERACTION RULES
I prefer minimal manual work.

Only ask for my intervention when genuinely necessary, such as:

- External platform registration.
- Google OAuth setup.
- Cloudflare authorization.
- Supabase authorization.
- GitHub authorization.
- Secret configuration.
- Important product decisions.
- Legal or age verification requirements.
- Irreversible actions.
- Paid services.
When external configuration is required:

- Explain exactly why.
- Provide the official website.
- Provide precise instructions.
- Provide the required configuration field names.
- Tell me what information must remain secret.
- Continue completing unrelated development work where possible.
Do not repeatedly ask questions that have already been answered by this specification.

Make sensible, reversible technical decisions independently and document them.

---

# 49. PHASE ACCEPTANCE REPORT
At the end of every completed phase, provide a concise structured report:

## Completed features
List actual implemented functionality.

## Modified files
List important created or modified files.

## Database changes
List migrations, policies and functions.

## Test results
Report actual commands and results.

## Security checks
Report checks performed and discovered issues.

## Free-tier impact
Report known resource usage and cost status.

## Known limitations
List incomplete features and platform restrictions.

## Required user actions
Only list actions that I genuinely need to complete.

## Application URL
Provide the verified local or deployed URL.

## Next development phase
Identify the next planned implementation.

Update docs/PROGRESS.md accordingly.

Do not claim 100% completion while unresolved critical issues remain.

---

# 50. DEFINITION OF DONE
A feature is complete only when:

- The UI exists.
- User interactions work.
- The underlying business logic works.
- Database persistence works where required.
- Authentication works.
- Authorization works.
- Input validation exists.
- Error handling exists.
- Loading states exist.
- Relevant tests pass.
- Mobile layout works.
- Privacy requirements are satisfied.
- Free-tier limitations are respected.
- Documentation is updated.
A production release is complete only when:

- Deployment is verified.
- HTTPS works.
- Users can register.
- Two independent users can bind.
- Two unrelated couples cannot access each other's data.
- Tasks synchronize correctly.
- Ratings work.
- Wallet transactions are correct.
- Rewards can be requested.
- Deductions require appropriate confirmation.
- Repair workflows work.
- AI mediation genuinely works when configured.
- AI consent is enforced.
- PWA manifest is valid.
- Service worker functions safely.
- Safari installation is supported.
- Private data is protected.
- No unauthorized paid service has been activated.
- Known release limitations are disclosed.

---

# 51. START DEVELOPMENT NOW
Begin actual implementation immediately.

First inspect the current LoveOS project directory.

Check:

- macOS environment.
- Node.js.
- npm.
- Git.
- Existing project files.
- Existing Git history.
- Available development tools.
- Available local database testing capabilities.
Then:

1. Initialize or repair the project foundation.
2. Install compatible free dependencies.
3. Create the modular folder structure.
4. Save this complete specification into docs/PRODUCT_SPEC.md.
5. Create AGENTS.md.
6. Create docs/ROADMAP.md.
7. Create docs/PROGRESS.md.
8. Build the premium design system.
9. Implement responsive mobile and desktop navigation.
10. Implement the PWA foundation.
11. Implement an initial functional application shell.
12. Configure tests.
13. Run lint.
14. Run TypeScript checks.
15. Run tests.
16. Run production build.
17. Fix discovered errors.
18. Start the local application.
19. Verify its local URL.
20. Prepare the next authentication and couple-binding phase.
Do not attempt to superficially implement all modules in a single generation.

Implement each phase properly and preserve the full feature roadmap.

Prioritize a working end-to-end core product, especially couple binding, missions, rewards, relationship repair and real AI mediation.

The ultimate objective is a real, beautiful, secure, interactive, multi-user LoveOS application that can be deployed within free-tier limitations and installed on an iPhone using Safari.

Inspect.

Implement.

Execute.

Test.

Fix.

Document.

Continue.

BEGIN DEVELOPMENT NOW.

---

# V5 — Future App Store and cross-platform requirements

This addendum supplements the V4 specification and preserves existing work and the RM0 policy. Continue with React, TypeScript, Vite, Supabase, Cloudflare Pages, Workers, and Workers AI. Native packaging is not required now; Capacitor is the preferred future bridge for web, iOS, and Android distribution.

- Keep business logic platform-independent and prepare platform interfaces for platform detection, notifications, secure storage, biometrics, camera, photo library, haptics, permissions, deep links, OAuth callbacks, uploads, lifecycle, native navigation, installation, widgets, and future in-app purchases. Unsupported capabilities must fail safely; share one backend and account system across platforms.
- Prepare authentication for Google, email, future Sign in with Apple, native OAuth callbacks, secure session storage, deep links, account deletion, and recovery. Verify current Apple login rules before native release. Never expose privileged credentials.
- Before App Store release recheck official requirements covering functionality, UGC moderation, reports and blocking, privacy, deletion, age ratings, adult restrictions, AI consent, personal data, purchases, subscriptions, accessibility, and completeness. Do not distribute prohibited sexual content or conceal functionality from reviewers.
- Centralize feature availability for web/iOS/Android, region, age eligibility, consent, compliance, and environment. Enforce sensitive restrictions server-side. Do not use remote flags to evade review.
- Future roadmap: Face ID, native push and haptics, home and lock-screen widgets, Live Activities, Siri Shortcuts, camera and photo picker, app shortcuts, Universal Links, native sharing, and Apple Watch companion. Do not delay the PWA for native work.
- Prepare for future free, premium, and couple entitlements and Apple/Google billing. Do not implement or activate paid subscriptions now. Love Coins are not real money.
- Phase 2 scope: Supabase configuration, migrations, authentication, profiles, invitations, mutual confirmation, binding and unbinding, relationship modes, RLS, integration and cross-couple security tests. Do not expose unfinished security-sensitive capabilities.
