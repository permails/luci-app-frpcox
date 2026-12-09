// SPDX-License-Identifier: Apache-2.0
// Copyright (C) 2026 permails <logo@permails.com>

'use strict';
'require baseclass';
'require form';
'require uci';
'require rpc';
'require tools.widgets as widgets';

/*
 * Important:
 *
 * This LuCI module writes UCI options into /etc/config/frpc.
 * UCI option names must not contain ".".
 *
 * Therefore we keep UCI-safe option names here, then let init/generator script
 * convert them to frp TOML keys, for example:
 *
 *   server_addr          -> serverAddr
 *   server_port          -> serverPort
 *   protocol             -> transport.protocol
 *   wire_protocol        -> transport.wireProtocol
 *   tls_enable           -> transport.tls.enable
 *   token                -> auth.token
 *   admin_addr           -> webServer.addr
 *   use_encryption       -> transport.useEncryption
 *   use_compression      -> transport.useCompression
 *   sk                   -> secretKey
 *
 * Do NOT use option names like "transport.protocol" in LuCI form options.
 */

/*
 * Debug-only TOML mapping. Keep these TOML: hints in the JS source for
 * troubleshooting generated configs, but do not show them in LuCI form text
 * and do not wrap them in _().
 *
 * common.client_id -> TOML: clientID
 * common.user -> TOML: user
 * common.server_addr -> TOML: serverAddr
 * common.server_port -> TOML: serverPort
 * common.nat_hole_stun_server -> TOML: natHoleStunServer
 * common.login_fail_exit -> TOML: loginFailExit
 * common.dns_server -> TOML: dnsServer
 * common.start -> TOML: start
 * common.udp_packet_size -> TOML: udpPacketSize
 * common.includes -> TOML: includes
 * common.authentication_method -> TOML: auth.method
 * common.token -> TOML: auth.token
 * common.auth_additional_scopes -> TOML: auth.additionalScopes
 * common.token_source_type -> TOML: auth.tokenSource.type
 * common.token_source_file_path -> TOML: auth.tokenSource.file.path
 * common.token_source_exec_command -> TOML: auth.tokenSource.exec.command
 * common.token_source_exec_args -> TOML: auth.tokenSource.exec.args
 * common.token_source_exec_env -> TOML: auth.tokenSource.exec.env
 * common.oidc_client_id -> TOML: auth.oidc.clientID
 * common.oidc_client_secret -> TOML: auth.oidc.clientSecret
 * common.oidc_audience -> TOML: auth.oidc.audience
 * common.oidc_scope -> TOML: auth.oidc.scope
 * common.oidc_token_endpoint_url -> TOML: auth.oidc.tokenEndpointURL
 * common.oidc_additional_endpoint_params -> TOML: auth.oidc.additionalEndpointParams
 * common.oidc_trusted_ca_file -> TOML: auth.oidc.trustedCaFile
 * common.oidc_insecure_skip_verify -> TOML: auth.oidc.insecureSkipVerify
 * common.oidc_proxy_url -> TOML: auth.oidc.proxyURL
 * common.dial_server_timeout -> TOML: transport.dialServerTimeout
 * common.dial_server_keepalive -> TOML: transport.dialServerKeepalive
 * common.http_proxy -> TOML: transport.proxyURL
 * common.pool_count -> TOML: transport.poolCount
 * common.tcp_mux -> TOML: transport.tcpMux
 * common.tcp_mux_keepalive_interval -> TOML: transport.tcpMuxKeepaliveInterval
 * common.protocol -> TOML: transport.protocol
 * common.wire_protocol -> TOML: transport.wireProtocol
 * common.connect_server_local_ip -> TOML: transport.connectServerLocalIP
 * common.heartbeat_interval -> TOML: transport.heartbeatInterval
 * common.heartbeat_timeout -> TOML: transport.heartbeatTimeout
 * common.tls_enable -> TOML: transport.tls.enable
 * common.tls_cert_file -> TOML: transport.tls.certFile
 * common.tls_key_file -> TOML: transport.tls.keyFile
 * common.tls_trusted_ca_file -> TOML: transport.tls.trustedCaFile
 * common.tls_server_name -> TOML: transport.tls.serverName
 * common.disable_custom_tls_first_byte -> TOML: transport.tls.disableCustomTLSFirstByte
 * common.quic_keepalive_period -> TOML: transport.quic.keepalivePeriod
 * common.quic_max_idle_timeout -> TOML: transport.quic.maxIdleTimeout
 * common.quic_max_incoming_streams -> TOML: transport.quic.maxIncomingStreams
 * common.admin_addr -> TOML: webServer.addr
 * common.admin_port -> TOML: webServer.port
 * common.admin_user -> TOML: webServer.user
 * common.admin_pwd -> TOML: webServer.password
 * common.admin_tls_enable -> TOML: webServer.tls (controls certFile/keyFile emission)
 * common.admin_tls_cert_file -> TOML: webServer.tls.certFile
 * common.admin_tls_key_file -> TOML: webServer.tls.keyFile
 * common.assets_dir -> TOML: webServer.assetsDir
 * common.pprof_enable -> TOML: webServer.pprofEnable
 * common.feature_gates -> TOML: featureGates
 * common.virtual_net_address -> TOML: virtualNet.address
 * common.store_path -> TOML: store.path
 * common.metadatas -> TOML: metadatas
 * common.log_file -> TOML: log.to
 * common.log_level -> TOML: log.level
 * common.log_max_days -> TOML: log.maxDays
 * common.disable_log_color -> TOML: log.disablePrintColor
 * conf.name -> TOML: proxies[].name / visitors[].name
 * conf.type -> TOML: proxies[].type / visitors[].type
 * conf.enabled -> TOML: proxies[].enabled / visitors[].enabled
 * conf.local_ip -> TOML: proxies[].localIP
 * conf.local_port -> TOML: proxies[].localPort
 * conf.remote_port -> TOML: proxies[].remotePort
 * conf.custom_domains -> TOML: proxies[].customDomains
 * conf.subdomain -> TOML: proxies[].subdomain
 * conf.locations -> TOML: proxies[].locations
 * conf.http_user -> TOML: proxies[].httpUser
 * conf.http_pwd -> TOML: proxies[].httpPassword
 * conf.route_by_http_user -> TOML: proxies[].routeByHTTPUser
 * conf.host_header_rewrite -> TOML: proxies[].hostHeaderRewrite
 * conf.request_headers -> TOML: proxies[].requestHeaders.set
 * conf.response_headers -> TOML: proxies[].responseHeaders.set
 * conf.multiplexer -> TOML: proxies[].multiplexer
 * conf.group -> TOML: proxies[].loadBalancer.group
 * conf.group_key -> TOML: proxies[].loadBalancer.groupKey
 * conf.health_check_type -> TOML: proxies[].healthCheck.type
 * conf.health_check_url -> TOML: proxies[].healthCheck.path
 * conf.health_check_headers -> TOML: proxies[].healthCheck.httpHeaders
 * conf.sk -> TOML: proxies[].secretKey / visitors[].secretKey
 * conf.allow_users -> TOML: proxies[].allowUsers
 * conf.server_user -> TOML: visitors[].serverUser
 * conf.server_name -> TOML: visitors[].serverName
 * conf.bind_addr -> TOML: visitors[].bindAddr
 * conf.bind_port -> TOML: visitors[].bindPort
 * conf.visitor_protocol -> TOML: visitors[].protocol
 * conf.keep_tunnel_open -> TOML: visitors[].keepTunnelOpen
 * conf.fallback_to -> TOML: visitors[].fallbackTo
 * conf.plugin -> TOML: proxies[].plugin.type / visitors[].plugin.type
 */

