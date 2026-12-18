# Knowledge Directory

本目录只索引，不另定义路由或优先级；运行决策由根SKILL入口维护。按其触发条件读取下列模块。

- [00_CORE_CARD](00_CORE_CARD.md)：常规编译必读的执行卡：重载与优先级、每段九步、十五条硬规则、世界坐标到画面投影的翻译
- [01_CORE_EXECUTION_CONTRACT](01_CORE_EXECUTION_CONTRACT.md)：执行合同：输入画像与修改范围、五栏与 2.5 五行合同、导演扩展边界、切镜与续写总则
- [01A_SCREENWRITER_HANDOFF](01A_SCREENWRITER_HANDOFF.md)：与viral-screenwriter协作的格式整理、修改意见与授权修稿接口
- [01B_PICTURE_WRITING](01B_PICTURE_WRITING.md)：成稿写法：正文只写画面、整部作品一段画面底子、构图默认、逐镜写法、切在动作中间、镜头数、要害前置
- [02_REFERENCE_ROUTER_AND_LOCKS](02_REFERENCE_ROUTER_AND_LOCKS.md)：参考素材路由：每个素材的用途与控制维度、实体主描述行、锁定名
- [02A_PROJECT_WORKFLOW](02A_PROJECT_WORKFLOW.md)：工程流程：目录与索引、资产盘点、场景出图判断、每批两段交付
- [02B_CHARACTER_BOARD](02B_CHARACTER_BOARD.md)：单人角色板、多人半身资产的交接、成员登记与视频绑定
- [02C_CONTINUATION_REFERENCES](02C_CONTINUATION_REFERENCES.md)：续写衔接：取证、衔接片段、站位记录镜、末尾帧证据/控制分离（尾帧规则唯一出处）
- [02D_AUDIO_REFERENCES](02D_AUDIO_REFERENCES.md)：音频参考：最终配乐、节拍参考、音效、环境底、声线锚的分工
- [02E_MEDIA_EVIDENCE](02E_MEDIA_EVIDENCE.md)：媒体取证：用户给的视频、图片作为剧情、身份或尾态证据时的处理
- [02F_HIGGSFIELD_ASSET_PREPRODUCTION](02F_HIGGSFIELD_ASSET_PREPRODUCTION.md)：静态资产预制入口，路由到内置资产预制功能
- [02G_IMAGE_CAPABILITY_FALLBACK](02G_IMAGE_CAPABILITY_FALLBACK.md)：生图能力检查（默认宿主或用户提供的最高规格图像模型）与已确认无生图模式的资产提示词、文生交付
- [02H_FEISHU_ASSET_WORKSPACE](02H_FEISHU_ASSET_WORKSPACE.md)：可选飞书协作入口、资产查重复用、本地制作与云端增量同步；仅选择飞书时加载
- [02J_SHOT_CARD](02J_SHOT_CARD.md)：每段编译卡：取证结尾、衔接、世界拓扑与逐CUT画面投影、出场资产、动作状态
- [02K_PROJECT_SLOT](02K_PROJECT_SLOT.md)：项目层插槽：项目规则、lint补充、事故日志、编译卡
- [02L_PLATFORM_PROFILES](02L_PLATFORM_PROFILES.md)：目标平台硬限制（段长、素材数、宽高比、参考图分辨率与格式）和 2.5 的几种素材用法
- [02M_CANVAS_EXECUTION](02M_CANVAS_EXECUTION.md)：可选画布执行：首轮询问与接入、按批上画布与回读、预算内运行和重来上限、取回质检、画布台账；只在接入画布CLI时加载
- [03_VISUAL_GRAMMAR_AND_SCENE_ROUTER](03_VISUAL_GRAMMAR_AND_SCENE_ROUTER.md)：画面语法：世界拓扑与画面投影、构图、群像调度、逐 CUT 画面重建
- [04_CAMERA_LIGHT_COLOR_STYLE](04_CAMERA_LIGHT_COLOR_STYLE.md)：摄影光色：基础风格六项、摄影机与镜头、景别、运镜语法与速度、布光、调色、画家与流派
- [04A_LIVE_ACTION_TEXTURE](04A_LIVE_ACTION_TEXTURE.md)：可选的真人/写实质感模块：逐镜光影、抗CG、写实人物肤质与眼睛、克制表演；由04按需路由
- [05_ACTION_PERFORMANCE_BODY_MECHANICS](05_ACTION_PERFORMANCE_BODY_MECHANICS.md)：表演与身体：动作因果、对话双向表演、情绪管理、声音身份、舞蹈
- [05A_COMBAT_EXCHANGE_VARIANTS](05A_COMBAT_EXCHANGE_VARIANTS.md)：打斗交换变体：十五种可拍的攻防关系变化，按需检索
- [05B_COMBAT_BRIEF](05B_COMBAT_BRIEF.md)：打戏简报：信息不足时的追问与研究边界
- [05C_COMBAT_CHOREOGRAPHY](05C_COMBAT_CHOREOGRAPHY.md)：武戏编排：七拍因果、空手/兵器/能量三路由、冲击预算、摄影覆盖
- [05D_ACTION_SCENE_PHYSICS](05D_ACTION_SCENE_PHYSICS.md)：动作场景物理：道具拓扑、枪战/载具/飞行/机甲/生物/团队、追逐、视效方向
- [05E_EXPRESSION_CUES](05E_EXPRESSION_CUES.md)：按需表情细节、表达状态与必要参考资产交接；表演决策仍由05维护
- [05F_MARTIAL_STYLES](05F_MARTIAL_STYLES.md)：截拳道与咏春写实近身打戏：站架、招式写法、段落模板、训练戏与风格锁；由05C按需路由
- [05G_VEHICLE_CINEMA](05G_VEHICLE_CINEMA.md)：车辆身份锁、车身左右与驾驶侧、车辆机位方位、车拍运镜、日常驾驶物理、车漆反射、产品展示段与车辆专项修复；追逐碰撞仍由05D负责
- [05H_CHILD_PET_PERFORMANCE](05H_CHILD_PET_PERFORMANCE.md)：萌宝萌宠表演：幼童、婴儿、宠物和灵宠的能力边界、可选表演机制、多角色同框与镜头可读性；由05按需路由
- [05I_REGIONAL_ACCENTS](05I_REGIONAL_ACCENTS.md)：地域口音：地方普通话与方言对白的区分、口音强度、34个城市的可听线索与易混口音、方言区兜底和成片口音修复；由05声音身份按需路由
- [06_TIMELINE_EDITING_SOUND](06_TIMELINE_EDITING_SOUND.md)：时间轴：CUT/BEAT、时长与口播容量、台词绑定、分段拼接、切镜理由、2.5 五行合同
- [06A_COMBAT_TIMING](06A_COMBAT_TIMING.md)：打戏时码：时码覆盖、动作耗时账本、慢动作原子窗
- [06B_TRANSITIONS_SOUND](06B_TRANSITIONS_SOUND.md)：转场与声音库：具体转场、主观时空匹配、声音层、音频卡点
- [07_STYLE_GENRE_FAMOUS_SCENE_COMPILER](07_STYLE_GENRE_FAMOUS_SCENE_COMPILER.md)：对标与类型：对标行、名场面机制、视觉反转、分镜结构、类型语法包
- [07A_PAINTING_HOMAGE_ROUTER](07A_PAINTING_HOMAGE_ROUTER.md)：名画致敬：原画资料门、六类辨识关系、配色转译
- [08_FAST_PREFLIGHT](08_FAST_PREFLIGHT.md)：快速预检：普通新稿只过这一卡
- [08_MODEL_QC_REPAIR](08_MODEL_QC_REPAIR.md)：扩展诊断：稳定性门、成片复盘、故障修复矩阵、冷审
- [bright-ensemble](styles/bright-ensemble/bright-ensemble.md)：明亮群像与三人关系
- [campus-relationship](styles/campus-relationship/campus-relationship.md)：青春校园人物关系与轻喜剧
- [commercial-reversal](styles/commercial-reversal/commercial-reversal.md)：都市商业轻喜剧、身份反转与物件接力
- [phone-vlog](styles/phone-vlog/phone-vlog.md)：手机 Vlog：自拍、同伴手持拍、镜面自拍、放着录
- [folk-fantasy-realism](styles/folk-fantasy-realism/folk-fantasy-realism.md)：写实民俗奇幻：暖色自然光与夕阳侧逆光、超现实动作、巨物与材料解体、克制喜剧
- [restrained-realism](styles/restrained-realism/restrained-realism.md)：克制写实、人与环境尺度、信息触点
- [STYLE_ROUTER](styles/STYLE_ROUTER.md)：风格路由：规则来源、选包、新反推入口

