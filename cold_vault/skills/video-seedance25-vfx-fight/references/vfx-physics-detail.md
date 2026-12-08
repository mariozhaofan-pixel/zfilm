# 高级特效物理写法与攻击空气反馈

> 分工：与 `effect-lexicon.md`（特效词库）配合——那份给“特效词条”，本份给“材质/光学/力学层面的高级物理描写”与“每一击的空气证据”。

> 口径：全部正向写法，给出"推荐写法"与"易失真点"。英文技术关键词可直接用于提示词；实测数据为第三方记录、非保证。时长数字为画面理解参考，不照抄、不设上限。

## 一、11 种高级 VFX 物理写法

每种给：底层逻辑 → 推荐写法 → 英文技术关键词 → 易失真点。

### 1. 体积光步进（Volumetric Raymarching）
- 逻辑：让光在三维烟尘粒子内多次散射，产生厚度光斑、阴影与丁达尔效应，而非平面雾贴图。
- 推荐：写高密度体积雾与丁达尔光线步进交互，光柱内部可见灰尘扰动。
- 关键词：`[Volumetric cloud dynamics, atmospheric raymarching, true Tyndall effect scattering, dense 3D fog penetration]`
- 易失真：平面半透明雾贴图（light beam 无粒子支撑）。

### 2. 焦散折射与色散（Caustics & Chromatic Dispersion）
- 逻辑：光穿过透明介质被聚拢/发散，在底部打出几何光斑，边缘产生光谱色散。透明物体的阴影也是亮的。
- 推荐：写水晶/水体底部的焦散光网与边缘红蓝色散。
- 关键词：`[Complex refractive caustics, optical chromatic aberration, physical light focusing projection, crystal spectrum splitting]`
- 易失真：实心黑影。

### 3. 次表面散射（Subsurface Scattering）
- 逻辑：光打入皮肤/玉石等半透材质，内部折射透射，耳朵/鼻尖透光。
- 推荐：写强逆光下耳廓边缘透出软骨血色红晕。
- 关键词：`[Subsurface scattering physics, true epidermal light transmission, glowing cartilage translucency, deep optical penetration]`
- 易失真：实心塑料漫反射。

### 4. 微观断裂力学（Micro-Fracture Mechanics）
- 逻辑：按撞击点生成应力微裂纹，断裂瞬间爆发玻璃粉尘，碎块大小不一。
- 推荐：写受力点周围蛛网应力裂纹 + 细微玻璃粉末炸开。
- 关键词：`[Micro-fracture mechanics, brittle stress propagation, high-speed glass dusting, spider-web stress cracking]`
- 易失真：预制大块整齐碎裂。

### 5. 多相流体混合（Multi-Phase Fluid Dynamics）
- 逻辑：不同密度/粘度液体接触时湍流分离，拉出乳化与丝状涡流，而非均匀变色。
- 推荐：写高密度液体保持表面张力，绽放丝状涡流。
- 关键词：`[Multi-phase fluid dynamics, heterogeneous liquid emulsion, density separation, complex swirling vortex filaments]`
- 易失真：瞬间均匀颜色混合。

### 6. 等离子与电磁束缚（Plasma & Electromagnetic Dynamics）
- 逻辑：能量束有真实体积光，受环境影响三维扭曲，对周围刚体产生灼烧/热辐射。
- 推荐：写电浆弧光在三维空间游走，灼烧铠甲细节。
- 关键词：`[High-energy plasma dynamics, 3D electromagnetic field confinement, volumetric lighting emission, real-time Joule heating physics]`
- 易失真：叠加式 CGI 发光、能量与场景无交互。

### 7. 声波驻波（Acoustic Resonance & Chladni Figures）
- 逻辑：声压让沙粒/水面的颗粒按几何驻波（克拉德尼图形）排列。
- 推荐：写细沙排布出对称几何驻波图形。
- 关键词：`[High-frequency acoustic resonance, Chladni standing wave physics, geometric particle distribution, surface micro-vibration]`
- 易失真：颗粒无规律弹跳。

### 8. 生物拓扑生长（Biological Topological Growth）
- 逻辑：藤蔓生长有寻路并因增粗产生物理挤压，甚至绞断刚体。
- 推荐：写藤蔓触碰剑刃时产生转折力与勒痕，挤出表面锈迹。
- 关键词：`[Cellular topological growth physics, phototropic pathfinding, rigid-body wrapping collision, organic structural constriction]`
- 易失真：贴合表面生长却无力学挤压。