const FRPCOX_CSS = `
/* ── Top-Level Segmented Navigation Bar (#maincontent ul.tabs) ── */
#tabmenu > ul.tabs:has(> li:only-child) {
	display: none;
}

#maincontent ul.tabs {
	display: flex;
	flex-wrap: wrap;
	gap: 4px;
	margin: 0 0 14px 0 !important;
	padding: 4px;
	list-style: none;
	border-radius: 8px;
	background: var(--background-color-medium);
	background: color-mix(in srgb, var(--background-color-low) 60%, var(--background-color-high));
	border: 1px solid var(--border-color-low);
	background-image: none !important;
	background-size: auto !important;
}

#maincontent ul.tabs > li {
	height: auto !important;
	max-width: none !important;
	margin: 0 !important;
	border-radius: 6px;
	border: 1px solid transparent;
	background: transparent;
	background-image: none !important;
	color: var(--text-color-medium);
	transition: background-color 0.15s ease, color 0.15s ease;
}

#maincontent ul.tabs > li > a {
	display: block;
	padding: 6px 14px;
	line-height: 1.4;
	font-size: 13.5px;
	font-weight: 500;
	border-radius: 6px;
	background: transparent !important;
	border: none !important;
	color: inherit;
	text-decoration: none;
}

#maincontent ul.tabs > li:not(.active):hover {
	background: var(--background-color-high);
	background-image: none !important;
	color: var(--primary-color-high);
}

#maincontent ul.tabs > li.active {
	background: var(--background-color-high);
	background-image: none !important;
	border-color: var(--border-color-low);
	color: var(--primary-color-low);
	font-weight: 600;
	box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
}

#maincontent ul.tabs > li.active > a {
	color: inherit !important;
	font-weight: 600;
}

:root[data-darkmode="true"] #maincontent ul.tabs > li.active {
	color: var(--primary-color-high);
}

/* ── Map Root Layouts (Split Overview vs Settings Form Card) ── */
.frpcox-view > h2 {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 10px;
	margin-top: 0;
	margin-bottom: 6px;
}

.frpcox-view > .cbi-map-descr {
	font-size: 13px;
	color: var(--text-color-medium);
	margin: 0 0 16px 0;
}

.frpcox-view.frpcox-view-split {
	background: transparent;
	border: none;
	border-radius: 0;
	padding: 0;
	margin: 0;
	box-shadow: none;
}

.frpcox-view.frpcox-view-settings,
.frpcox-panel,
#cbi-frpc-conf {
	border-radius: 10px;
	padding: 18px 20px;
	margin: 0 0 16px 0;
	background: var(--background-color-medium);
	background: color-mix(in srgb, var(--background-color-low) 60%, var(--background-color-high));
	border: 1px solid var(--border-color-low);
	box-sizing: border-box;
}

.frpcox-view.frpcox-view-settings > .cbi-section {
	background: transparent;
	border: none;
	padding: 0;
	margin: 0;
}

.frpcox-view.frpcox-view-settings > .cbi-section > h3 {
	display: none;
}

#frpcox_service_badge {
	font-size: 12px;
	padding: 3px 10px;
	line-height: 1.4;
}

/* ── Status Panel Header & Toolbar ── */
.frpcox-header-bar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 10px;
	margin-bottom: 12px;
}

.frpcox-header-bar > h3 {
	margin: 0 !important;
	padding: 0 !important;
	border: none !important;
	font-size: 15px;
	font-weight: 600;
	color: var(--text-color-high);
}

.frpcox-toolbar {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 8px;
}

.frpcox-toolbar .cbi-button {
	min-height: 30px;
	padding: 0 12px;
	font-size: 12.5px;
	font-weight: 500;
	border-radius: 6px;
}

.frpcox-toolbar .cbi-button[disabled] {
	opacity: 0.45;
	cursor: not-allowed;
}

/* ── Summary Cards (3 genuine metrics, no forced 4th filler) ── */
.frpcox-summary-grid {
	display: grid;
	grid-template-columns: repeat(3, minmax(0, 1fr));
	gap: 12px;
}

.frpcox-card {
	min-height: 90px;
	padding: 14px 16px;
	border-radius: 8px;
	display: flex;
	flex-direction: column;
	justify-content: space-between;
	box-sizing: border-box;
	background: var(--background-color-high);
	border: 1px solid var(--border-color-low);
	box-shadow: 0 2px 6px rgba(15, 23, 42, 0.05);
	transition: border-color 0.2s ease, background-color 0.2s ease;
}

.frpcox-card-ok {
	background: var(--background-color-high);
	background: color-mix(in srgb, var(--success-color-high) 5%, var(--background-color-high));
	border-color: color-mix(in srgb, var(--success-color-high) 24%, var(--border-color-low));
}

.frpcox-card-info {
	background: var(--background-color-high);
	background: color-mix(in srgb, var(--primary-color-high) 4.5%, var(--background-color-high));
	border-color: color-mix(in srgb, var(--primary-color-high) 22%, var(--border-color-low));
}

.frpcox-card-warn {
	background: var(--background-color-high);
	background: color-mix(in srgb, var(--warn-color-high) 7%, var(--background-color-high));
	border-color: color-mix(in srgb, var(--warn-color-high) 28%, var(--border-color-low));
}

.frpcox-card-err {
	background: var(--background-color-high);
	background: color-mix(in srgb, var(--error-color-high) 5.5%, var(--background-color-high));
	border-color: color-mix(in srgb, var(--error-color-high) 26%, var(--border-color-low));
}

.frpcox-card-muted {
	background: var(--background-color-high);
	background: color-mix(in srgb, var(--background-color-low) 35%, var(--background-color-high));
}

.frpcox-card-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	margin-bottom: 8px;
}

.frpcox-card-title {
	font-size: 12px;
	font-weight: 600;
	color: var(--text-color-medium);
}

.frpcox-card-main {
	font-size: 18px;
	font-weight: 600;
	line-height: 1.3;
	color: var(--text-color-high);
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	font-variant-numeric: tabular-nums;
}

.frpcox-card-sub {
	font-size: 12px;
	color: var(--text-color-medium);
	margin-top: 4px;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.frpcox-card-link {
	color: var(--primary-color-low);
	font-weight: 600;
	text-decoration: none;
}

.frpcox-card-link:hover {
	text-decoration: underline;
}

:root[data-darkmode="true"] .frpcox-card-link {
	color: var(--primary-color-high);
}

/* ── Status Dots & Pills ── */
.frpcox-dot {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 2px 9px;
	border-radius: 999px;
	font-size: 11.5px;
	font-weight: 600;
	white-space: nowrap;
	line-height: 1.4;
}

.frpcox-dot::before {
	content: '';
	width: 6px;
	height: 6px;
	border-radius: 50%;
	background: currentColor;
	flex-shrink: 0;
}

.frpcox-dot-ok {
	color: var(--success-color-low);
	background: rgba(var(--success-color-high-rgb), 0.12);
	background: color-mix(in srgb, var(--success-color-high) 12%, transparent);
}

.frpcox-dot-info {
	color: var(--primary-color-low);
	background: color-mix(in srgb, var(--primary-color-high) 12%, transparent);
}

.frpcox-dot-warn {
	color: var(--text-color-high);
	background: rgba(245, 158, 11, 0.18);
	background: color-mix(in srgb, var(--warn-color-high) 22%, transparent);
}

.frpcox-dot-err {
	color: var(--error-color-low);
	background: rgba(var(--error-color-high-rgb), 0.12);
	background: color-mix(in srgb, var(--error-color-high) 12%, transparent);
}

.frpcox-dot-muted {
	color: var(--text-color-medium);
	background: var(--background-color-low);
	background: color-mix(in srgb, var(--text-color-medium) 12%, transparent);
}

:root[data-darkmode="true"] .frpcox-dot-ok { color: var(--success-color-high); }
:root[data-darkmode="true"] .frpcox-dot-info { color: var(--primary-color-high); }
:root[data-darkmode="true"] .frpcox-dot-warn { color: var(--warn-color-low); }
:root[data-darkmode="true"] .frpcox-dot-err { color: var(--error-color-high); }

.frpcox-muted {
	color: var(--text-color-medium);
	font-weight: 400;
}

/* ── Inline Status Note & Shake Feedback ── */
.frpcox-note {
	margin-top: 12px;
	padding: 10px 14px;
	border-radius: 6px;
	font-size: 12.5px;
	line-height: 1.45;
	color: var(--text-color-high);
	background: rgba(245, 158, 11, 0.1);
	background: color-mix(in srgb, var(--warn-color-high) 10%, transparent);
	border: 1px solid color-mix(in srgb, var(--warn-color-high) 28%, var(--border-color-low));
	transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease;
}

.frpcox-note.frpcox-note-info {
	color: var(--primary-color-low);
	background: color-mix(in srgb, var(--primary-color-high) 10%, transparent);
	border-color: color-mix(in srgb, var(--primary-color-high) 30%, var(--border-color-low));
}

.frpcox-note.frpcox-note-ok {
	color: var(--success-color-low);
	background: rgba(var(--success-color-high-rgb), 0.1);
	background: color-mix(in srgb, var(--success-color-high) 10%, transparent);
	border-color: color-mix(in srgb, var(--success-color-high) 30%, var(--border-color-low));
}

.frpcox-note.frpcox-note-err {
	color: var(--error-color-low);
	background: rgba(var(--error-color-high-rgb), 0.1);
	background: color-mix(in srgb, var(--error-color-high) 10%, transparent);
	border-color: color-mix(in srgb, var(--error-color-high) 34%, var(--border-color-low));
}

:root[data-darkmode="true"] .frpcox-note.frpcox-note-info { color: var(--primary-color-high); }
:root[data-darkmode="true"] .frpcox-note.frpcox-note-ok { color: var(--success-color-high); }
:root[data-darkmode="true"] .frpcox-note.frpcox-note-err { color: var(--error-color-high); }

@keyframes frpcox-shake {
	0%, 100% { transform: translateX(0); }
	20%, 60% { transform: translateX(-5px); }
	40%, 80% { transform: translateX(5px); }
}

.frpcox-note-shake {
	animation: frpcox-shake 0.42s ease-in-out;
}

/* ── Detached Capsule Table Header (176px x 36px) ── */
.frpcox-panel-head,
#cbi-frpc-conf > h3 {
	display: inline-flex;
	width: fit-content;
	min-width: 176px;
	height: 36px;
	box-sizing: border-box;
	align-items: center;
	justify-content: space-between;
	gap: 10px;
	margin: 0 0 8px 0 !important;
	padding: 0 14px;
	border: 1px solid var(--border-color-medium);
	border-color: color-mix(in srgb, var(--primary-color-high) 24%, var(--border-color-medium));
	border-radius: 8px;
	background: var(--background-color-high);
	background: color-mix(in srgb, var(--primary-color-high) 7%, var(--background-color-high));
	font-size: 13.5px;
	font-weight: 600;
	color: var(--primary-color-low);
	box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
}

:root[data-darkmode="true"] .frpcox-panel-head,
:root[data-darkmode="true"] #cbi-frpc-conf > h3 {
	color: var(--primary-color-high);
}

.frpcox-count-pill {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	min-width: 22px;
	height: 18px;
	padding: 0 7px;
	border-radius: 999px;
	font-size: 11px;
	font-weight: 600;
	background: var(--background-color-high);
	color: var(--text-color-high);
	border: 1px solid var(--border-color-low);
	font-variant-numeric: tabular-nums;
}

/* ── GridSection Table Body Container & Bootstrap Resets ── */
#cbi-frpc-conf .frpcox-panel-body {
	border-radius: 8px;
	border: 1px solid var(--border-color-medium);
	background: var(--background-color-high);
	overflow-x: auto;
	overflow-y: hidden;
	box-shadow: 0 2px 8px rgba(15, 23, 42, 0.06);
}

#cbi-frpc-conf .frpcox-panel-body table.table {
	display: table !important;
	width: 100%;
	margin: 0 !important;
	border: none !important;
	border-collapse: collapse;
}

#cbi-frpc-conf .frpcox-panel-body .tr.cbi-section-table-titles .th,
#cbi-frpc-conf .frpcox-panel-body .tr.table-titles .th {
	border-top: none !important;
	vertical-align: middle !important;
	padding: 10px 12px;
	font-size: 11.5px;
	font-weight: 600;
	letter-spacing: 0.02em;
	white-space: nowrap;
	color: var(--text-color-medium);
	background: var(--background-color-low);
	background: color-mix(in srgb, var(--primary-color-high) 2.5%, var(--background-color-high));
	border-bottom: 1px solid color-mix(in srgb, var(--primary-color-high) 14%, var(--border-color-low));
}

#cbi-frpc-conf .frpcox-panel-body .cbi-section-table-row {
	background: transparent !important;
	transition: background-color 0.15s ease;
}

#cbi-frpc-conf .frpcox-panel-body .cbi-rowstyle-2 {
	background: transparent !important;
}

#cbi-frpc-conf .frpcox-panel-body .cbi-section-table-row:hover {
	background: color-mix(in srgb, var(--primary-color-high) 3%, transparent) !important;
}

#cbi-frpc-conf .frpcox-panel-body .td {
	box-sizing: border-box;
	vertical-align: middle;
	padding: 10px 12px;
	border-top: 1px solid var(--border-color-low);
	font-size: 13px;
}

#cbi-frpc-conf .frpcox-panel-body .td[data-name="local_port"],
#cbi-frpc-conf .frpcox-panel-body .td[data-name="remote_port"] {
	font-variant-numeric: tabular-nums;
	white-space: nowrap;
}

#cbi-frpc-conf .frpcox-panel-body .td.cbi-section-actions {
	width: 1%;
	white-space: nowrap;
	text-align: right;
}

#cbi-frpc-conf .frpcox-panel-body .td.cbi-section-actions > div {
	display: inline-flex;
	flex-wrap: nowrap;
	gap: 6px;
	justify-content: flex-end;
	align-items: center;
}

/* Bootstrap cascade.css placeholder pitfall fix */
#cbi-frpc-conf .frpcox-panel-body .tr.placeholder {
	height: auto !important;
}

#cbi-frpc-conf .frpcox-panel-body .tr.placeholder > .td {
	position: static !important;
	display: table-cell !important;
	left: auto !important;
	right: auto !important;
	bottom: auto !important;
	height: auto !important;
	line-height: 1.5 !important;
	padding: 18px 16px !important;
	text-align: center !important;
	vertical-align: middle !important;
	color: var(--text-color-medium);
	font-size: 12.5px;
	border-top: 1px solid var(--border-color-low);
}

#cbi-frpc-conf .frpcox-panel-body .cbi-section-create {
	display: flex;
	align-items: center;
	justify-content: flex-start;
	flex-wrap: wrap;
	padding: 10px 14px;
	gap: 8px;
	margin: 0;
	border-top: 1px solid var(--border-color-low);
	background: var(--background-color-low);
	background: color-mix(in srgb, var(--background-color-low) 40%, var(--background-color-high));
}

#cbi-frpc-conf .frpcox-panel-body .cbi-section-create > * {
	flex: 0 0 auto;
	margin: 0;
}

#cbi-frpc-conf .frpcox-panel-body .cbi-section-create .cbi-button {
	min-height: 30px;
	padding: 0 14px;
	font-size: 12.5px;
	border-radius: 6px;
}

/* ── Settings Inner Segmented Tabs (ul.cbi-tabmenu) & Single White Card ── */
.frpcox-view ul.cbi-tabmenu {
	display: flex;
	flex-wrap: wrap;
	gap: 4px;
	margin: 0 0 12px 0 !important;
	padding: 4px;
	list-style: none;
	border-radius: 8px;
	background: var(--background-color-high);
	border: 1px solid var(--border-color-low);
	background-image: none !important;
	background-size: auto !important;
	box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
}

.frpcox-view ul.cbi-tabmenu > li,
.frpcox-view ul.cbi-tabmenu > li.cbi-tab-disabled {
	flex: 0 1 auto;
	height: auto !important;
	max-width: none !important;
	margin: 0 !important;
	border-radius: 6px;
	border: 1px solid transparent;
	background: transparent;
	background-image: none !important;
	color: var(--text-color-medium);
	transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.frpcox-view ul.cbi-tabmenu > li > a {
	display: block;
	padding: 6px 12px;
	line-height: 1.4;
	font-size: 13px;
	font-weight: 500;
	border-radius: 6px;
	background: transparent !important;
	border: none !important;
	color: inherit !important;
	text-decoration: none;
}

.frpcox-view ul.cbi-tabmenu > li:not(.cbi-tab):hover {
	background: color-mix(in srgb, var(--primary-color-high) 6%, var(--background-color-high));
	background-image: none !important;
	color: var(--primary-color-high);
}

.frpcox-view ul.cbi-tabmenu > li.cbi-tab {
	background: color-mix(in srgb, var(--primary-color-high) 10%, var(--background-color-high));
	background-image: none !important;
	border-color: color-mix(in srgb, var(--primary-color-high) 24%, var(--border-color-low));
	color: var(--primary-color-low);
	font-weight: 600;
	box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06);
}

.frpcox-view ul.cbi-tabmenu > li.cbi-tab > a {
	background: transparent !important;
	border-color: transparent !important;
	color: inherit !important;
	font-weight: 600;
}

:root[data-darkmode="true"] .frpcox-view ul.cbi-tabmenu > li.cbi-tab {
	color: var(--primary-color-high);
}

.frpcox-view > .cbi-section > .cbi-section-node {
	background: var(--background-color-high);
	border: 1px solid var(--border-color-medium);
	border-radius: 8px;
	box-shadow: 0 2px 6px rgba(15, 23, 42, 0.05);
	padding: 6px 0 !important;
	overflow: hidden;
}

.frpcox-view .cbi-section-node:has(.cbi-tabcontainer) {
	background: transparent !important;
	border: none !important;
	box-shadow: none !important;
	padding: 0 !important;
	overflow: visible !important;
}

.frpcox-view .cbi-tabcontainer {
	background: var(--background-color-high);
	border: 1px solid var(--border-color-medium);
	border-radius: 8px;
	box-shadow: 0 2px 6px rgba(15, 23, 42, 0.05);
	padding: 6px 0 !important;
	overflow: hidden;
}

.frpcox-view .cbi-section-node-tabbed > div[data-tab],
.frpcox-view .cbi-tabcontainer > div[data-tab] {
	border: none;
	box-shadow: none;
	background: transparent;
	padding: 0 !important;
}

/* ── Embedded Startup Settings Subsection ── */
#cbi-frpc-init {
	margin: 0;
	padding: 0;
	border: none;
	background: transparent;
}

#cbi-frpc-init > h3 {
	display: none;
}

#cbi-frpc-init > .cbi-section-node {
	border: none;
	background: transparent;
	box-shadow: none;
	padding: 0 !important;
}

.frpcox-view div[data-tab="init"] > .cbi-value {
	padding: 0 !important;
	border-bottom: none !important;
}

.frpcox-view div[data-tab="init"] > .cbi-value > .cbi-value-title {
	display: none;
}

.frpcox-view div[data-tab="init"] > .cbi-value > .cbi-value-field {
	width: 100%;
	max-width: 100%;
	margin-left: 0;
}

/* ── Modernized Form Rows & Controls ── */
.frpcox-view div[data-tab] > .cbi-value,
#cbi-frpc-init .cbi-value,
#modal_overlay > .modal.cbi-modal div[data-tab] > .cbi-value {
	margin: 0 !important;
	padding: 12px 20px !important;
	border-bottom: 1px solid var(--border-color-low) !important;
	transition: background-color 0.15s ease;
}

.frpcox-view div[data-tab] > .cbi-value:last-child,
#cbi-frpc-init .cbi-value:last-child,
#modal_overlay > .modal.cbi-modal div[data-tab] > .cbi-value:last-child {
	border-bottom: none !important;
}

.frpcox-view div[data-tab] > .cbi-value:hover,
#cbi-frpc-init .cbi-value:hover,
#modal_overlay > .modal.cbi-modal div[data-tab] > .cbi-value:hover {
	background: color-mix(in srgb, var(--primary-color-high) 2%, transparent);
}

.frpcox-view .cbi-value > .cbi-value-title,
#modal_overlay > .modal.cbi-modal .cbi-value > .cbi-value-title {
	font-weight: 600;
	font-size: 13px;
	color: var(--text-color-high);
	padding-top: 6px;
}

.frpcox-view .cbi-value-description,
#modal_overlay > .modal.cbi-modal .cbi-value-description {
	font-size: 12px;
	color: var(--text-color-medium);
	margin-top: 6px;
	line-height: 1.45;
}

.frpcox-view input[type="text"],
.frpcox-view input[type="password"],
.frpcox-view input[type="number"],
.frpcox-view select,
.frpcox-view .cbi-dropdown,
#modal_overlay > .modal.cbi-modal input[type="text"],
#modal_overlay > .modal.cbi-modal input[type="password"],
#modal_overlay > .modal.cbi-modal input[type="number"],
#modal_overlay > .modal.cbi-modal select,
#modal_overlay > .modal.cbi-modal .cbi-dropdown {
	border-radius: 6px;
	min-height: 34px;
	box-sizing: border-box;
	background-image: none !important;
	transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.frpcox-view input[type="text"]:focus,
.frpcox-view input[type="password"]:focus,
.frpcox-view select:focus,
.frpcox-view .cbi-dropdown:focus-within,
#modal_overlay > .modal.cbi-modal input[type="text"]:focus,
#modal_overlay > .modal.cbi-modal input[type="password"]:focus,
#modal_overlay > .modal.cbi-modal select:focus,
#modal_overlay > .modal.cbi-modal .cbi-dropdown:focus-within {
	outline: none;
	border-color: var(--primary-color-high);
	box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary-color-high) 18%, transparent);
}

.frpcox-view input[type="checkbox"],
#modal_overlay > .modal.cbi-modal input[type="checkbox"] {
	width: 17px;
	height: 17px;
	accent-color: var(--primary-color-high);
	cursor: pointer;
}

.frpcox-view .cbi-dynlist > .item,
#modal_overlay > .modal.cbi-modal .cbi-dynlist > .item {
	border-radius: 6px;
	padding: 5px 10px;
	margin-bottom: 6px;
	background: var(--background-color-medium);
	background: color-mix(in srgb, var(--background-color-low) 45%, var(--background-color-high));
	border: 1px solid var(--border-color-low);
}

/* ── Modal Styling & Modal Segmented Tabs ── */
#modal_overlay > .modal.cbi-modal {
	border-radius: 10px;
	padding: 18px 22px 14px 22px;
	overflow: visible;
	box-shadow: 0 12px 32px rgba(15, 23, 42, 0.16);
}

#modal_overlay > .modal.cbi-modal > h4 {
	margin: -18px -22px 16px -22px;
	padding: 14px 22px;
	border-radius: 10px 10px 0 0;
	background: var(--background-color-medium);
	border-bottom: 1px solid var(--border-color-low);
	font-size: 15px;
	font-weight: 600;
}

#modal_overlay > .modal.cbi-modal > .button-row {
	margin: 14px -22px -14px -22px;
	padding: 12px 22px;
	border-radius: 0 0 10px 10px;
	background: var(--background-color-medium);
	border-top: 1px solid var(--border-color-low);
}

#modal_overlay > .modal.cbi-modal ul.cbi-tabmenu {
	display: flex;
	flex-wrap: wrap;
	gap: 4px;
	padding: 4px;
	margin: 0 0 12px 0 !important;
	list-style: none;
	border-radius: 8px;
	background: var(--background-color-medium);
	background: color-mix(in srgb, var(--background-color-low) 60%, var(--background-color-high));
	border: 1px solid var(--border-color-low) !important;
	background-image: none !important;
	background-size: auto !important;
}

#modal_overlay > .modal.cbi-modal ul.cbi-tabmenu > li,
#modal_overlay > .modal.cbi-modal ul.cbi-tabmenu > li.cbi-tab-disabled {
	flex: 0 1 auto;
	height: auto !important;
	max-width: none !important;
	margin: 0 !important;
	border-radius: 6px;
	border: 1px solid transparent;
	background: transparent;
	background-image: none !important;
	color: var(--text-color-medium);
}

#modal_overlay > .modal.cbi-modal ul.cbi-tabmenu > li > a {
	display: block;
	padding: 6px 12px;
	line-height: 1.4;
	font-size: 13px;
	font-weight: 500;
	border-radius: 6px;
	background: transparent !important;
	border: none !important;
	color: inherit !important;
	text-decoration: none;
}

#modal_overlay > .modal.cbi-modal ul.cbi-tabmenu > li.cbi-tab {
	background: var(--background-color-high);
	background-image: none !important;
	border-color: var(--border-color-low);
	color: var(--primary-color-low);
	font-weight: 600;
	box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
}

:root[data-darkmode="true"] #modal_overlay > .modal.cbi-modal ul.cbi-tabmenu > li.cbi-tab {
	color: var(--primary-color-high);
}

/* ── Configuration Guide Components ── */
.frpcox-guide-steps {
	display: grid;
	grid-template-columns: repeat(3, minmax(0, 1fr));
	gap: 12px;
}

.frpcox-guide-step {
	padding: 14px 16px;
	border-radius: 8px;
	background: var(--background-color-high);
	border: 1px solid var(--border-color-low);
	box-shadow: 0 2px 6px rgba(15, 23, 42, 0.05);
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.frpcox-guide-step-title {
	font-size: 13.5px;
	font-weight: 600;
	color: var(--text-color-high);
}

.frpcox-guide-step-desc {
	font-size: 12.5px;
	line-height: 1.5;
	color: var(--text-color-medium);
}

.frpcox-guide-card {
	border-radius: 8px;
	border: 1px solid var(--border-color-medium);
	background: var(--background-color-high);
	box-shadow: 0 2px 8px rgba(15, 23, 42, 0.06);
	overflow: hidden;
}

.frpcox-guide-intro {
	padding: 12px 16px;
	font-size: 13px;
	line-height: 1.55;
	color: var(--text-color-high);
	border-bottom: 1px solid var(--border-color-low);
}

.frpcox-guide-table {
	display: table !important;
	width: 100%;
	margin: 0 !important;
	border: none !important;
	border-collapse: collapse;
}

.frpcox-guide-table .th {
	border-top: none !important;
	vertical-align: middle !important;
	padding: 10px 14px;
	font-size: 11.5px;
	font-weight: 600;
	letter-spacing: 0.02em;
	white-space: nowrap;
	color: var(--text-color-medium);
	background: var(--background-color-low);
	background: color-mix(in srgb, var(--primary-color-high) 2.5%, var(--background-color-high));
	border-bottom: 1px solid color-mix(in srgb, var(--primary-color-high) 14%, var(--border-color-low));
}

.frpcox-guide-table .td {
	box-sizing: border-box;
	vertical-align: top;
	padding: 10px 14px;
	border-top: 1px solid var(--border-color-low);
	font-size: 12.5px;
	line-height: 1.5;
}

.frpcox-guide-table .tr:hover {
	background: color-mix(in srgb, var(--primary-color-high) 3%, transparent);
}

.frpcox-guide-code-wrap {
	padding: 12px 16px 14px 16px;
	border-top: 1px solid var(--border-color-low);
	background: var(--background-color-low);
	background: color-mix(in srgb, var(--background-color-low) 35%, var(--background-color-high));
}

.frpcox-guide-code-label {
	font-size: 11.5px;
	font-weight: 600;
	color: var(--text-color-medium);
	margin-bottom: 8px;
}

.frpcox-code-box {
	margin: 0;
	padding: 12px 14px;
	border-radius: 6px;
	border: 1px solid var(--border-color-low);
	background: var(--background-color-high);
	color: var(--text-color-high);
	font-family: var(--font-mono, monospace);
	font-size: 12px;
	line-height: 1.55;
	white-space: pre;
	overflow-x: auto;
}

.frpcox-inline-code {
	font-family: var(--font-mono, monospace);
	font-size: 12px;
	padding: 1px 5px;
	border-radius: 4px;
	background: var(--background-color-medium);
	border: 1px solid var(--border-color-low);
}

/* ── Footer Save/Apply White Card ── */
.frpcox-view ~ .cbi-page-actions,
.frpcox-view .cbi-page-actions {
	background: var(--background-color-high);
	border: 1px solid var(--border-color-medium);
	border-radius: 10px;
	padding: 12px 18px;
	margin: 14px 0 0 0;
	box-shadow: 0 2px 6px rgba(15, 23, 42, 0.05);
}

/* ── Responsive Breakpoints (860 / 768 / 520) ── */
@media screen and (max-width: 860px) {
	.frpcox-summary-grid,
	.frpcox-guide-steps {
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px;
	}

	.frpcox-card:nth-child(3),
	.frpcox-guide-step:nth-child(3) {
		grid-column: 1 / -1;
	}
}

@media screen and (max-width: 768px), screen and (max-device-width: 600px) {
	#maincontent ul.tabs > li {
		flex: 1 1 auto;
		text-align: center;
	}

	.frpcox-view.frpcox-view-settings,
	.frpcox-panel,
	#cbi-frpc-conf {
		padding: 14px 12px;
	}

	.frpcox-toolbar {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		width: 100%;
	}

	.frpcox-toolbar .cbi-button {
		min-height: 36px;
		width: 100%;
	}

	.frpcox-toolbar .frpcox-btn-primary-action {
		grid-column: 1 / -1;
	}

	.frpcox-view input[type="text"],
	.frpcox-view input[type="password"],
	.frpcox-view input[type="number"],
	.frpcox-view select,
	#modal_overlay > .modal.cbi-modal input[type="text"],
	#modal_overlay > .modal.cbi-modal input[type="password"],
	#modal_overlay > .modal.cbi-modal input[type="number"],
	#modal_overlay > .modal.cbi-modal select {
		font-size: 16px !important;
		min-height: 38px;
		width: 100%;
		box-sizing: border-box;
	}

	#cbi-frpc-conf .frpcox-panel-body table.table {
		display: block !important;
	}

	#cbi-frpc-conf .frpcox-panel-body .tr.cbi-section-table-titles,
	#cbi-frpc-conf .frpcox-panel-body .tr.table-titles {
		display: none !important;
	}

	#cbi-frpc-conf .frpcox-panel-body .cbi-section-table-row {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 10px;
		padding: 10px 12px;
		border-top: 1px solid var(--border-color-low);
	}

	#cbi-frpc-conf .frpcox-panel-body .cbi-section-table-row:first-of-type {
		border-top: none;
	}

	#cbi-frpc-conf .frpcox-panel-body .cbi-section-table-row > .td {
		flex: 1 1 calc(50% - 10px);
		min-width: calc(50% - 10px);
		padding: 4px 0;
		border-top: none;
		white-space: normal;
		word-break: break-word;
	}

	#cbi-frpc-conf .frpcox-panel-body .td[data-title]::before {
		content: attr(data-title);
		display: block;
		font-size: 11px;
		font-weight: 600;
		color: var(--text-color-medium);
		margin-bottom: 2px;
	}

	#cbi-frpc-conf .frpcox-panel-body .td.cbi-section-actions {
		flex: 1 1 100%;
		min-width: 100%;
		width: 100%;
		padding-top: 8px;
		margin-top: 4px;
		border-top: 1px dashed var(--border-color-low);
		text-align: left;
	}

	#cbi-frpc-conf .frpcox-panel-body .td.cbi-section-actions > div {
		width: 100%;
		justify-content: flex-end;
	}

	#cbi-frpc-conf .frpcox-panel-body .td.cbi-section-actions .cbi-button {
		min-height: 34px;
	}

	#cbi-frpc-conf .frpcox-panel-body .tr.placeholder {
		display: block !important;
	}

	#cbi-frpc-conf .frpcox-panel-body .tr.placeholder > .td {
		display: block !important;
		flex: 1 1 100%;
		min-width: 100%;
		width: 100%;
	}

	.frpcox-guide-table {
		display: block !important;
	}

	.frpcox-guide-table .tr.table-titles {
		display: none !important;
	}

	.frpcox-guide-table .tr:not(.table-titles) {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 10px 12px;
		border-top: 1px solid var(--border-color-low);
	}

	.frpcox-guide-table .tr:not(.table-titles) > .td {
		padding: 2px 0;
		border-top: none;
		width: 100%;
	}

	.frpcox-guide-table .td[data-title]::before {
		content: attr(data-title);
		display: block;
		font-size: 11px;
		font-weight: 600;
		color: var(--text-color-medium);
		margin-bottom: 2px;
	}

	#modal_overlay > .modal.cbi-modal {
		width: calc(100vw - 20px) !important;
		margin: 10px auto;
		padding: 14px 14px 12px 14px;
	}

	#modal_overlay > .modal.cbi-modal > h4 {
		margin: -14px -14px 12px -14px;
		padding: 12px 14px;
	}

	#modal_overlay > .modal.cbi-modal > .button-row {
		margin: 12px -14px -12px -14px;
		padding: 10px 14px;
	}

	#modal_overlay > .modal.cbi-modal .cbi-value {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 6px;
		padding: 10px 8px !important;
	}

	#modal_overlay > .modal.cbi-modal .cbi-value-title,
	#modal_overlay > .modal.cbi-modal .cbi-value-field {
		width: 100% !important;
		text-align: left !important;
		margin-left: 0 !important;
	}
}

@media screen and (max-width: 520px) {
	.frpcox-summary-grid,
	.frpcox-guide-steps {
		grid-template-columns: 1fr;
	}

	.frpcox-card:nth-child(3),
	.frpcox-guide-step:nth-child(3) {
		grid-column: auto;
	}

	#cbi-frpc-conf .frpcox-panel-body .cbi-section-table-row > .td {
		flex: 1 1 100%;
		min-width: 100%;
	}

	#modal_overlay > .modal.cbi-modal > .button-row {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	#modal_overlay > .modal.cbi-modal > .button-row > .btn,
	#modal_overlay > .modal.cbi-modal > .button-row > .cbi-button {
		flex: 1 1 auto;
		min-height: 36px;
	}
}
`;