普通快速检查用08_FAST；08_MODEL只用于已触发的扩展诊断/冷审。风格目录选一个包。02F路由到内置[静态资产预制](../capabilities/asset-preproduction/ASSET_PREPRODUCTION.md)；STYLE_ROUTER路由到内置[光影运镜表演规则反推](../capabilities/reference-rule-extraction/REFERENCE_RULE_EXTRACTION.md)。02I路由到内置[翻唱演唱](../capabilities/cover-performance/COVER_PERFORMANCE.md)。三项完整功能在capabilities中按需加载，细则不在本目录重复维护。

飞书模式经02H按需读取[部署与授权](../references/FEISHU_WORKSPACE_SETUP.md)、[四表布局与附件协议](../references/FEISHU_BASE_LAYOUT.md)、[剧本同步合同](../references/FEISHU_SCREENPLAY_SYNC.md)及[建表蓝图](../assets/feishu-base-blueprint.json)；准备本地同步计划时使用[plan_feishu_sync.py](../scripts/plan_feishu_sync.py)。本地模式不加载这些文件、不检查飞书环境。首轮工作模式和规则来源的合并询问只由根入口定义，索引不另设启动门槛。

## 演唱翻唱

- [02I翻唱接口](02I_COVER_PERFORMANCE.md)：纯演唱与剧情内唱词的条件路由；翻唱能力随包内置并只在本仓库维护，背景配乐不触发；默认采用导演统一五栏。
