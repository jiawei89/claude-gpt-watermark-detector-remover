# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-25 · 本站方向「取证审阅台」：浅冷灰 #E9EEF2 底、白证明单面板、洋红 #C81D6B 唯一强调色与洋红高亮竖条签名（不可见字符现形）；禁走黑底终端或奶油纸风。 — why: 区别于竞品（两家黑终端风、一家奶油促销风）并避开平台判定的模板色（奶油+赤陶、靛紫）。 (from run_8a44c134-94c-design)

## Open issues
- 2026-12-28 · 联系表单必须写 name/email/message 并用 msg_ 前缀 id 插入 shipsite_contact_messages（QA 契约要求）；/about/ 随本次上线。 — why: run_bde0819a-a27-infra-qa 因表单写库（email/topic/message + AUTOINCREMENT）失败且 /about/ 生产 404，阻断发布；修复后需 change_retry 重跑该 QA。 (from run_992b756f-130-design)

## Lessons
_(none yet)_