function injectStyle() {
	if (!document.getElementById('frpcox-theme-css'))
		document.head.appendChild(E('style', { 'id': 'frpcox-theme-css' }, FRPCOX_CSS));
}

function writeFlagDisabled(section_id) {
	return this.write(section_id, this.disabled || 'false');
}

function persistBoolFlag(defaultVal, extra) {
	return Object.assign({
		enabled: 'true',
		disabled: 'false',
		default: defaultVal,
		optional: false,
		rmempty: false,
		retain: true,
		remove: writeFlagDisabled
	}, extra || {});
}

function removeIfPresent(section_id) {
	const this_cfg = this.uciconfig || this.section.uciconfig || this.map.config;
	const this_sid = this.ucisection || section_id;
	const this_opt = this.ucioption || this.option;

	for (let i = 0; i < this.section.children.length; i++) {
		const sibling = this.section.children[i];
		const sibling_opt = sibling.ucioption || sibling.option;

		if (sibling === this || sibling_opt == null)
			continue;

		const sibling_cfg = sibling.uciconfig || sibling.section.uciconfig || sibling.map.config;
		const sibling_sid = sibling.ucisection || section_id;

		if (this_cfg != sibling_cfg || this_sid != sibling_sid || this_opt != sibling_opt)
			continue;

		if (typeof sibling.isActive === 'function' && sibling.isActive(section_id))
			return Promise.resolve();
	}

	if (this.map.data.get(this_cfg, this_sid, this_opt) == null)
		return Promise.resolve();

	return this.map.data.unset(this_cfg, this_sid, this_opt);
}

