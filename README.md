# 百度网盘书库（baidu-netdisk-books）

Sip（细品）桌面端 `sip-plugin/v2.2` 社区插件（`catalog` 类型）：在 Sip 全幅书库工作台中直接浏览百度网盘目录、搜索小说与电子书，并一键下载导入书架。

## 怎么获取百度网盘 Access Token（二选一）

### 方式一：让你的 AI 助手帮你搞定（推荐，零门槛）

直接复制下面这段话发给你的 AI 助手（Claude Code / Codex / OpenClaw 等）：

> 我在 Sip（细品）里装了「百度网盘书库」插件，需要一个带 `netdisk` 权限的百度网盘开放平台 `access_token`。
> 请先检查我电脑上有没有现成的 `baidu-netdisk-mcp` 等百度网盘登录态可以读取；如果没有，请一步步引导我去百度网盘开放平台（`https://pan.baidu.com/union/console/createapp`）创建应用并完成一次浏览器 OAuth 授权，拿到 `access_token` 后发给我填入 Sip。

### 方式二：自己手动申请（约 2 分钟）

1. 打开百度网盘开放平台控制台：[创建应用](https://pan.baidu.com/union/console/createapp)，新建一个「软件」或「个人工具」应用，拿到 **AppKey**（与 AppSecret）。
2. 在浏览器打开下面的授权链接（把 `你的AppKey` 替换成上一步拿到的 AppKey）：
   ```text
   https://openapi.baidu.com/oauth/2.0/authorize?response_type=token&client_id=你的AppKey&redirect_uri=oob&scope=basic,netdisk
   ```
3. 登录你的百度账号并点「确认授权」，跳转后的页面地址栏里就会出现 `access_token=...`（到 `&` 之前的那一串）。
4. 把这串 `access_token` 复制粘贴到 Sip「百度网盘书库」插件设置的 **百度网盘 Access Token** 里，点「测试连接」即可。

> 说明：百度网盘官方 `access_token` 有效期通常为 30 天；过期后重新授权获取一串替换即可。

## 其他可选配置

- **起始目录**（`rootDir`）：默认 `/`，如果你只想看特定文件夹（比如 `/我的小说`），填对应路径即可。
- **支持的电子书格式**（`formats`）：默认 `txt,epub,mobi,azw3,azw,fb2,pdf,cbz`。

## 权限声明

- `domains`: `["pan.baidu.com", "d.pcs.baidu.com"]`
- `localNetwork`: `false`
- `fs`: `"none"`
- `secrets`: `["accessToken"]`