### 9. 风切变与织物颤振（Wind Shear Aerodynamics）
- 逻辑：极端风速下织物边缘产生高频颤振与涡流死褶，而非顺滑飘扬。
- 推荐：写旗帜边缘在狂风中高频抽打、气流涡流打出死褶。
- 关键词：`[Extreme aerodynamic wind shear, high-frequency fabric flutter physics, violent vortex shedding on cloth, rigid tension points]`
- 易失真：顺滑飘扬但不符合极端风速。

### 10. 非匀质材料热膨胀（Heterogeneous Thermodynamic Expansion）
- 逻辑：复合材料遇热因膨胀系数不同，差异化沸腾/龟裂/弹射崩飞。
- 推荐：写沥青沸腾、石子崩飞、龟裂纹理同时发生。
- 关键词：`[Heterogeneous thermodynamic expansion, differential thermal decomposition, composite material spalling]`
- 易失真：整体变成匀质岩浆流。

### 11. 颗粒雪崩（Granular Avalanche Physics）
- 逻辑：沙土崩塌时块状解体 + 细颗粒滑坡，非牛顿力学。
- 推荐：写坍塌分成互撞大土块与倾泻细沙砾，复合摩擦质感。
- 关键词：`[Granular avalanche physics, soil mechanics shear stress, dirt clumping and crumbling, non-Newtonian sliding]`
- 易失真：像水均匀流动或像整块水泥板掉落。

**材质失真诊断**：皮肤像塑料→补 SSS；阴影死黑→补焦散；云雾像贴图→补体积光步进；玻璃碎块太整齐→补微观断裂；液体颜色均匀→补多相流体；能量球不交互→补等离子体；颗粒乱跳→补驻波；植物无挤压→补刚体缠绕；旗帜太顺滑→补风切变；泥土像流体→补颗粒动力学。

## 二、攻击空气反馈体系

核心：轻不等于弱，轻等于快而重。每一击都有空气反馈，区别只在烈度——连打中每拳都有空气波纹和拳风，观众潜意识感到"每一拳都很重"。

**路径反馈（拳风/腿风）**：轻击版写"拳面前空气微弱扭曲如热浪/腿前空气轻微压缩泛白/附近发丝微动/地面微尘卷起"；重击版写"拳风如利刃切空气、碎尘被推散/腿风如鞭切出可见弧线/发丝衣袂猛然吹起/砂石四散飞溅"。

**命中气爆**：轻击=接触点荡开可见空气波纹；重击=空气撕裂出音爆、劲气骤然炸裂、环形气浪扩散、脚下碎尘震弹；终极击=环形冲击波轰然扩散、地面碎裂、碎石尘土掀飞。

**命中形态**（攻击路径决定反馈形态）：直线穿刺型→子弹状细长气穴；弧线横扫型→月牙状气刃轨迹；垂直下砸型→向两侧翻涌气帘；旋转扩散型→螺旋气旋；贴身寸劲型→接触点骤然压缩后炸开。

**被击者反馈**：格挡点气浪向两侧反弹溅射；被击者身后气浪被推挤翻涌；被推退滑行时脚下拖出尘土气轨；命中瞬间发丝衣物被气浪向前吹起。

**余波回填**：重击后路径空气回填、碎尘卷回聚拢；发丝先被吹向前再被回填气流吹回；极重击后空气残留可见震颤；双方同时出招时两股拳风碰头挤压成劲气漩涡、碎尘悬浮、发丝向两侧吹开。

**速度的空气证据**：快速留半透明残影；极快在路径上切出弧线气痕 + 残影；瞬速在拳腿前端形成锥形压缩空气层与沉闷音爆。

## 三、把物理术语转成可见证据

每个物理词都要配"观众能看到什么"，用动词与状态变化代替抽象标签。

- 抽象："真实布料物理、真实流体物理" → 可见："水花击中棉衫，沿织纹扩散，纤维变暗，湿区因增重下垂，未命中的水滴继续下落"。
- 抽象："3D 相机解算" → 可见："推轨真实穿过场景，产生前景背景视差与遮挡变化"。
- 抽象："微断裂协议启动" → 可见："裂纹从撞击点放射，随后碎片分离坠落"。

**最小物理模型**：每拍选一个主机制，最多加两个因果相关且可见的次机制。术语堆得多不等于控制强。 卡车撞柱主要是刚体冲击与金属屈服，火花尘土为次；茶水溅到亚麻主要是流体冲击与吸收，布料下垂在吸足液体之后。