function isUciDeleteNotFoundError(err) {
	const message = err && err.message ? err.message : String(err);

	return /uci\/delete/.test(message) && /ubus code 4/.test(message);
}

function guardUciDeleteNotFound(data, config) {
	data._frpcoxIgnoreMissingDeleteConfigs ??= {};
	data._frpcoxIgnoreMissingDeleteConfigs[config] = true;

	if (data._frpcoxIgnoreMissingDeleteInstalled)
		return;

	const callDelete = data.callDelete;

	data.callDelete = function (conf, sid, options) {
		const guarded = this._frpcoxIgnoreMissingDeleteConfigs && this._frpcoxIgnoreMissingDeleteConfigs[conf];

		return callDelete.apply(this, arguments).catch(L.bind(function (err) {
			if (!guarded || !isUciDeleteNotFoundError(err))
				return Promise.reject(err);

			if (!Array.isArray(options) || options.length <= 1)
				return null;

			return Promise.all(options.map(L.bind(function (opt) {
				return callDelete.call(this, conf, sid, [opt]).catch(function (e) {
					return isUciDeleteNotFoundError(e) ? null : Promise.reject(e);
				});
			}, this)));
		}, this));
	};

	data._frpcoxIgnoreMissingDeleteInstalled = true;
}

function adminWebEnabled(section, section_id) {
	const port = section.getOption('admin_port');
	const raw = port ? String(port.formvalue(section_id) || '').trim() : '';

	return /^\d+$/.test(raw) && Number(raw) > 0;
}

function adminHttpsEnabled(section, section_id) {
	const enable = section.getOption('admin_tls_enable');

	return !!(enable && enable.formvalue(section_id) === 'true');
}

function validatePortOrZero(section_id, value) {
	if (!value)
		return true;

	value = String(value).trim();

	if (!/^\d+$/.test(value))
		return _('Port must be a number between 0 and 65535.');

	const port = Number(value);
	if (port < 0 || port > 65535)
		return _('Port must be between 0 and 65535.');

	return true;
}

