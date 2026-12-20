# dsh-ycr-optimize-pipsource

给 DeepSeek Harness 的轻量包源提醒：向系统提示词加入常驻规则，让 Agent 执行 pip install、pip download、pip wheel 时第一次就用清华 PyPI 镜像，不先探测官方 PyPI，失败也不静默回退。仅提示词层提醒，不修改 pip 配置、不拦截命令、不联网；支持自定义 indexUrl。

**中文** | [English](#english)

## 中文

### 作用

插件启用后，为当前 DSH profile 的系统提示词注册一个固定段 `ycr:optimize-pipsource`。Agent 会看到一条明确规则：

- 执行 `pip install`、`pip download`、`pip wheel` 等会访问包索引的 pip 操作时，首次就显式传入 `--index-url https://pypi.tuna.tsinghua.edu.cn/simple`，例如 `python -m pip install --index-url https://pypi.tuna.tsinghua.edu.cn/simple <package>`；使用目标环境的解释器。
- 不先探测官方 PyPI，也不把 `--extra-index-url` 当作有序回退——pip 不保证索引的查询顺序。
- 用户明确指定其他源、私有源或依赖锁定的 URL 时，遵从用户。
- 镜像失败时报告实际错误，不静默切换到官方 PyPI；只有用户同意或事先允许时才回退。

插件不修改 pip 配置或环境变量，不代理、拦截或重写命令，不发起网络请求，也不保存状态或凭据。

### 安装

要求 DSH `^0.3.0-rc.4`。在 DSH 中打开 **Plugins → Add plugin**，选择本目录。本地目录安装记录的是链接，请把仓库放在不会随意移动的位置。

规则对随后组装的请求生效；停用或卸载后，下一次成功完成的系统提示词组装会撤回该规则（若在撤回提交前重启，恢复的旧历史可能仍保留它）。

### 配置

默认无需配置。要更换镜像地址，在 **profile 的** `cordis.patch.yml` 中覆盖这一行（不要修改本仓库的 bundle patch）：

```yaml
- id: ycr-optimize-pipsource
  name: dsh-ycr-optimize-pipsource
  config:
    indexUrl: https://pypi.tuna.tsinghua.edu.cn/simple
```

`indexUrl` 必须是不含内嵌凭据的 HTTP(S) 地址，并会原样写入系统提示词。这里的配置只改变提醒文案，不等于设置 pip 的全局源。

### 范围与限制

这是**提示词级提醒**，不是强制拦截：Agent 仍可能忽略规则、在脚本中间接调用 pip，或在获得授权后回退。需要硬性保证时，请另行设置 pip 的全局索引。规则只覆盖 pip；`uv`、Poetry、PDM 等其他安装器不在范围内。

### 开发

```sh
npm test
```

测试使用 Node 内置运行器；CI 在 Node 20 和 22 上运行。`lib/index.js` 注册提示词，`cordis.patch.yml` 是 DSH bundle patch，`locale/*.json` 和 `icon.svg` 提供插件管理器显示信息，`test/plugin.test.mjs` 覆盖规则、配置校验及清单一致性。

## English

A lightweight package-index reminder for DeepSeek Harness: make the agent use the Tsinghua PyPI mirror on its first pip operation, rather than trying the official index and switching only after a failure.

### What it does

While enabled, the plugin registers one static system-prompt section, `ycr:optimize-pipsource`, for the current DSH profile. The agent sees a clear rule:

- For index-backed pip operations (`pip install`, `pip download`, `pip wheel`), pass `--index-url https://pypi.tuna.tsinghua.edu.cn/simple` explicitly on the first attempt, for example `python -m pip install --index-url https://pypi.tuna.tsinghua.edu.cn/simple <package>`; use the target environment's interpreter.
- Do not probe official PyPI first, and do not use `--extra-index-url` as an ordered fallback: pip does not guarantee index query order.
- Respect an explicit user request for another index, a private index, or a dependency-pinned URL.
- If the mirror fails, report the actual error and do not silently fall back to official PyPI; fall back only when the user approves or has already allowed it.

The plugin does not change pip configuration or environment variables, proxy, intercept, or rewrite commands, make network requests, or store state or credentials.

### Installation

Requires DSH `^0.3.0-rc.4`. In DSH, open **Plugins → Add plugin** and select this directory. A local-directory install records a link, so keep the repository in a stable location.

The rule applies to subsequently assembled requests. After disabling or uninstalling, the next successfully assembled system prompt retires it (if the app restarts before that retirement is committed, resumed history may still contain it).

### Configuration

No configuration is required. To use another mirror, override this row in the **profile's** `cordis.patch.yml` (not the bundle patch in this repository):

```yaml
- id: ycr-optimize-pipsource
  name: dsh-ycr-optimize-pipsource
  config:
    indexUrl: https://pypi.tuna.tsinghua.edu.cn/simple
```

`indexUrl` must be an HTTP(S) URL without embedded credentials; it is written verbatim into the system prompt. This setting changes the reminder text only, not the global pip index.

### Scope and limitations

This is a **prompt-level reminder**, not enforcement. An agent may still ignore it, invoke pip indirectly from a script, or fall back with permission. For a hard guarantee, configure pip's global index separately. Only pip is covered; `uv`, Poetry, PDM, and other installers are out of scope.

### Development

```sh
npm test
```

Tests use Node's built-in runner; CI runs them on Node 20 and 22. `lib/index.js` registers the prompt section, `cordis.patch.yml` is the DSH bundle patch, `locale/*.json` and `icon.svg` provide Plugin Manager display metadata, and `test/plugin.test.mjs` covers the rule, config validation, and manifest consistency.

## License

[MIT](LICENSE) © dsh-ycr-optimize-pipsource contributors
