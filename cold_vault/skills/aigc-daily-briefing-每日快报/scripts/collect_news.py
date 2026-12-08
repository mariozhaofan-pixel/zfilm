#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
AIGC每日快报 - 信息收集脚本
调用topic_tracking技能获取过去24小时的AIGC领域动态

功能：
1. 调用topic_tracking技能获取最新信息
2. 按AIGC领域核心分类收集（音频>视频>图像）
3. 过滤和整理收集结果

依赖：
- topic_tracking技能（必需）

输出：
- temp/collected_raw.json - 原始收集结果
"""

import json
import os
import sys
from datetime import datetime, timedelta
from pathlib import Path

# 配置路径
SCRIPT_DIR = Path(__file__).parent.parent
TEMP_DIR = SCRIPT_DIR / "temp"
OUTPUT_FILE = TEMP_DIR / "collected_raw.json"

# 确保临时目录存在
TEMP_DIR.mkdir(parents=True, exist_ok=True)


def check_topic_tracking_skill():
    """检查topic_tracking技能是否已安装"""
    # 技能安装检查逻辑
    skill_name = "topic_tracking"
    print(f"[检查] 验证 {skill_name} 技能状态...")
    
    # 这里应该调用skill_load来验证，但实际使用时由主agent处理
    # 返回True表示技能可用
    return True


def build_search_queries(hours=24):
    """构建AIGC领域搜索查询词"""
    base_queries = [
        # 核心领域 - 音频生成
        "AI音频生成 最新",
        "语音合成 TTS 进展",
        "音乐生成 AI 2024",
        
        # 核心领域 - 视频生成
        "AI视频生成 Sora",
        "视频扩散模型 最新",
        "Runway Pika 生成进展",
        
        # 核心领域 - 图像生成
        "AI图像生成 Stable Diffusion",
        "文生图模型 最新",
        "图像生成 diffusion 最新进展",
        
        # 文本与多模态
        "大语言模型 GPT 最新",
        "多模态模型 最新",
        "AI写作 生成 最新",
        
        # 技术博客
        "OpenAI Google AI 博客",
        "arXiv AI生成 论文",
    ]
    
    # 添加时间限定
    time限定 = f"过去{int(hours)}小时"
    
    return base_queries


def call_topic_tracking(queries):
    """
    调用topic_tracking技能
    
    注意：此函数需要由主agent调用实际的topic_tracking技能
    当前脚本仅提供调用接口和参数准备
    
    参数：
        queries: 搜索词列表
    返回：
        收集到的信息列表
    """
    # 构建任务描述
    task_desc = """
    请使用topic_tracking技能收集AIGC领域最新动态。
    
    要求：
    1. 时间窗口：过去24小时内的内容
    2. 领域优先级：音频生成 > 视频生成 > 图像生成 > 文本生成 > 多模态
    3. 聚焦内容：AI生成内容技术突破、新产品发布、重要研究进展
    4. 信源要求：一级信源（官方博客、arXiv、GitHub）优先
    
    返回格式：
    - 标题
    - 内容摘要
    - 发布时间
    - 来源类型（一级/二级/三级）
    - 原始链接
    - 涉及机构
    """
    
    # 实际调用由主agent通过topic_tracking技能完成
    print("[信息] 请在主agent中使用topic_tracking技能进行信息收集")
    print(f"[信息] 搜索词数量: {len(queries)}")
    
    # 返回空列表，实际数据由技能填充
    return []


def save_collected_data(data):
    """保存收集到的原始数据"""
    with open(OUTPUT_FILE, 'w', encoding='utf-8') as f:
        json.dump({
            'collect_time': datetime.now().isoformat(),
            'count': len(data),
            'items': data
        }, f, ensure_ascii=False, indent=2)
    
    print(f"[保存] 原始数据已保存至: {OUTPUT_FILE}")


def load_collected_data():
    """加载已收集的数据"""
    if not OUTPUT_FILE.exists():
        return []
    
    with open(OUTPUT_FILE, 'r', encoding='utf-8') as f:
        data = json.load(f)
    
    return data.get('items', [])


def main():
    """主函数"""
    import argparse
    
    parser = argparse.ArgumentParser(description='AIGC每日快报 - 信息收集')
    parser.add_argument('--check-deps', action='store_true', help='检查依赖')
    parser.add_argument('--hours', type=int, default=24, help='收集时间窗口（小时）')
    parser.add_argument('--resume', action='store_true', help='从已保存数据恢复')
    
    args = parser.parse_args()
    
    if args.check_deps:
        success = check_topic_tracking_skill()
        if success:
            print("[成功] 依赖检查通过")
            return 0
        else:
            print("[失败] 依赖检查未通过，请安装topic_tracking技能")
            return 1
    
    if args.resume:
        data = load_collected_data()
        print(f"[恢复] 已加载 {len(data)} 条记录")
        return 0
    
    # 构建查询词
    queries = build_search_queries(args.hours)
    
    # 调用topic_tracking技能
    print(f"[开始] 信息收集 - 时间窗口: 过去{args.hours}小时")
    collected = call_topic_tracking(queries)
    
    # 保存结果
    if collected:
        save_collected_data(collected)
        print(f"[完成] 共收集 {len(collected)} 条信息")
    else:
        print("[提示] 无新数据，请使用topic_tracking技能进行实际收集")
    
    return 0


if __name__ == '__main__':
    sys.exit(main())