function validateVisitorBindPort(section_id, value) {
	if (!value)
		return true;

	value = String(value).trim();

	if (/^-\d+$/.test(value)) {
		const neg = Number(value);
		if (neg >= -65535 && neg < 0)
			return true;

		return _('Negative port must be between -65535 and -1.');
	}

	if (!/^\d+$/.test(value))
		return _('Port must be negative or a number between 1 and 65535.');

	const port = Number(value);
	if (port < 1 || port > 65535)
		return _('Port must be negative or between 1 and 65535.');

	return true;
}

function validateEnv(value) {
	if (!value)
		return true;

	if (/[\r\n]/.test(String(value)) || !/^[A-Za-z_][A-Za-z0-9_]*=.*$/.test(String(value)))
		return _('Environment variable must use KEY=value format.');

	return true;
}

function validateHttpPath(value) {
	if (!value)
		return true;

	if (/[\r\n]/.test(String(value)) || String(value).charAt(0) !== '/')
		return _('HTTP path must start with /.');

	return true;
}

function validateKeyValue(value) {
	if (!value)
		return true;

	if (/[\r\n]/.test(String(value)) || !/^[^=\s]+(?:\s+[^=\s]+)*=.*$/.test(String(value)))
		return _('Please use KEY=value format.');

	return true;
}

function validateHttpHeader(value) {
	if (!value)
		return true;

	if (/[\r\n]/.test(String(value)) || !/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+=.*$/.test(String(value)))
		return _('HTTP header must use Header=Value format.');

	return true;
}

function validatePlugin(section, section_id, value) {
	const role = section.getOption('role');
	const roleValue = role ? role.formvalue(section_id) : null;

	if (roleValue === 'visitor' && value && value !== 'virtual_net')
		return _('Only the virtual_net plugin is valid for visitors.');

	return true;
}

function validateVirtualNetDestination(section, section_id, value) {
	const plugin = section.getOption('plugin');
	const role = section.getOption('role');

	if (
		plugin && plugin.formvalue(section_id) === 'virtual_net' &&
		role && role.formvalue(section_id) === 'visitor' &&
		!String(value || '').trim()
	)
		return _('VirtualNet destination IP is required for virtual_net visitors.');

	return true;
}

function normalizeDepends(depends) {
	if (depends == null)
		return [];

	return Array.isArray(depends) ? depends : [depends];
}

function mergeDepends(existing, next) {
	const current = normalizeDepends(existing);
	const incoming = normalizeDepends(next);

	if (current.length === 0)
		return incoming;

	if (incoming.length === 0)
		return current;

	const merged = [];

	for (let oldDep of current) {
		for (let newDep of incoming) {
			const dep = {};
			let conflict = false;

			for (let key in oldDep)
				dep[key] = oldDep[key];

			for (let key in newDep) {
				if (Object.prototype.hasOwnProperty.call(dep, key) && dep[key] !== newDep[key]) {
					conflict = true;
					break;
				}

				dep[key] = newDep[key];
			}

			if (!conflict)
				merged.push(dep);
		}
	}

	return merged;
}

function setParams(o, params) {
	if (!params)
		return;

	for (let key in params) {
		const val = params[key];

		if (key === 'values') {
			for (let v of val) {
				const args = Array.isArray(v) ? v : [v];
				o.value.apply(o, args);
			}
		} else if (key === 'depends') {
			o.deps = mergeDepends(o.deps, val);
		} else {
			o[key] = val;
		}
	}

	if (params['datatype'] === 'bool') {
		o.enabled = 'true';
		o.disabled = 'false';
	}
}

function addOpts(s, tab, opts, params) {
	for (let opt of opts) {
		const o = tab != null
			? s.taboption(tab, opt[0], opt[1], opt[2], opt[3])
			: s.option(opt[0], opt[1], opt[2], opt[3]);

		setParams(o, opt[4]);
		setParams(o, params);

		/*
		 * Per-option optional must win over tab-wide optional.
		 * This is important for form.Flag with default='true',
		 * otherwise LuCI may treat checked state as default and call remove().
		 */
		if (opt[4] && Object.prototype.hasOwnProperty.call(opt[4], 'optional'))
			o.optional = opt[4].optional;

		if (
			!(opt[4] && Object.prototype.hasOwnProperty.call(opt[4], 'remove')) &&
			!(params && Object.prototype.hasOwnProperty.call(params, 'remove'))
		)
			o.remove = removeIfPresent;
	}
}

const startupConf = [
	[form.Flag, 'stdout', _('Log stdout'), null,
	{
		enabled: '1',
		disabled: '0',
		default: '1',
		optional: false,
		rmempty: false,
		retain: true,
		remove: writeFlagDisabled
	}],

	[form.Flag, 'stderr', _('Log stderr'), null,
	{
		enabled: '1',
		disabled: '0',
		default: '1',
		optional: false,
		rmempty: false,
		retain: true,
		remove: writeFlagDisabled
	}],

	[widgets.UserSelect, 'user', _('Run daemon as user')],
	[widgets.GroupSelect, 'group', _('Run daemon as group')],

	[form.Flag, 'respawn', _('Respawn when crashed'), null,
	{
		enabled: '1',
		disabled: '0',
		default: '1',
		optional: false,
		rmempty: false,
		retain: true,
		remove: writeFlagDisabled
	}],

	[form.DynamicList, 'env', _('Environment variable'),
	_('OS environments passed to FRPCox for config file template, see %s.').format(
		'<a href="https://github.com/fatedier/frp#configuration-file-template" target="_blank" rel="noopener noreferrer">Template Docs</a>'
	),
	{
		placeholder: 'ENV_NAME=value',
		validate: function (section_id, value) {
			return validateEnv(value);
		}
	}],

	[form.DynamicList, 'conf_inc', _('Additional configs'),
	_('Extra root-level configuration fragments included before generated proxy and visitor sections. Use config includes or per-proxy raw settings for proxy/visitor tables.'),
	{
		datatype: 'file',
		placeholder: '/etc/frp/frpc.d/frpc_extra.toml'
	}]
];

const commonBaseConf = [
	[form.Value, 'client_id', _('Client ID'),
	_('Optional unique identifier for this FRPCox instance.')],

	[form.Value, 'server_addr', _('Server address'),
	_('Address of the remote server.'),
	{ datatype: 'host', rmempty: false, placeholder: '127.0.0.1' }],

	[form.Value, 'server_port', _('Server port'),
	_('Port of the remote server. Default is 7000.'),
	{ datatype: 'port', rmempty: false, placeholder: '7000' }],

	[form.Value, 'user', _('Proxy name prefix'),
	_('Prefix for proxy names. If set, proxy names become {user}.{proxy}.')],

	[form.Value, 'nat_hole_stun_server', _('NAT hole STUN server'),
	_('STUN server used for NAT traversal.'),
	{ placeholder: 'stun.easyvoip.com:3478' }],

	[form.Flag, 'login_fail_exit', _('Exit when login fails'),
	_('Exit FRPCox when the first login fails.'),
	persistBoolFlag('true')],

	[form.Value, 'dns_server', _('DNS server'),
	_('Custom DNS server used by FRPCox.'),
	{ datatype: 'ipaddr', placeholder: '8.8.8.8' }],

	[form.DynamicList, 'start', _('Start proxies / visitors'),
	_('Only start specified proxies or visitors. Empty means start all.'),
	{ placeholder: 'ssh' }],

	[form.Value, 'udp_packet_size', _('UDP packet size'),
	_('UDP packet size in bytes. Should match the remote server. Default is 1500.'),
	{ datatype: 'uinteger', placeholder: '1500' }],

	[form.DynamicList, 'includes', _('Include config files'),
	_('Additional config files included by FRPCox.'),
	{ placeholder: './confd/*.toml' }]
];

const commonAuthConf = [
	[form.ListValue, 'authentication_method', _('Authentication method'),
	_('Authentication method.'),
	{ values: [['token', 'token'], ['oidc', 'oidc']], default: 'token' }],

	[form.Value, 'token', _('Token'),
	_('Token used for authentication.'),
	{
		depends: { authentication_method: 'token' },
		password: true,
		validate: function (section_id, value) {
			const tokenSourceType = this.section.getOption('token_source_type');

			if (value && tokenSourceType && tokenSourceType.formvalue(section_id))
				return _('Token and token source are mutually exclusive.');

			return true;
		}
	}],

	[form.MultiValue, 'auth_additional_scopes', _('Additional auth scopes'),
	_('Additional scopes to include authentication information.'),
	{ values: ['HeartBeats', 'NewWorkConns'] }],

	[form.ListValue, 'token_source_type', _('Token source type'),
	_('Load token from an external source. File reads the token from a local file; exec runs a command and requires unsafe exec permission. Mutually exclusive with auth.token.'),
	{
		depends: { authentication_method: 'token' },
		values: [['', _('Disabled')], ['file', 'file'], ['exec', 'exec']],
		rmempty: true,
		validate: function (section_id, value) {
			const token = this.section.getOption('token');

			if (value && token && token.formvalue(section_id))
				return _('Token and token source are mutually exclusive.');

			return true;
		}
	}],

	[form.Value, 'token_source_file_path', _('Token source file'),
	_('Path of token file.'),
	{
		depends: {
			authentication_method: 'token',
			token_source_type: 'file'
		},
		datatype: 'file',
		rmempty: false,
		validate: function (section_id, value) {
			const tokenSourceType = this.section.getOption('token_source_type');

			if (
				tokenSourceType &&
				tokenSourceType.formvalue(section_id) === 'file' &&
				!String(value || '').trim()
			)
				return _('Token source file path is required when token source type is file.');

			return true;
		}
	}],

	[form.Value, 'token_source_exec_command', _('Token source command'),
	_('Command used to obtain the token. The init script adds --allow-unsafe=TokenSourceExec when this source type is used.'),
	{
		depends: {
			authentication_method: 'token',
			token_source_type: 'exec'
		},
		datatype: 'file',
		rmempty: false,
		validate: function (section_id, value) {
			const tokenSourceType = this.section.getOption('token_source_type');

			if (
				tokenSourceType &&
				tokenSourceType.formvalue(section_id) === 'exec' &&
				!String(value || '').trim()
			)
				return _('Token source command is required when token source type is exec.');

			return true;
		}
	}],

	[form.DynamicList, 'token_source_exec_args', _('Token source command arguments'),
	_('Command arguments passed to token source exec.'),
	{
		depends: {
			authentication_method: 'token',
			token_source_type: 'exec'
		},
		placeholder: '--format'
	}],

	[form.DynamicList, 'token_source_exec_env', _('Token source environment'),
	_('Environment variables passed to token source exec. Use KEY=value.'),
	{
		depends: {
			authentication_method: 'token',
			token_source_type: 'exec'
		},
		placeholder: 'TOKEN_SERVICE=production',
		validate: function (section_id, value) {
			return validateEnv(value);
		}
	}],

	[form.Value, 'oidc_client_id', _('OIDC client ID'),
	_('OIDC client identifier.'),
	{ depends: { authentication_method: 'oidc' } }],

	[form.Value, 'oidc_client_secret', _('OIDC client secret'),
	_('OIDC client secret.'),
	{ depends: { authentication_method: 'oidc' }, password: true }],

	[form.Value, 'oidc_audience', _('OIDC audience'),
	_('OIDC target audience claim.'),
	{ depends: { authentication_method: 'oidc' } }],

	[form.Value, 'oidc_scope', _('OIDC scope'),
	_('OIDC requested scope list.'),
	{ depends: { authentication_method: 'oidc' } }],

	[form.Value, 'oidc_token_endpoint_url', _('OIDC token endpoint URL'),
	_('URL of the OIDC token endpoint.'),
	{ depends: { authentication_method: 'oidc' }, datatype: 'url' }],

	[form.DynamicList, 'oidc_additional_endpoint_params', _('OIDC additional endpoint params'),
	_('Additional OIDC token endpoint params. Use key=value.'),
	{
		depends: { authentication_method: 'oidc' },
		placeholder: 'audience=https://dev.auth.com/api/v2/',
		validate: function (section_id, value) {
			return validateKeyValue(value);
		}
	}],

	[form.Value, 'oidc_trusted_ca_file', _('OIDC trusted CA file'),
	_('Custom CA certificate file for OIDC endpoint.'),
	{ depends: { authentication_method: 'oidc' }, datatype: 'file' }],

	[form.Flag, 'oidc_insecure_skip_verify', _('OIDC insecure skip verify'),
	_('Skip TLS verification for OIDC endpoint. Not recommended for production.'),
	{ depends: { authentication_method: 'oidc' }, datatype: 'bool', default: 'false' }],

	[form.Value, 'oidc_proxy_url', _('OIDC proxy URL'),
	_('Proxy URL for OIDC token endpoint.'),
	{ depends: { authentication_method: 'oidc' }, datatype: 'url', placeholder: 'http://proxy.example.com:8080' }]
];

