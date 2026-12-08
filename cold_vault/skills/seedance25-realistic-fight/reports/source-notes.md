# 来源说明（Seedance 2.5 结构规则）

本包的 2.5 结构规则以 2026-11-19 联网检索到的公开指南与实践资料为准。经主任指令，写法分歧项按联网来源定案。

## 联网来源（7 源，2026-11-19 检索）

| 来源 | URL | 采纳内容 |
|---|---|---|
| seeddance.io | https://www.seeddance.io/reference-to-video | @Image 逐文件引用、职责映射、最多 30 图 |
| seedance.tv 中文参考指南 | https://www.seedance.tv/zh/blog/seedance-2-5-reference-guide | 核心结构顺序；时间码连续区间仅表顺序；I2V 模板 |
| seedance25ai.cc | https://seedance25ai.cc/seedance-2-5-prompt-guide | 核心公式；多参考工作流；角色/产品一致性 |
| ailab.mobi | https://ailab.mobi/seedance-2-5-prompt-guide | 括号语义 `( )`配乐 `{ }`对白 `【 】`文字；按时间顺序；运镜几何语法 |
| ai-inspo.com | https://www.ai-inspo.com/blogs/model/seedance-2-5-prompt-guide | 逗号模块化切分；开头词权重高；50 个测试提示词经验 |
| easyvid.app | https://easyvid.app/blog/seedance-2-5-prompts | 每段一两个动作；对白放最后；明确说 no music |
| lipsync.video | https://lipsync.video/blog/seedance-2-5-prompt | 结构非强制语法；按观看顺序；因果先于反应 |

## 分歧定案（按主任指令以联网来源为准）

| 分歧项 | 联网来源 | 其他来源 | 本包定案 |
|---|---|---|---|
| 配乐符号 | `( )`（ailab.mobi） | `< >`（已装 skill） | 采用 `( )` |
| 对白符号 | `{ }`（ailab.mobi / easyvid 一致） | — | 采用 `{ }` |
| 画面文字 | `【 】`（ailab.mobi） | — | 采用 `【 】` |
| 参考语法 | `@Image N`（seeddance.io / seedance.tv） | `（参考图*）`（打斗包分镜 V8.2 默认） | 采用 `@Image N` |

## 包内 2.5 资产（打斗包）

- 武戏导演进阶版（SHA 5153a1da75dc）：开头只写"是什么样"、正文五成分、参考分工、称呼/量词/标点规则。
- 武戏导演无脑版（SHA 215a4be006ba）：18 变量表、21 拍分布；花128定制版经哈希证实为同一份，已淘汰。
- 分镜脚本 V8.2（SHA dab9b840ad98）：自包含、宏观锚点、角色按需、转写规则；其默认引用语法 `（参考图*）` 未采用。

## 借鉴内容（上一轮 2.0 专精包）

physics-force / impact-rhythm / realistic-action 三块借鉴自 `seedance20-realistic-fight`，已在各文件头标注，不冒充 2.5 原生。

## 可信度边界

以上多为第三方指南与实践资料，非全部来自官方文档；写成规则时标注"以平台当前设置为准"。平台实际能力、语法与上限须在使用时核实，本包不保证逐帧或必然成功。

## 时长口径修订（2026-11-19）

- **官方依据**：字节跳动 Seed 官方博客《一镜成片，随心参考｜Seedance 2.5 正式发布》（https://seed.bytedance.com/zh/blog/one-take-creation-flexible-referencing-introducing-seedance-2-5）明确：Seedance 2.5 单次生成时长达 **30 秒**，支持多轮延长。
- **多源交叉**：seedance2.so、seedance-2-ai.com 均载明 2.0 为 15 秒上限、2.5 翻倍为 30 秒，可选 4–30 秒整数秒。
- **修订内容**：全包时长口径由错误的“默认 15 秒内、>15 秒分段”统一为“单段最长 30 秒、30 秒内整段生成，仅超 30 秒或多轮延长才分段”。物理/节奏/动作三块的方法论与时长无关，仅为平台写法按 2.5 重写。
