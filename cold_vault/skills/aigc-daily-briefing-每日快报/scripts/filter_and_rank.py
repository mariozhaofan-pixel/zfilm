#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
AIGC每日快报 - 筛选与排序脚本

功能：
1. 读取收集的原始数据
2. 按规范标准筛选（时效性、信源等级、内容聚焦）
3. 按优先级排序（音频>视频>图像）
4. 去重处理（合并同技术连续报道）
5. 标注机构信息

筛选标准：
- 时间窗口：过去24小时
- 内容聚焦：AIGC核心领域（音频/视频/图像/文本/多模态）
- 信源优先级：一级≥60%
- 机构覆盖率：≥80%
- 每条字数：50-100字
"""

import json
import os
import sys
from datetime import datetime, timedelta
from pathlib import Path

# 配置路径
SCRIPT_DIR = Path(__file__).parent.parent
TEMP_DIR = SCRIPT_DIR / "temp"
OUTPUT_DIR = SCRIPT_DIR / "outputs"

# 输入输出文件
INPUT_FILE = TEMP_DIR / "collected_raw.json"
OUTPUT_FILE = TEMP_DIR / "filtered_news.json"

# 确保目录存在
TEMP_DIR.mkdir(parents=True, exist_ok=True)
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)


# 领域优先级
DOMAIN_PRIORITY = {
    'audio': 1,      # 音频生成 - 最高优先
    'video': 2,      # 视频生成
    'image': 3,      # 图像生成
    'text': 4,       # 文本生成
    'multimodal': 5, # 多模态
    'other': 6       # 其他
}

# 一级信源关键词
PRIMARY_SOURCE_KEYWORDS = [
    'arxiv.org', 'github.com', 'openai.com', 'deepmind.google',
    'blog.google', 'anthropic.com', 'meta.ai', 'stability.ai',
    'huggingface.co', 'paperswithcode.com'
]

# 二级信源关键词
SECONDARY_SOURCE_KEYWORDS = [
    '量子位', '机器之心', 'AI科技大本营', '36氪', '机器之心',
    'techcrunch.com', 'theverge.com', 'wired.com'
]


def load_raw_data():
    """加载原始收集数据"""
    if not INPUT_FILE.exists():
        print(f"[错误] 找不到输入文件: {INPUT_FILE}")
        return []
    
    with open(INPUT_FILE, 'r', encoding='utf-8') as f:
        data = json.load(f)
    
    return data.get('items', [])


def classify_domain(title, content):
    """分类内容领域"""
    text = (title + ' ' + content).lower()
    
    # 音频相关
    if any(k in text for k in ['audio', 'speech', 'tts', 'voice', 'music', '音频', '语音', '音乐']):
        return 'audio'
    
    # 视频相关
    if any(k in text for k in ['video', 'sora', 'runway', 'pika', '视频', 'motion']):
        return 'video'
    
    # 图像相关
    if any(k in text for k in ['image', 'stable diffusion', 'midjourney', 'dall-e', '图像', '生成图像', 'text-to-image']):
        return 'image'
    
    # 多模态相关
    if any(k in text for k in ['multimodal', '多模态', 'gpt-4v', 'gemini']):
        return 'multimodal'
    
    # 文本相关
    if any(k in text for k in ['llm', 'gpt', 'language model', 'text generation', '大模型', '文本生成']):
        return 'text'
    
    return 'other'


def classify_source_level(url):
    """分类信源等级"""
    if not url:
        return 3
    
    url_lower = url.lower()
    
    # 一级信源
    if any(k in url_lower for k in PRIMARY_SOURCE_KEYWORDS):
        return 1
    
    # 二级信源
    if any(k in url_lower for k in SECONDARY_SOURCE_KEYWORDS):
        return 2
    
    # 三级信源（限制使用≤20%）
    return 3


def check_time_window(publish_time, hours=24):
    """检查是否在时间窗口内"""
    try:
        # 尝试解析时间
        if isinstance(publish_time, str):
            pub_dt = datetime.fromisoformat(publish_time.replace('Z', '+00:00'))
        else:
            pub_dt = publish_time
        
        # 计算时间差
        now = datetime.now()
        diff = now - pub_dt.replace(tzinfo=None) if pub_dt.tzinfo else now - pub_dt
        
        return diff.total_seconds() <= hours * 3600
    except:
        return False


def check_content_focus(title, content):
    """检查内容是否聚焦AIGC核心"""
    text = (title + ' ' + content).lower()
    
    # 排除关键词（泛AI、非内容生成相关）
    exclude_keywords = [
        '融资', '投资', '并购', '上市', '估值',  # 资本类
        '监管', '政策', '法规', '禁令',  # 政策类
        '排名', '榜单', '市场份额',  # 排名类
        '战略', '规划', '裁员',  # 公司战略类
        '国际关系', '中美', '贸易战'  # 国际关系类
    ]
    
    for keyword in exclude_keywords:
        if keyword in text:
            return False
    
    return True


def extract_institution(title, content):
    """提取涉及机构"""
    text = title + ' ' + content
    
    # 常见机构模式
    patterns = [
        r'([A-Z][a-z]+(?:大学|学院|研究院))',  # 大学/研究院
        r'([A-Z][a-zA-Z]+团队)',  # 团队
        r'([A-Z][a-zA-Z]+)发布',  # 公司发布
        r'([A-Z][a-zA-Z]+)推出',  # 公司推出
        r'来自(.+?)团队',  # 来自某团队
        r'(OpenAI|Google|DeepMind|Meta|Anthropic|Stability AI|阿里巴巴|字节跳动|百度|腾讯|华为)',  # 知名公司
    ]
    
    institutions = []
    for pattern in patterns:
        import re
        matches = re.findall(pattern, text)
        institutions.extend(matches)
    
    return list(set(institutions)) if institutions else None


def filter_and_rank(news_list, hours=24):
    """筛选并排序"""
    filtered = []
    source_level_counts = {1: 0, 2: 0, 3: 0}
    target_count = 15  # 收集15条备选
    
    for item in news_list:
        title = item.get('title', '')
        content = item.get('content', '')
        url = item.get('url', '')
        publish_time = item.get('publish_time', '')
        
        # 1. 时间窗口检查
        if not check_time_window(publish_time, hours):
            continue
        
        # 2. 内容聚焦检查
        if not check_content_focus(title, content):
            continue
        
        # 3. 分类
        domain = classify_domain(title, content)
        source_level = classify_source_level(url)
        
        # 4. 提取机构
        institutions = extract_institution(title, content)
        
        # 5. 标注
        item['domain'] = domain
        item['source_level'] = source_level
        item['institutions'] = institutions
        item['has_institution'] = institutions is not None
        
        # 6. 统计信源等级
        source_level_counts[source_level] = source_level_counts.get(source_level, 0) + 1
        
        filtered.append(item)
        
        # 提前终止（达到目标数量）
        if len(filtered) >= target_count:
            break
    
    # 按优先级排序
    # 1. 一级信源优先
    # 2. 同等级内按领域优先级
    # 3. 同等级同领域内按时间倒序
    filtered.sort(key=lambda x: (
        -x['source_level'],  # 一级信源排前
        DOMAIN_PRIORITY.get(x['domain'], 99),
        x.get('publish_time', '')
    ), reverse=True)
    
    return filtered[:10], source_level_counts


def calculate_metrics(filtered_news):
    """计算质量指标"""
    total = len(filtered_news)
    if total == 0:
        return {}
    
    # 信源等级分布
    source_stats = {}
    for news in filtered_news:
        level = news.get('source_level', 3)
        source_stats[level] = source_stats.get(level, 0) + 1
    
    # 机构覆盖率
    has_institution = sum(1 for n in filtered_news if n.get('has_institution'))
    institution_rate = has_institution / total * 100
    
    # 一级信源占比
    primary_rate = source_stats.get(1, 0) / total * 100
    
    return {
        'total': total,
        'primary_source_rate': primary_rate,
        'institution_coverage_rate': institution_rate,
        'source_stats': source_stats
    }


def save_filtered_data(filtered_news, metrics):
    """保存筛选后的数据"""
    output_data = {
        'filter_time': datetime.now().isoformat(),
        'metrics': metrics,
        'news': filtered_news
    }
    
    with open(OUTPUT_FILE, 'w', encoding='utf-8') as f:
        json.dump(output_data, f, ensure_ascii=False, indent=2)
    
    print(f"[保存] 筛选后数据已保存至: {OUTPUT_FILE}")


def main():
    """主函数"""
    # 加载原始数据
    print("[开始] 筛选与排序...")
    raw_data = load_raw_data()
    
    if not raw_data:
        print("[提示] 无原始数据，请先运行collect_news.py收集信息")
        return 1
    
    print(f"[信息] 加载 {len(raw_data)} 条原始记录")
    
    # 筛选排序
    filtered_news, source_counts = filter_and_rank(raw_data)
    
    if not filtered_news:
        print("[警告] 筛选后无有效记录")
        return 1
    
    # 计算指标
    metrics = calculate_metrics(filtered_news)
    
    # 输出报告
    print(f"\n{'='*50}")
    print(f"[报告] 筛选结果")
    print(f"{'='*50}")
    print(f"总条目数: {metrics['total']}")
    print(f"一级信源占比: {metrics['primary_source_rate']:.1f}% (目标≥60%)")
    print(f"机构覆盖率: {metrics['institution_coverage_rate']:.1f}% (目标≥80%)")
    print(f"信源分布: 一级={source_counts.get(1,0)}, 二级={source_counts.get(2,0)}, 三级={source_counts.get(3,0)}")
    
    # 检查是否达标
    warnings = []
    if metrics['primary_source_rate'] < 60:
        warnings.append("一级信源占比未达标")
    if metrics['institution_coverage_rate'] < 80:
        warnings.append("机构覆盖率未达标")
    
    if warnings:
        print(f"\n[警告] {'; '.join(warnings)}")
    else:
        print(f"\n[达标] 所有质量指标符合规范")
    
    # 保存
    save_filtered_data(filtered_news, metrics)
    
    return 0


if __name__ == '__main__':
    sys.exit(main())