const commonLogConf = [
	[form.Value, 'log_file', _('Log output'),
	_('Log output path or console.'),
	{ placeholder: 'console' }],

	[form.ListValue, 'log_level', _('Log level'),
	_('Logging verbosity level.'),
	{ values: ['trace', 'debug', 'info', 'warn', 'error'], default: 'info' }],

	[form.Value, 'log_max_days', _('Log max days'),
	_('Maximum number of days to keep logs.'),
	{ datatype: 'uinteger', placeholder: '3' }],

	[form.Flag, 'disable_log_color', _('Disable log color'),
	_('Disable log colors when log output is console.'),
	{ datatype: 'bool', default: 'false' }]
];

const commonWebConf = [
	[form.Value, 'admin_addr', _('Web server address'),
	_('Web server bind address.'),
	{ datatype: 'host', placeholder: '127.0.0.1' }],

	[form.Value, 'admin_port', _('Web server port'),
	_('Web server port. Leave empty or set to 0 to disable the web server.'),
	{ validate: validatePortOrZero, placeholder: '7400' }],

	[form.Value, 'admin_user', _('Web server user'),
	_('Web server username.'),
	{ placeholder: 'admin' }],

	[form.Value, 'admin_pwd', _('Web server password'),
	_('Web server password.'),
	{ password: true, placeholder: 'change_me_to_a_strong_password' }],

	[form.Flag, 'admin_tls_enable', _('Enable web HTTPS'),
	_('Enable HTTPS for the FRPCox web server. Controls whether HTTPS certificate and key options take effect.'),
	persistBoolFlag('false')],

	[form.Value, 'admin_tls_cert_file', _('TLS certificate path'),
	_('Path to the certificate file used by the HTTPS web server.'),
	{
		datatype: 'file',
		placeholder: '/etc/ssl/acme/example.com.fullchain.crt',
		retain: true,
		validate: function (section_id, value) {
			if (
				adminWebEnabled(this.section, section_id) &&
				adminHttpsEnabled(this.section, section_id) &&
				!String(value || '').trim()
			)
				return _('TLS certificate path is required when web HTTPS is enabled.');

			return true;
		}
	}],

	[form.Value, 'admin_tls_key_file', _('TLS private key path'),
	_('Path to the private key file used by the HTTPS web server.'),
	{
		datatype: 'file',
		placeholder: '/etc/ssl/acme/example.com.key',
		retain: true,
		validate: function (section_id, value) {
			if (
				adminWebEnabled(this.section, section_id) &&
				adminHttpsEnabled(this.section, section_id) &&
				!String(value || '').trim()
			)
				return _('TLS private key path is required when web HTTPS is enabled.');

			return true;
		}
	}],

	[form.Value, 'assets_dir', _('Assets dir'),
	_('Web server assets directory.'),
	{ datatype: 'directory' }],

	[form.Flag, 'pprof_enable', _('Enable pprof'),
	_('Enable Go pprof handlers in web server.'),
	persistBoolFlag('false')]
];

const commonTransportConf = [
	[form.Value, 'dial_server_timeout', _('Dial server timeout'),
	_('Timeout in seconds for connecting to the remote server.'),
	{ datatype: 'uinteger', placeholder: '10' }],

	[form.Value, 'dial_server_keepalive', _('Dial server keepalive'),
	_('TCP keepalive interval in seconds. Negative value disables keepalive.'),
	{ datatype: 'integer', placeholder: '7200' }],

	[form.Value, 'http_proxy', _('Proxy URL'),
	_('Proxy URL used to connect to the remote server. Supports http, socks5 and ntlm.'),
	{ placeholder: 'http://user:passwd@192.168.1.128:8080' }],

	[form.Value, 'pool_count', _('Connection pool count'),
	_('Connections established in advance.'),
	{ datatype: 'uinteger', placeholder: '1' }],

	[form.Flag, 'tcp_mux', _('TCP mux'),
	_('Enable TCP stream multiplexing.'),
	persistBoolFlag('true')],

	[form.Value, 'tcp_mux_keepalive_interval', _('TCP mux keepalive interval'),
	_('Keepalive interval for TCP mux.'),
	{ datatype: 'uinteger', placeholder: '30' }],

	[form.ListValue, 'protocol', _('Transport protocol'),
	_('Transport protocol used to connect to the remote server.'),
	{ values: ['tcp', 'kcp', 'quic', 'websocket', 'wss'], default: 'tcp' }],

	[form.ListValue, 'wire_protocol', _('Wire protocol'),
	_('Internal wire protocol. v2 requires server support and must be enabled explicitly.'),
	{ values: ['v1', 'v2'], default: 'v1' }],

	[form.Value, 'connect_server_local_ip', _('Connect server local IP'),
	_('Local IP bound when connecting to the remote server. Only valid for tcp, websocket or wss.'),
	{
		datatype: 'ipaddr',
		depends: [{ protocol: 'tcp' }, { protocol: 'websocket' }, { protocol: 'wss' }],
		placeholder: '0.0.0.0'
	}],

	[form.Value, 'heartbeat_interval', _('Heartbeat interval'),
	_('Heartbeat interval in seconds.'),
	{ datatype: 'integer', placeholder: '30' }],

	[form.Value, 'heartbeat_timeout', _('Heartbeat timeout'),
	_('Heartbeat timeout in seconds.'),
	{ datatype: 'integer', placeholder: '90' }]
];

const commonTlsQuicConf = [
	[form.Flag, 'tls_enable', _('TLS'),
	_('Enable TLS when communicating with the remote server (enabled by default).'),
	persistBoolFlag('true')],

	[form.Value, 'tls_cert_file', _('TLS certificate path'),
	_('Path to the TLS certificate file.'),
	{ datatype: 'file', placeholder: '/etc/ssl/frpcox/client.crt' }],

	[form.Value, 'tls_key_file', _('TLS private key path'),
	_('Path to the TLS private key file.'),
	{ datatype: 'file', placeholder: '/etc/ssl/frpcox/client.key' }],

	[form.Value, 'tls_trusted_ca_file', _('TLS trusted CA path'),
	_('Path to the trusted CA certificate file.'),
	{ datatype: 'file', placeholder: '/etc/ssl/frpcox/ca.crt' }],

	[form.Value, 'tls_server_name', _('TLS server name'),
	_('Server name used for TLS verification.'),
	{ placeholder: 'example.com' }],

	[form.Flag, 'disable_custom_tls_first_byte', _('Disable custom TLS first byte'),
	_('Enabled by default in modern protocol versions.'),
	persistBoolFlag('true')],

	[form.Value, 'quic_keepalive_period', _('QUIC keepalive period'),
	_('QUIC keepalive period in seconds.'),
	{ datatype: 'uinteger', depends: { protocol: 'quic' }, placeholder: '10' }],

	[form.Value, 'quic_max_idle_timeout', _('QUIC max idle timeout'),
	_('QUIC maximum idle timeout in seconds.'),
	{ datatype: 'uinteger', depends: { protocol: 'quic' }, placeholder: '30' }],

	[form.Value, 'quic_max_incoming_streams', _('QUIC max incoming streams'),
	_('Maximum concurrent incoming QUIC streams.'),
	{ datatype: 'uinteger', depends: { protocol: 'quic' }, placeholder: '100000' }]
];

const commonAdvancedConf = [
	[form.DynamicList, 'feature_gates', _('Feature gates'),
	_('Experimental feature gates. Use key=value, for example VirtualNet=true.'),
	{
		placeholder: 'VirtualNet=true',
		validate: function (section_id, value) {
			return validateKeyValue(value);
		}
	}],

	[form.Value, 'virtual_net_address', _('VirtualNet address'),
	_('Virtual network address in CIDR notation. Requires VirtualNet feature gate.'),
	{ datatype: 'cidr', placeholder: '100.86.1.1/24' }],

	[form.Value, 'store_path', _('Store file path'),
	_('Persist runtime proxy and visitor configuration for Web UI or API management.'),
	{ datatype: 'file', placeholder: '/etc/frp/frpcox_store.json' }],

	[form.DynamicList, 'metadatas', _('Client metadata'),
	_('Additional client metadata. Use key=value.'),
	{
		placeholder: 'var1=abc',
		validate: function (section_id, value) {
			return validateKeyValue(value);
		}
	}]
];

const proxyOnlyDepends = [
	{ type: 'tcp' },
	{ type: 'udp' },
	{ type: 'http' },
	{ type: 'https' },
	{ type: 'tcpmux' },
	{ type: 'stcp', role: 'server' },
	{ type: 'xtcp', role: 'server' },
	{ type: 'sudp', role: 'server' }
];

const healthCheckDepends = [
	{ type: 'tcp' },
	{ type: 'http' },
	{ type: 'https' },
	{ type: 'tcpmux' }
];

const localLessPlugins = new Set([
	'http_proxy',
	'socks5',
	'unix_domain_socket',
	'static_file',
	'https2http',
	'https2https',
	'http2https',
	'http2http',
	'tls2raw'
]);

const bridgeLocalAddrPlugins = new Set([
	'https2http',
	'https2https',
	'http2https',
	'http2http',
	'tls2raw'
]);

const bridgeTlsPlugins = new Set([
	'https2http',
	'https2https',
	'tls2raw'
]);

function isVisitorRule(section, section_id) {
	const typeOpt = section.getOption('type');
	const roleOpt = section.getOption('role');
	const typeVal = typeOpt ? typeOpt.cfgvalue(section_id) : uci.get('frpc', section_id, 'type');
	const roleVal = roleOpt ? roleOpt.cfgvalue(section_id) : uci.get('frpc', section_id, 'role');

	return (typeVal === 'stcp' || typeVal === 'xtcp' || typeVal === 'sudp') && roleVal === 'visitor';
}

