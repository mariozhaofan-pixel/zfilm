---
name: MOKE News Reader
version: 1.1.0
description: 从 MOKE SkillHub 查询 MOKE-AIGC 资讯，形成可追溯的智能体研究上下文和时间线。
license: MIT
---

# MOKE News Reader

Use this skill for recent AI news, topic scans, daily briefings, or source-grounded research from MOKE-AIGC.

## Workflow

1. Run `moke-skillhub news "<query>" --limit 20`.
2. Preserve title, source, publication time, URL, and summary for selected items.
3. Sort event-oriented requests chronologically and call out conflicting reports.
4. Clearly distinguish source facts, model inference, and missing evidence.
5. Record use with `moke-skillhub invoke moke-news-reader --version 1.1.0 --agent <agent-name> --location <workflow>`.

Do not invent missing article content or claim real-time completeness. Narrow broad queries before synthesis.
