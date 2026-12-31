# 百度网盘书库（baidu-netdisk-books）

Sip（细品）桌面端 `sip-plugin/v2.2` 社区插件（`catalog` 类型）：在 Sip 全幅书库工作台中直接浏览百度网盘目录、搜索小说与电子书，并一键下载导入书架。

## 配置方式

1. 在 Sip 中安装并启用本插件。
2. 打开插件设置，填入你自己的 **百度网盘 Access Token**（`secret` 类型，仅保存在本机）。
3. 按需修改**起始目录**（例如 `/我的小说`）和**支持的电子书格式**（默认 `txt,epub,mobi,azw3,azw,fb2,pdf,cbz`）。

## 权限声明

- `domains`: `["pan.baidu.com", "d.pcs.baidu.com"]`
- `localNetwork`: `false`
- `fs`: `"none"`
- `secrets`: `["accessToken"]`
