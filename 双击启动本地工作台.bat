@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo ==============================================================
echo   ZFilm Studio v9.9 — 个人本地工作台一键启动器 (Windows)
echo ==============================================================

set "PY_CMD="
if exist ".venv\Scripts\python.exe" (
    set "PY_CMD=.venv\Scripts\python.exe"
) else (
    where python >nul 2>nul
    if %errorlevel%==0 (
        set "PY_CMD=python"
    ) else (
        where py >nul 2>nul
        if %errorlevel%==0 (
            set "PY_CMD=py -3"
        )
    )
)

if "%PY_CMD%"=="" (
    echo [错误] 未检测到 Python 3.10+，请先安装 Python 并勾选 Add to PATH。
    echo 下载地址: https://www.python.org/downloads/
    pause
    exit /b 1
)

%PY_CMD% -c "import fastapi, uvicorn, httpx, pydantic" >nul 2>nul
if errorlevel 1 (
    echo [提示] 首次运行检测到缺少依赖，正在自动安装 requirements.txt ...
    %PY_CMD% -m pip install -r requirements.txt
    if errorlevel 1 (
        echo [错误] 依赖安装失败，请检查网络后手动执行: pip install -r requirements.txt
        pause
        exit /b 1
    )
)

%PY_CMD% start_workbench.py %*
set "EXIT_CODE=%errorlevel%"
if not "%EXIT_CODE%"=="0" (
    echo.
    echo [提示] 本地工作台异常退出（退出码 %EXIT_CODE%），请查看上方日志。
    pause
)
exit /b %EXIT_CODE%
