# 🤝 参与共建指南（Contributing to ZFilm Studio）

感谢你关注并希望参与 **ZFilm Studio** 的开源共建！我们开放 ZFilm 的完整前后端架构、三级智能路由工程、FTS5 知识库与冷存语料研究底座，期待与更多开发者、AI 导演、编剧和视觉创作者一起，为 AIGC 影视生成生态出一份力。

> [!IMPORTANT]
> 本项目采用 **[ZFilm 非商业开源协作许可证 v1.0](LICENSE)**：欢迎一切非商业开源共建、学习交流与 PR 提交；**严禁未经授权用于任何商业用途**。如需商业授权、企业合作或加入核心共建群，请联系作者微信：**`MARIOZHAOFAN`**。

---

## 一、欢迎贡献的方向

1. **后端架构与路由引擎优化**（`zfilm_router_v51.py`、`zfilm_opus_backend.py`、`zfilm_live_audit_gateway.py`）
   - 更精准的多模态意图识别、分镜/编剧上下文压缩、Prompt Cache 命中率优化；
   - 适配更多开源/闭源大模型上游（兼容 OpenAI `/v1/responses`、Anthropic Messages 等协议）。
2. **前端工作台与后台体验打磨**（`zfilm_web_ui.html`、`zfilm_admin_ui.html`）
   - 分镜时间轴预览、资产台账交互、审计可视化与移动端适配优化。
3. **影视知识库与视听规则卡提纯**（`kb_seed/`、`docs/KNOWLEDGE_BASE_AND_VAULT.md`）
   - 基于 `cold_vault/` 语料或实战影视经验，补充更高密度、无第三方厂商词泄露的导演/编剧/美术/审片规则卡。
4. **文档与部署生态**（`README.md`、`deploy/`、`Dockerfile`）
   - 完善不同操作系统、Docker 及云主机的一键部署与排错指南。

---

## 二、提交 PR 前的必备检查

1. **Fork 本仓库并创建特性分支**：
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. **保持零密钥与零隐私底线（必须通过！）**：
   提交前务必运行全仓安全扫描与本地初始化自检：
   ```bash
   python scripts/verify_zero_secrets.py
   python scripts/bootstrap_dev.py --init-only --no-create-env --data-dir ./tmp_verify_data
   ```
   确认 `verify_zero_secrets.py` 输出 `findings=0` 后删除临时目录 `./tmp_verify_data`。
3. **语法与变更说明**：
   - Python 文件请确认 `python -m py_compile <file>` 0 报错；
   - 前端改动请说明验证步骤（建议附截图）；
   - 请勿提交 `.env`、`*.db`、`*.sqlite`、`data/` 或任何个人密钥/服务器 IP。

---

## 三、合作与联系

- **提交问题与建议**：欢迎直接在本仓库提 [GitHub Issue](https://github.com/mariozhaofan-pixel/zfilm/issues)；
- **商业授权 / 深度共建 / 加入交流**：请联系版权所有人微信 **`MARIOZHAOFAN`**（请注明来意）。