function formatLocalFieldText(option, section_id) {
	const val = option.cfgvalue(section_id);
	if (val)
		return val;

	if (isVisitorRule(option.section, section_id))
		return _('Visitor');

	const pluginOpt = option.section.getOption('plugin');
	const pluginVal = pluginOpt ? pluginOpt.cfgvalue(section_id) : uci.get('frpc', section_id, 'plugin');
	if (pluginVal && localLessPlugins.has(pluginVal))
		return _('Plugin');

	return _('Not set');
}

const baseProxyConf = [
	[form.Value, 'name', _('Proxy name'), undefined,
	{ rmempty: false, optional: false }],

	[form.ListValue, 'type', _('Proxy type'),
	_('Proxy type.'),
	{ values: ['tcp', 'udp', 'http', 'https', 'stcp', 'xtcp', 'sudp', 'tcpmux'], default: 'tcp' }],

	[form.Flag, 'enabled', _('Enabled'),
	_('Enable or disable this proxy.'),
	persistBoolFlag('true')],

	[form.Value, 'local_ip', _('Local IP'),
	_('Local service IP or host.'),
	{
		datatype: 'host',
		depends: proxyOnlyDepends,
		textvalue: function (section_id) {
			return formatLocalFieldText(this, section_id);
		}
	}],

	[form.Value, 'local_port', _('Local port'),
	_('Local service port.'),
	{
		datatype: 'port',
		depends: proxyOnlyDepends,
		textvalue: function (section_id) {
			return formatLocalFieldText(this, section_id);
		}
	}],

	[form.Value, 'remote_port', _('Remote port'),
	_('Remote port listened on the server. If 0, the server assigns a random port.'),
	{
		validate: validatePortOrZero,
		depends: [{ type: 'tcp' }, { type: 'udp' }],
		textvalue: function (section_id) {
			const typeOpt = this.section.getOption('type');
			const typeVal = typeOpt ? typeOpt.cfgvalue(section_id) : uci.get('frpc', section_id, 'type');

			if (typeVal !== 'tcp' && typeVal !== 'udp')
				return _('N/A');

			const v = this.cfgvalue(section_id);
			return v && v !== '0' ? v : _('Auto');
		}
	}]
];

const proxyTransportConf = [
	[form.Value, 'bandwidth_limit', _('Bandwidth limit'),
	_('Bandwidth limit, for example 1MB.'),
	{ placeholder: '1MB', depends: proxyOnlyDepends }],

	[form.ListValue, 'bandwidth_limit_mode', _('Bandwidth limit mode'),
	_('Where to limit bandwidth.'),
	{ values: ['client', 'server'], default: 'client', depends: proxyOnlyDepends }],

	[form.Flag, 'use_encryption', _('Encryption'),
	_('Encrypt proxy traffic.'),
	{ datatype: 'bool', default: 'false' }],

	[form.Flag, 'use_compression', _('Compression'),
	_('Compress proxy traffic.'),
	{ datatype: 'bool', default: 'false' }],

	[form.ListValue, 'proxy_protocol_version', _('Proxy protocol version'),
	_('Use proxy protocol to transfer connection info to local service.'),
	{ values: [['', _('Disabled')], ['v1', 'v1'], ['v2', 'v2']], rmempty: true, depends: proxyOnlyDepends }]
];

const domainConf = [
	[form.DynamicList, 'custom_domains', _('Custom domains'),
	_('Custom domain names bound to this proxy.'),
	{ placeholder: 'web01.yourdomain.com' }],

	[form.Value, 'subdomain', _('Subdomain'),
	_('Subdomain prefix under the server subdomainHost.')]
];

const httpProxyConf = [
	[form.DynamicList, 'locations', _('Locations'),
	_('Only valid for HTTP proxy.'),
	{
		placeholder: '/',
		validate: function (section_id, value) {
			return validateHttpPath(value);
		}
	}],

	[form.Value, 'host_header_rewrite', _('Host header rewrite'),
	_('Rewrite Host header.')],

	[form.DynamicList, 'request_headers', _('Request headers'),
	_('Set request headers. Use Header=Value.'),
	{
		placeholder: 'x-from-where=frpcox',
		validate: function (section_id, value) {
			return validateHttpHeader(value);
		}
	}],

	[form.DynamicList, 'response_headers', _('Response headers'),
	_('Set response headers. Use Header=Value.'),
	{
		placeholder: 'foo=bar',
		validate: function (section_id, value) {
			return validateHttpHeader(value);
		}
	}]
];

const httpAuthConf = [
	[form.Value, 'http_user', _('HTTP user'),
	_('HTTP or TCPMUX basic auth username.')],

	[form.Value, 'http_pwd', _('HTTP password'),
	_('HTTP or TCPMUX basic auth password.'),
	{ password: true }]
];

const routeByHTTPUserConf = [
	[form.Value, 'route_by_http_user', _('Route by HTTP user'),
	_('Route HTTP or TCPMUX requests by HTTP basic auth user.')]
];

const tcpmuxConf = [
	[form.ListValue, 'multiplexer', _('Multiplexer'),
	_('TCP multiplexer.'),
	{ values: ['httpconnect'], depends: { type: 'tcpmux' }, default: 'httpconnect' }]
];

const loadBalancerConf = [
	[form.Value, 'group', _('Load balancer group'),
	_('Load balancer group name shared by backend proxies.'),
	{ depends: proxyOnlyDepends }],

	[form.Value, 'group_key', _('Load balancer group key'),
	_('Shared secret key for the load balancer group.'),
	{
		password: true,
		depends: proxyOnlyDepends,
		validate: function (section_id, value) {
			const group = this.section.getOption('group');

			if (String(value || '').trim() && group && !String(group.formvalue(section_id) || '').trim())
				return _('Load balancer group is required when group key is set.');

			return true;
		}
	}]
];

const healthCheckConf = [
	[form.ListValue, 'health_check_type', _('Health check type'),
	_('Health check type.'),
	{ values: [['', _('Disabled')], ['tcp', 'tcp'], ['http', 'http']], rmempty: true, depends: healthCheckDepends }],

	[form.Value, 'health_check_timeout_s', _('Health check timeout'),
	_('Health check timeout in seconds.'),
	{ datatype: 'uinteger', depends: [{ health_check_type: 'tcp' }, { health_check_type: 'http' }], placeholder: '3' }],

	[form.Value, 'health_check_max_failed', _('Health check max failed'),
	_('Remove proxy from the server after continuous failures.'),
	{ datatype: 'uinteger', depends: [{ health_check_type: 'tcp' }, { health_check_type: 'http' }], placeholder: '3' }],

	[form.Value, 'health_check_interval_s', _('Health check interval'),
	_('Health check interval in seconds.'),
	{ datatype: 'uinteger', depends: [{ health_check_type: 'tcp' }, { health_check_type: 'http' }], placeholder: '10' }],

	[form.Value, 'health_check_url', _('Health check path'),
	_('HTTP health check path.'),
	{
		depends: { health_check_type: 'http' },
		placeholder: '/status',
		validate: function (section_id, value) {
			const healthCheckType = this.section.getOption('health_check_type');

			if (
				healthCheckType &&
				healthCheckType.formvalue(section_id) === 'http' &&
				!String(value || '').trim()
			)
				return _('Health check path is required when health check type is http.');

			return validateHttpPath(value);
		}
	}],

	[form.DynamicList, 'health_check_headers', _('Health check headers'),
	_('HTTP health check headers. Use Header=Value.'),
	{
		depends: { health_check_type: 'http' },
		placeholder: 'x-from-where=frpcox',
		validate: function (section_id, value) {
			return validateHttpHeader(value);
		}
	}]
];

const stcpXtcpConf = [
	[form.ListValue, 'role', _('Role'),
	_('Compatibility field for UCI. Server sections are emitted as proxy entries; visitor sections are emitted as visitor entries.'),
	{ values: ['server', 'visitor'], default: 'server' }],

	[form.Value, 'sk', _('Secret key'),
	_('Secret key used by STCP/XTCP/SUDP proxies and visitors.'),
	{ password: true }],

	[form.DynamicList, 'allow_users', _('Allow users'),
	_('Only visitors from specified users can connect. Use * to allow all users.'),
	{ depends: { role: 'server' }, placeholder: '*' }],

	[form.Value, 'server_user', _('Server user'),
	_('Server user for visitor.'),
	{ depends: { role: 'visitor' } }],

	[form.Value, 'server_name', _('Server name'),
	_('Server proxy name to visit.'),
	{
		depends: { role: 'visitor' },
		validate: function (section_id, value) {
			const role = this.section.getOption('role');

			if (role && role.formvalue(section_id) === 'visitor' && !String(value || '').trim())
				return _('Server name is required for visitors.');

			return true;
		}
	}],

	[form.Value, 'bind_addr', _('Bind address'),
	_('Local bind address for visitor.'),
	{ depends: { role: 'visitor' }, datatype: 'ipaddr', placeholder: '127.0.0.1' }],

	[form.Value, 'bind_port', _('Bind port'),
	_('Local bind port for visitor. Use a negative value to avoid binding.'),
	{
		depends: { role: 'visitor' },
		validate: function (section_id, value) {
			const role = this.section.getOption('role');

			if (role && role.formvalue(section_id) === 'visitor' && !String(value || '').trim())
				return _('Bind port is required for visitors.');

			return validateVisitorBindPort(section_id, value);
		}
	}],

	[form.ListValue, 'visitor_protocol', _('XTCP protocol'),
	_('XTCP visitor tunnel protocol.'),
	{ depends: { role: 'visitor', type: 'xtcp' }, values: ['quic', 'kcp'], default: 'quic' }],

	[form.Flag, 'keep_tunnel_open', _('Keep tunnel open'),
	_('Keep XTCP tunnel open.'),
	{ depends: { role: 'visitor', type: 'xtcp' }, datatype: 'bool', default: 'false' }],

	[form.Value, 'max_retries_an_hour', _('Max retries per hour'),
	_('Effective when XTCP keep tunnel open is enabled.'),
	{ depends: { role: 'visitor', type: 'xtcp' }, datatype: 'uinteger', placeholder: '8' }],

	[form.Value, 'min_retry_interval', _('Min retry interval'),
	_('Minimum XTCP retry interval.'),
	{ depends: { role: 'visitor', type: 'xtcp' }, datatype: 'uinteger', placeholder: '90' }],

	[form.Value, 'fallback_to', _('Fallback to'),
	_('Fallback visitor name for XTCP.'),
	{ depends: { role: 'visitor', type: 'xtcp' } }],

	[form.Value, 'fallback_timeout_ms', _('Fallback timeout ms'),
	_('Fallback timeout in milliseconds for XTCP.'),
	{ depends: { role: 'visitor', type: 'xtcp' }, datatype: 'uinteger', placeholder: '500' }],

	[form.Flag, 'nat_disable_assisted_addrs', _('Disable NAT assisted addresses'),
	_('Disable local interface assisted addresses for XTCP NAT traversal.'),
	{ depends: { type: 'xtcp' }, datatype: 'bool', default: 'false' }]
];

