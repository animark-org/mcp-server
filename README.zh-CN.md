# Animark MCP Server

[English](README.md) · **简体中文**

`@animark-org/mcp` 是开源、零混淆的轻量级 stdio ↔ HTTPS 协议桥接器，把 Claude Code、Cursor、Windsurf、Cline 等 MCP 客户端接入 [Animark](https://www.animark.org)，让 AI 助手可以绘制、校验、审计、渲染并保存图表（40 种类型）。

本仓库即完整的客户端。解析、布局与渲染在 Animark 服务端完成，不在本仓库内。

用该桥接器可以画出的图（示例为虚构内容，[源码](assets/readme/hero.animark)）：

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/animark-org/mcp-server/main/assets/readme/hero-dark.png">
  <img alt="OAuth 2.0 登录时序图" src="https://raw.githubusercontent.com/animark-org/mcp-server/main/assets/readme/hero-light.png" width="640">
</picture>

## 快速开始

需要 Node.js 20 或更高版本。在项目目录执行：

```bash
npx @animark-org/mcp@latest init
```

该命令在 `./.mcp.json`（Claude Code）与 `./.cursor/mcp.json`（Cursor）中写入 `animark` 条目，保留原有内容，并为改动过的文件生成备份。

| 选项 | 作用 |
|---|---|
| `--client claude-code\|cursor\|all` | 指定客户端（默认 `all`） |
| `--global` | 改写 `~/.claude.json` 与 `~/.cursor/mcp.json` |
| `--dry-run` | 仅预览改动 |
| `--uninstall` | 移除条目 |

也可手动配置：

```json
{
  "mcpServers": {
    "animark": {
      "command": "npx",
      "args": ["-y", "@animark-org/mcp@latest"]
    }
  }
}
```

分步指南（英文）：[Claude Code](docs/claude-code.md) · [Cursor](docs/cursor.md) · [Windsurf 与 Cline](docs/windsurf-and-cline.md)

## 工具

| 工具 | 用途 | 需要 API Key |
|---|---|---|
| `list_diagram_types` | 全部图表类型及最小示例 | 否 |
| `validate_dsl` | 解析 DSL，按行报错；可选 `style` 样式告警 | 否 |
| `lint_architecture` | 架构反模式检查 | 否 |
| `render_diagram` | 静态 SVG、PNG 预览（如可用）与 Studio 链接；可选 `theme`（`paper` / `paper-dark` / `light` / `dark`）和 `colorMode`（`semantic` / `literal`） | 否 |
| `sync_to_cloud` | 保存图表到工作区 | 是 |
| `list_workspaces` | 列出可写入的工作区 | 是 |

另提供提示词 `diagramming_guidelines`：图表类型选择、DSL 约束与「先校验后渲染」流程（[源码](src/rules.ts)）。

## Agent Skill（`skills/animark`）

仓库内置一个 [Agent Skill](skills/animark/SKILL.md)，指导编码助手走完整个流程：读取真实源码、从 40 种图型中选型、校验并修复直至通过、保存为 `.animark` 文件。它依赖上表中的工具，请先完成 MCP 服务配置（[快速开始](#快速开始)）。

**Skills CLI**

```bash
npx skills add animark-org/mcp-server
```

**Claude Code**（从本仓库的克隆中复制）

```bash
# 单个项目（在项目根目录执行）
mkdir -p .claude/skills && cp -R /path/to/mcp-server/skills/animark .claude/skills/

# 或全局（所有项目）
mkdir -p ~/.claude/skills && cp -R /path/to/mcp-server/skills/animark ~/.claude/skills/
```

**Cursor**

```bash
mkdir -p .cursor/skills && cp -R /path/to/mcp-server/skills/animark .cursor/skills/
```

## 配置

| 变量 | 默认值 | 用途 |
|---|---|---|
| `ANIMARK_API_URL` | `https://www.animark.org/api/mcp` | 端点（自托管或网关，仅支持 HTTPS） |
| `ANIMARK_API_KEY` | 无 | API 令牌（头像菜单 → **API 令牌**，或 https://www.animark.org/settings/tokens），拥有账号写权限，切勿提交到仓库 |
| `ANIMARK_MCP_OUTPUT_DIR` | 工作目录 | `outputPath` 的根目录 |

1.x 的 `ANIMARK_API_BASE_URL` 与 `ANIMARK_API_TOKEN` 仍然有效。

## 额度

云端端点按每分钟请求数限流。不设 `ANIMARK_API_KEY` 时按 IP 地址计，同一出口的用户共用；带令牌时按账号计，上限取决于套餐。当前数值见网站的[额度表](https://www.animark.org/docs/integrations/mcp-server#云端端点额度-每分钟请求数)。

## 安全承诺

- **单一出站目标：** 服务进程仅请求 `https://www.animark.org`（除非你设置了 `ANIMARK_API_URL`），拒绝重定向。
- **不读源码：** 绝不打开或遍历你的项目源码目录。
- **不采集环境变量：** 仅读取上表中的变量；其中只有 API Key 会随 `Authorization` 请求头发送。
- **无遥测、无子进程、无混淆。**
- **写入范围有限：** 你通过 `outputPath` 指定的 `.svg`，以及执行 `init` 时的客户端配置文件。
- **可固定版本：** `@animark-org/mcp@<版本号>`（`init` 写入的就是它自身的精确版本），传递依赖由 `npm-shrinkwrap.json` 锁定。

**哪些内容会离开本机：** 每次工具调用的参数，包括图表文本。读过代码的 AI 助手可能把服务名、表名或主机名写进图表。用于涉密系统前请阅读 [docs/enterprise-security.md](docs/enterprise-security.md)。

## 从源码运行

```bash
git clone https://github.com/animark-org/mcp-server.git
cd mcp-server
npm ci && npm run build && npm test
```

然后在客户端中配置 `"command": "node", "args": ["/绝对路径/mcp-server/bin/animark-mcp.js"]`。

## 从 1.x 升级

2.0.0 用本桥接器替换了本地打包的服务端。`init` 现仅支持 Claude Code 与 Cursor，默认写项目级文件，不再安装规则文件。详见 [CHANGELOG.md](CHANGELOG.md)。

## 反馈与安全

- 桥接器与客户端配置：[本仓库 Issue](https://github.com/animark-org/mcp-server/issues/new/choose)
- 通用图表排版与渲染问题：[animark-org/animark](https://github.com/animark-org/animark/issues/new/choose)
- 安全漏洞请私下报告，见 [SECURITY.md](SECURITY.md)

## 许可

[MIT](LICENSE)。许可范围仅限本桥接器，不包括托管的 Animark 服务。名称与标识见 [TRADEMARKS.md](TRADEMARKS.md)。
