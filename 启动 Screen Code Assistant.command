#!/bin/zsh
# 使用本机现有代理启动应用；代理服务需要先运行。
app_binary="${0:A:h}/release/mac-arm64/Screen Code Assistant.app/Contents/MacOS/Screen Code Assistant"
if pgrep -fx "$app_binary" >/dev/null; then
  print 'Screen Code Assistant 已经在运行，请切换到现有窗口。'
  exit 0
fi
export HTTP_PROXY='http://127.0.0.1:7890'
export HTTPS_PROXY="$HTTP_PROXY"
export http_proxy="$HTTP_PROXY"
export https_proxy="$HTTP_PROXY"
exec "$app_binary"