const pluginConf = [
	[form.ListValue, 'plugin', _('Plugin'),
	_('Plugin type.'),
	{
		values: [
			['', _('Disabled')],
			['http_proxy', 'http_proxy'],
			['socks5', 'socks5'],
			['unix_domain_socket', 'unix_domain_socket'],
			['static_file', 'static_file'],
			['https2http', 'https2http'],
			['https2https', 'https2https'],
			['http2https', 'http2https'],
			['http2http', 'http2http'],
			['tls2raw', 'tls2raw'],
			['virtual_net', 'virtual_net']
		],
		rmempty: true,
		validate: function (section_id, value) {
			return validatePlugin(this.section, section_id, value);
		}
	}],

	[form.Value, 'plugin_http_user', _('HTTP user'),
	_('Basic auth username for the plugin.'),
	{ depends: [{ plugin: 'http_proxy' }, { plugin: 'static_file' }] }],

	[form.Value, 'plugin_http_passwd', _('HTTP password'),
	_('Basic auth password for the plugin.'),
	{ depends: [{ plugin: 'http_proxy' }, { plugin: 'static_file' }], password: true }],

	[form.Value, 'plugin_user', _('SOCKS5 user'),
	_('Authentication username for the SOCKS5 plugin.'),
	{ depends: { plugin: 'socks5' } }],

	[form.Value, 'plugin_passwd', _('SOCKS5 password'),
	_('Authentication password for the SOCKS5 plugin.'),
	{ depends: { plugin: 'socks5' }, password: true }],

	[form.Value, 'plugin_unix_path', _('Unix domain socket path'),
	_('Path to the local Unix domain socket.'),
	{
		depends: { plugin: 'unix_domain_socket' },
		optional: false,
		rmempty: false,
		datatype: 'file',
		placeholder: '/var/run/docker.sock',
		default: '/var/run/docker.sock'
	}],

	[form.Value, 'plugin_local_path', _('Static file local path'),
	_('Local directory exposed by the static_file plugin.'),
	{ depends: { plugin: 'static_file' }, datatype: 'directory', placeholder: '/var/www/blog' }],

	[form.Value, 'plugin_strip_prefix', _('Static file strip prefix'),
	_('URL path prefix stripped before serving local static files.'),
	{ depends: { plugin: 'static_file' }, placeholder: 'static' }],

	[form.Value, 'plugin_local_addr', _('Plugin local address'),
	_('Local backend address used by bridge plugins. For https2http, https2https and tls2raw, this is the local service address reached after FRPCox terminates external TLS; for http2https/http2http, it is the local upstream address.'),
	{
		depends: [
			{ plugin: 'https2http' },
			{ plugin: 'https2https' },
			{ plugin: 'http2https' },
			{ plugin: 'http2http' },
			{ plugin: 'tls2raw' }
		],
		placeholder: '127.0.0.1:80',
		validate: function (section_id, value) {
			const plugin = this.section.getOption('plugin');
			const pluginVal = plugin ? plugin.formvalue(section_id) : null;

			if (pluginVal && bridgeLocalAddrPlugins.has(pluginVal) && !String(value || '').trim())
				return _('Plugin local address is required for this bridge plugin.');

			return true;
		}
	}],

	[form.Value, 'plugin_crt_path', _('Plugin certificate path'),
	_('Path to the TLS certificate file used by the plugin.'),
	{
		depends: [
			{ plugin: 'https2http' },
			{ plugin: 'https2https' },
			{ plugin: 'tls2raw' }
		],
		datatype: 'file',
		placeholder: './server.crt',
		validate: function (section_id, value) {
			const plugin = this.section.getOption('plugin');
			const pluginVal = plugin ? plugin.formvalue(section_id) : null;

			if (pluginVal && bridgeTlsPlugins.has(pluginVal) && !String(value || '').trim())
				return _('Plugin certificate path is required for this TLS plugin.');

			return true;
		}
	}],

	[form.Value, 'plugin_key_path', _('Plugin key path'),
	_('Path to the TLS private key file used by the plugin.'),
	{
		depends: [
			{ plugin: 'https2http' },
			{ plugin: 'https2https' },
			{ plugin: 'tls2raw' }
		],
		datatype: 'file',
		placeholder: './server.key',
		validate: function (section_id, value) {
			const plugin = this.section.getOption('plugin');
			const pluginVal = plugin ? plugin.formvalue(section_id) : null;

			if (pluginVal && bridgeTlsPlugins.has(pluginVal) && !String(value || '').trim())
				return _('Plugin key path is required for this TLS plugin.');

			return true;
		}
	}],

	[form.Value, 'plugin_host_header_rewrite', _('Plugin host header rewrite'),
	_('Rewrite Host header before forwarding to the local upstream service.'),
	{
		depends: [
			{ plugin: 'https2http' },
			{ plugin: 'https2https' },
			{ plugin: 'http2https' },
			{ plugin: 'http2http' }
		],
		placeholder: '127.0.0.1'
	}],

	[form.Flag, 'plugin_enable_http2', _('Plugin HTTP/2'),
	_('Enable HTTP/2 for HTTPS bridge plugins.'),
	persistBoolFlag('true', {
		depends: [
			{ plugin: 'https2http' },
			{ plugin: 'https2https' }
		]
	})],

	[form.DynamicList, 'plugin_request_headers', _('Plugin request headers'),
	_('Use Header=Value.'),
	{
		depends: [
			{ plugin: 'https2http' },
			{ plugin: 'https2https' },
			{ plugin: 'http2https' },
			{ plugin: 'http2http' }
		],
		placeholder: 'x-from-where=frpcox',
		validate: function (section_id, value) {
			return validateHttpHeader(value);
		}
	}],

	[form.Value, 'plugin_destination_ip', _('VirtualNet destination IP'),
	_('For virtual_net visitor plugin.'),
	{
		depends: { plugin: 'virtual_net', role: 'visitor' },
		datatype: 'ipaddr',
		placeholder: '100.86.0.1',
		validate: function (section_id, value) {
			return validateVirtualNetDestination(this.section, section_id, value);
		}
	}]
];

const metadataConf = [
	[form.DynamicList, 'metadatas', _('Proxy metadatas'),
	_('Additional proxy metadata. Use key=value.'),
	{
		depends: proxyOnlyDepends,
		placeholder: 'var1=abc',
		validate: function (section_id, value) {
			return validateKeyValue(value);
		}
	}],

	[form.DynamicList, 'annotations', _('Annotations'),
	_('Annotations displayed on the server dashboard. Use key=value.'),
	{
		depends: proxyOnlyDepends,
		placeholder: 'key1=value1',
		validate: function (section_id, value) {
			return validateKeyValue(value);
		}
	}]
];

const callServiceList = rpc.declare({
	object: 'service',
	method: 'list',
	params: ['name'],
	expect: { '': {} }
});

const callRcInit = rpc.declare({
	object: 'rc',
	method: 'init',
	params: ['name', 'action'],
	expect: { '': {} }
});

function getServiceStatus() {
	return L.resolveDefault(callServiceList('frpc'), {}).then(function (res) {
		const instances = res && res.frpc && res.frpc.instances;

		if (!instances)
			return { running: false, pid: null };

		for (let name in instances) {
			const inst = instances[name];
			if (inst && inst.running)
				return { running: true, pid: inst.pid || null };
		}

		return { running: false, pid: null };
	});
}

function delayMs(ms) {
	return new Promise(function (resolve) {
		window.setTimeout(resolve, ms);
	});
}

function cleanRpcError(err) {
	const raw = err && err.message ? err.message : String(err || '');
	return raw.split('\n')[0].replace(/\s+at\s+\S+.*$/, '').trim() || _('Unknown error');
}

function updateServiceBadge(status) {
	const badge = document.getElementById('frpcox_service_badge');
	if (!badge)
		return;

	badge.className = 'frpcox-dot ' + (status.running ? 'frpcox-dot-ok' : 'frpcox-dot-err');
	badge.textContent = status.running ? _('Running') : _('Stopped');
}

function attachHeaderBadge(mapEl, status) {
	const titleEl = mapEl.querySelector('h2');
	if (titleEl && !document.getElementById('frpcox_service_badge')) {
		titleEl.appendChild(E('span', {
			'id': 'frpcox_service_badge',
			'class': 'frpcox-dot ' + (status.running ? 'frpcox-dot-ok' : 'frpcox-dot-err')
		}, status.running ? _('Running') : _('Stopped')));
	}
}

function readFrpcoxSummary() {
	const serverAddr = String(uci.get('frpc', 'common', 'server_addr') || '').trim();
	const serverPort = String(uci.get('frpc', 'common', 'server_port') || '7000').trim();
	const protocol = String(uci.get('frpc', 'common', 'protocol') || 'tcp').toUpperCase();
	const tlsVal = uci.get('frpc', 'common', 'tls_enable');
	const tlsEnabled = tlsVal == null ? true : (tlsVal !== 'false' && tlsVal !== '0');
	const authMethod = String(uci.get('frpc', 'common', 'authentication_method') || 'token');
	const initSections = uci.sections('frpc', 'init');
	const respawnVal = initSections.length ? initSections[0].respawn : '1';
	const respawnEnabled = respawnVal !== '0' && respawnVal !== 'false';

	const confSections = uci.sections('frpc', 'conf');
	let total = 0;
	let enabled = 0;
	let proxies = 0;
	let visitors = 0;
	let disabled = 0;

	for (let sec of confSections) {
		if (!sec || sec['.name'] === 'common')
			continue;

		total++;

		const isEnabled = sec.enabled !== 'false' && sec.enabled !== '0';
		if (isEnabled)
			enabled++;
		else
			disabled++;

		const isVisitor = (sec.type === 'stcp' || sec.type === 'xtcp' || sec.type === 'sudp') && sec.role === 'visitor';
		if (isVisitor)
			visitors++;
		else
			proxies++;
	}

	return {
		serverAddr: serverAddr,
		serverPort: serverPort,
		protocol: protocol,
		tlsEnabled: tlsEnabled,
		authLabel: authMethod === 'oidc' ? 'OIDC' : 'Token',
		respawnEnabled: respawnEnabled,
		total: total,
		enabled: enabled,
		proxies: proxies,
		visitors: visitors,
		disabled: disabled
	};
}

return baseclass.extend({
	injectStyle: injectStyle,
	guardUciDeleteNotFound: guardUciDeleteNotFound,
	addOpts: addOpts,
	callRcInit: callRcInit,
	getServiceStatus: getServiceStatus,
	delayMs: delayMs,
	cleanRpcError: cleanRpcError,
	updateServiceBadge: updateServiceBadge,
	attachHeaderBadge: attachHeaderBadge,
	readFrpcoxSummary: readFrpcoxSummary,

	startupConf: startupConf,
	commonBaseConf: commonBaseConf,
	commonAuthConf: commonAuthConf,
	commonLogConf: commonLogConf,
	commonWebConf: commonWebConf,
	commonTransportConf: commonTransportConf,
	commonTlsQuicConf: commonTlsQuicConf,
	commonAdvancedConf: commonAdvancedConf,

	baseProxyConf: baseProxyConf,
	proxyTransportConf: proxyTransportConf,
	domainConf: domainConf,
	httpProxyConf: httpProxyConf,
	httpAuthConf: httpAuthConf,
	routeByHTTPUserConf: routeByHTTPUserConf,
	tcpmuxConf: tcpmuxConf,
	loadBalancerConf: loadBalancerConf,
	healthCheckConf: healthCheckConf,
	stcpXtcpConf: stcpXtcpConf,
	pluginConf: pluginConf,
	metadataConf: metadataConf,
	healthCheckDepends: healthCheckDepends
});
