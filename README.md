# luci-app-frpcox

OpenWrt LuCI web management interface for `frpc` reverse proxy client, compatible with OpenWrt 23.05, 24.10, and 25.12+ buildroot environments.

## Architecture

The package implements a pure client-side LuCI ES6 presentation layer decoupled from the underlying `frpc` UCI-to-TOML init backend via OpenWrt `rpcd` / `ubus`:

```text
+------------------------------------------------------------------+
|                        LuCI Web UI (ES6)                         |
|           htdocs/luci-static/resources/view/frpcox/*.js          |
+---------------------------------+--------------------------------+
                                  |
                         JSON-RPC (/ubus)
                                  |
         +------------------------+------------------------+
         |                        |                        |
         v                        v                        v
+-----------------+    +--------------------+    +-----------------+
|   rpcd (uci)    |    |  rpcd (service)    |    |    rpcd (rc)    |
|  frpc config    |    |  procd status/PID  |    |  init control   |
+--------+--------+    +---------+----------+    +--------+--------+
         |                       |                        |
         v                       v                        v
  /etc/config/frpc      procd instance state      /etc/init.d/frpc
         |                                                |
         +-----------------------+------------------------+
                                 |
                                 v
                        /var/etc/frpc.toml
                                 |
                                 v
                          /usr/bin/frpc
```

- **Frontend Modules**: Pure ES6 views under `htdocs/luci-static/resources/view/frpcox/` (`common.js`, `overview.js`, `settings.js`, `guide.js`), relying exclusively on native LuCI APIs (`view`, `form`, `uci`, `rpc`, `dom`, `poll`, `tools.widgets`) and CSS custom properties for Light/Dark mode.
- **Declarative Routing**: `root/usr/share/luci/menu.d/luci-app-frpcox.json` registers three-level routes under `admin/services/frpcox` (`overview`, `settings`, `guide`).
- **Least-Privilege ACL**: `root/usr/share/rpcd/acl.d/luci-app-frpcox.json` restricts access to `/etc/passwd`, `/etc/group`, `service.list`, `rc.init`, and `frpc` UCI read/write scopes.
- **UCI Contract**: Retains `/etc/config/frpc` as the storage layer (`common`, `init`, and proxy/visitor `conf` sections), allowing `/etc/init.d/frpc` to compile UCI keys into `/var/etc/frpc.toml` (`0600`) on `procd` reload triggers.

## Build Specifications

| Parameter | Value |
| :--- | :--- |
| Package Name | `luci-app-frpcox` |
| Package Version | `1.26.12` (`1.yy.mm`) |
| Architecture | `all` (`LUCI_PKGARCH:=all`) |
| Section / Category | `luci` / `LuCI -> 3. Applications` |
| Runtime Dependencies | `+luci-base`, `+frpc` |
| Menu Route | `admin/services/frpcox` |
| RPCD ACL Group | `luci-app-frpcox` |
| UCI Config Target | `/etc/config/frpc` |
| License | `Apache-2.0` |

## Repository Structure

```text
.
├── .gitignore                                    # Build artifact and host metadata exclusions
├── Makefile                                      # OpenWrt package definition (luci.mk)
├── README.md                                     # Developer documentation
├── htdocs/
│   └── luci-static/resources/view/frpcox/
│       ├── common.js                             # Scoped CSS, option schemas, validators, and RPC helpers
│       ├── overview.js                           # Service status dashboard and proxy/visitor GridSection
│       ├── settings.js                           # Tabbed UCI client and startup configuration form
│       └── guide.js                              # Deployment walkthrough and TOML mapping examples
├── root/
│   └── usr/share/
│       ├── luci/menu.d/luci-app-frpcox.json      # Declarative LuCI menu definition
│       └── rpcd/acl.d/luci-app-frpcox.json       # RPCD access control policy
└── po/                                           # Gettext templates and compiled-on-build translations
    ├── templates/frpcox.pot
    ├── zh_Hans/frpcox.po
    ├── zh_Hant/frpcox.po
    └── ...
```

## Integration & Compilation

### 1. Add Package to OpenWrt Buildroot

Clone the repository into the OpenWrt `package/` directory:

```bash
cd /path/to/openwrt
git clone https://github.com/permails/luci-app-frpcox.git package/luci-app-frpcox
```

### 2. Configure via menuconfig

Update feeds and select the package:

```bash
./scripts/feeds update -a
./scripts/feeds install -a
make menuconfig
```

Select:

```text
LuCI --->
  3. Applications --->
    <*> luci-app-frpcox
```

### 3. Compile

Build the package (`.ipk` or `.apk` depending on OpenWrt release):

```bash
make package/luci-app-frpcox/compile V=s
```

## Implementation Notes

- **UCI Key Constraints**: UCI option names cannot contain dots (`.`). All structured TOML keys (for example `transport.tls.enable`, `auth.tokenSource.exec.command`, `webServer.tls.certFile`) are mapped through flat UCI-safe option names and translated by `/etc/init.d/frpc`.
- **Cross-Field & Plugin Semantics**: Conditional visibility uses `mergeDepends()` to combine tab-level and option-level dependencies without overwriting constraints. Bridge/tunnel plugins (`https2http`, `https2https`, `http2https`, `http2http`, `tls2raw`, `socks5`, `static_file`, `unix_domain_socket`) enforce plugin-specific field validation; when a plugin is active on a proxy, `local_ip` and `local_port` are bypassed by `/etc/init.d/frpc` in favor of plugin target options.
- **Hidden Section Fields**: UCI `removeIfPresent` and `guardUciDeleteNotFound` prevent `ubus code 4` batch-delete errors when inactive dependent options are unset during save.

## License

Licensed under the Apache License, Version 2.0.
