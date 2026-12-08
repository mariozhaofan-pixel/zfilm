#!/usr/bin/env python3
"""
AIGC每日快报 - HTML生成脚本

根据收集的新闻生成HTML格式的简报
"""

import os
from datetime import datetime
from typing import List, Dict


# 标准化CSS样式
CSS_TEMPLATE = """
:root {
    --primary-color: #4a6bff;
    --secondary-color: #8b5cf6;
    --accent-color: #06b6d4;
    --text-primary: #1f2937;
    --text-secondary: #6b7280;
    --bg-primary: #ffffff;
    --bg-secondary: #f9fafb;
    --border-color: #e5e7eb;
    --card-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
    --gradient: linear-gradient(135deg, var(--primary-color), var(--secondary-color));
}

* { margin: 0; padding: 0; box-sizing: border-box; }

body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans CJK SC', sans-serif;
    line-height: 1.6;
    color: var(--text-primary);
    background-color: var(--bg-secondary);
    padding: 20px;
    max-width: 1000px;
    margin: 0 auto;
}

.container {
    background-color: var(--bg-primary);
    border-radius: 16px;
    box-shadow: var(--card-shadow);
    padding: 40px;
    margin-bottom: 30px;
}

.header {
    text-align: center;
    margin-bottom: 40px;
    padding-bottom: 30px;
    border-bottom: 2px solid var(--border-color);
}

.title {
    font-size: 2.5rem;
    font-weight: 700;
    background: var(--gradient);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    margin-bottom: 10px;
}

.date {
    font-size: 1.1rem;
    color: var(--text-secondary);
}

.news-item {
    margin-bottom: 30px;
    padding: 25px;
    background: var(--bg-secondary);
    border-radius: 12px;
    border-left: 4px solid var(--primary-color);
}

.news-item h3 {
    font-size: 1.3rem;
    color: var(--text-primary);
    margin-bottom: 12px;
}

.news-item p {
    color: var(--text-secondary);
    line-height: 1.8;
    margin-bottom: 8px;
}

.news-item .source {
    font-size: 0.85rem;
    color: var(--accent-color);
}

.footer {
    text-align: center;
    padding: 20px;
    color: var(--text-secondary);
    font-size: 0.9rem;
}
"""


def generate_html(news_items: List[Dict], date: str, day_number: int, output_dir: str = "outputs/简报") -> str:
    """
    生成HTML简报
    
    Args:
        news_items: 新闻条目列表
        date: 日期 (YYYY-MM-DD)
        day_number: 第几天
        output_dir: 输出目录
    
    Returns:
        生成的文件路径
    """
    # HTML头部
    html = f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>AIGC每日快报 - 第{day_number}天</title>
    <style>{CSS_TEMPLATE}</style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1 class="title">🦉 AIGC每日快报</h1>
            <p class="date">{date} · 第{day_number}天</p>
        </div>
        
        <div class="content">
"""
    
    # 添加新闻条目
    for i, item in enumerate(news_items, 1):
        title = item.get("title", f"动态{i}")
        content = item.get("content", "")
        source = item.get("source", "")
        earliest_time = item.get("earliest_time", "")
        
        html += f"""
            <div class="news-item">
                <h3>{i}. {title}</h3>
                <p>{content}</p>
                <p class="source">来源: {source} | 最早信息节点: {earliest_time}</p>
            </div>
"""
    
    # HTML尾部
    html += """
        </div>
    </div>
    
    <div class="footer">
        <p>由 AIGC Daily Briefing 技能自动生成</p>
    </div>
</body>
</html>
"""
    
    # 保存文件
    os.makedirs(output_dir, exist_ok=True)
    filename = f"{date}_第{day_number}天.html"
    filepath = os.path.join(output_dir, filename)
    
    with open(filepath, "w", encoding="utf-8") as f:
        f.write(html)
    
    return filepath


if __name__ == "__main__":
    # 测试数据
    test_items = [
        {"title": "测试动态", "content": "这是一条测试内容", "source": "测试来源", "earliest_time": "2026-04-08"}
    ]
    
    filepath = generate_html(test_items, "2026-04-08", 1)
    print(f"生成文件: {filepath}")
