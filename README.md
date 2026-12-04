# 本地智能体（零依赖）

一个本地 Node 转发服务 + 原生前端页面。API Key 只存在后端，浏览器里永远看不到。

## 启动

1. 需要 Node.js 20 或更高（`node -v` 确认）
2. 打开 `.env`，在 `API_KEY=` 后面填上你的 key
3. 执行

```powershell
cd D:\self\local-agent
node server.mjs
```

4. 浏览器打开 http://127.0.0.1:3210

## 历史对话

左侧栏列出所有会话，点击切换，刷新或关掉浏览器再打开都还在。

- 存档位置：浏览器 localStorage，键名 `local-agent.convos.v1`，只在本机、只在这个浏览器里。
- 首条用户消息自动成为会话标题，鼠标悬停在会话上点 × 可删除（不可恢复）。
- 最多保留 200 条会话；localStorage 大约 5MB，聊得特别多时可能存不下（页面会提示）。
- 换浏览器、换域名端口、清理浏览器数据都会看不到旧记录。
- 「＋ 新会话」开始新的一轮；旧会话的消息不会带进新会话的上下文。

## 换模型

只改 `.env` 里的两行，改完重启进程：

| 服务商 | BASE_URL | MODEL |
| --- | --- | --- |
| LongCat（美团） | https://api.longcat.chat/openai/v1 | LongCat-2.5 |
| DeepSeek | https://api.deepseek.com/v1 | deepseek-chat |
| 通义千问 | https://dashscope.aliyuncs.com/compatible-mode/v1 | qwen-plus |
| 月之暗面 | https://api.moonshot.cn/v1 | moonshot-v1-8k |
| 智谱 | https://open.bigmodel.cn/api/paas/v4 | glm-4-flash |

LongCat 的 key 在 https://longcat.chat 控制台创建，格式就是普通 Bearer key。
它默认开启「深度思考」，首批字会等得久一点；想关掉就再加一行 `THINKING=off`（可选值 `on` / `off` / 不写）。
注意它不支持自定义 temperature（思考开/关时分别固定 1.0 / 0.7，传了也会被覆盖）。

## 自检

```powershell
curl.exe http://127.0.0.1:3210/api/health
```

返回 `"hasKey":true` 说明 key 读到了。

再发一条真请求：

```powershell
curl.exe -N -X POST http://127.0.0.1:3210/api/chat -H "Content-Type: application/json" -d "{\"messages\":[{\"role\":\"user\",\"content\":\"你好\"}]}"
```

看到一行行 `data: {...}` 就通了。

## 目录

```
server.mjs          Node 服务：读 .env、转发 SSE、托管静态页
.env                你的配置（含 key，不要提交到 git）
.env.example        配置模板
public/index.html   聊天界面
```

## 常见错误

| 现象 | 原因 |
| --- | --- |
| 401 | key 错 / .env 没读到 / 多余引号或空格 |
| 402 | 账户余额不足（DeepSeek 常见） |
| 404 | BASE_URL 路径不对（LongCat 是 /openai/v1，DeepSeek 是 /v1） |
| 502 连接上游失败 | 地址错，或被代理软件干扰 |
| 页面 404 | 文件必须在 public/ 目录下 |

## 安全

默认只监听 127.0.0.1，局域网内其他机器访问不到。
不要改成 0.0.0.0 直接公网暴露——它没有做任何鉴权。
