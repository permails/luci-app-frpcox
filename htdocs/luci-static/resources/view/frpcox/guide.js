// SPDX-License-Identifier: Apache-2.0
// Copyright (C) 2026 permails <logo@permails.com>

'use strict';
'require view';
'require poll';
'require view.frpcox.common as frpcox';

function fmtNodes(tpl) {
	const args = Array.prototype.slice.call(arguments, 1);
	const parts = String(tpl).split('%s');
	const out = [];

	for (let i = 0; i < parts.length; i++) {
		if (parts[i])
			out.push(parts[i]);
		if (i < args.length)
			out.push(args[i]);
	}

	return out;
}

function guideTable(headers, rows) {
	return E('table', { 'class': 'table frpcox-guide-table' }, [
		E('thead', { 'class': 'thead' }, [
			E('tr', { 'class': 'tr table-titles' }, headers.map(function (h) {
				return E('th', { 'class': 'th' }, h);
			}))
		]),
		E('tbody', { 'class': 'tbody' }, rows.map(function (row) {
			return E('tr', { 'class': 'tr' }, row.map(function (cell, idx) {
				return E('td', { 'class': 'td', 'data-title': headers[idx] }, cell);
			}));
		}))
	]);
}

function codeTag(text) {
	return E('span', { 'class': 'frpcox-inline-code' }, text);
}

return view.extend({
	lastStatus: { running: false, pid: null },
	pollFn: null,

	load: function () {
		return frpcox.getServiceStatus();
	},

	render: function (status) {
		frpcox.injectStyle();
		this.lastStatus = status || { running: false, pid: null };

		const settingsUrl = L.url('admin/services/frpcox/settings');
		const overviewUrl = L.url('admin/services/frpcox/overview');

		const root = E('div', { 'id': 'cbi-frpc', 'class': 'cbi-map frpcox-view frpcox-view-split' }, [
			E('h2', {}, [
				_('Configuration Guide'),
				E('span', {
					'id': 'frpcox_service_badge',
					'class': 'frpcox-dot ' + (this.lastStatus.running ? 'frpcox-dot-ok' : 'frpcox-dot-err')
				}, this.lastStatus.running ? _('Running') : _('Stopped'))
			]),
			E('div', { 'class': 'cbi-map-descr' },
				_('Understand how FRPCox options map to generated TOML configuration and follow two typical deployment examples.')
			),

			/* ── Panel 1: Quick Start & Backend Mechanics ── */
			E('div', { 'class': 'frpcox-panel' }, [
				E('div', { 'class': 'frpcox-panel-head' }, [
					E('span', {}, _('Quick Start'))
				]),
				E('div', { 'class': 'frpcox-guide-steps' }, [
					E('div', { 'class': 'frpcox-guide-step' }, [
						E('div', { 'class': 'frpcox-card-head' }, [
							E('span', { 'class': 'frpcox-card-title' }, _('Step 1')),
							E('span', { 'class': 'frpcox-dot frpcox-dot-info' }, _('Connection'))
						]),
						E('div', { 'class': 'frpcox-guide-step-title' }, _('Configure Remote Server & Auth')),
						E('div', { 'class': 'frpcox-guide-step-desc' },
							fmtNodes(
								_('Open %s and fill in Server address, Server port (default 7000), and Token or OIDC credentials.'),
								E('a', { 'class': 'frpcox-card-link', 'href': settingsUrl }, _('FRPCox Settings'))
							)
						)
					]),
					E('div', { 'class': 'frpcox-guide-step' }, [
						E('div', { 'class': 'frpcox-card-head' }, [
							E('span', { 'class': 'frpcox-card-title' }, _('Step 2')),
							E('span', { 'class': 'frpcox-dot frpcox-dot-ok' }, _('Rules'))
						]),
						E('div', { 'class': 'frpcox-guide-step-title' }, _('Add Proxy or Visitor Rules')),
						E('div', { 'class': 'frpcox-guide-step-desc' },
							fmtNodes(
								_('Switch to %s and click Add new proxy or visitor to expose local services or connect to remote STCP/XTCP peers.'),
								E('a', { 'class': 'frpcox-card-link', 'href': overviewUrl }, _('Overview'))
							)
						)
					]),
					E('div', { 'class': 'frpcox-guide-step' }, [
						E('div', { 'class': 'frpcox-card-head' }, [
							E('span', { 'class': 'frpcox-card-title' }, _('Step 3')),
							E('span', { 'class': 'frpcox-dot frpcox-dot-warn' }, _('Apply'))
						]),
						E('div', { 'class': 'frpcox-guide-step-title' }, _('Save & Apply to Generate TOML')),
						E('div', { 'class': 'frpcox-guide-step-desc' },
							_('Clicking Save & Apply converts UCI configuration into runtime TOML configuration (mode 0600) and reloads the procd service automatically.')
						)
					])
				]),
				E('div', { 'class': 'frpcox-note frpcox-note-info' },
					_('Backend tip: when a Plugin (such as https2http, socks5, or static_file) is selected on a rule, local_ip and local_port are ignored by the init service. Fill the local target inside the Plugin tab instead.')
				)
			]),

			/* ── Panel 2: Example 1 — Public TCP Port Forwarding (Router SSH / LAN Service) ── */
			E('div', { 'class': 'frpcox-panel' }, [
				E('div', { 'class': 'frpcox-panel-head' }, [
					E('span', {}, _('Example 1: TCP Port Mapping')),
					E('span', { 'class': 'frpcox-count-pill' }, 'TCP')
				]),
				E('div', { 'class': 'frpcox-guide-card' }, [
					E('div', { 'class': 'frpcox-guide-intro' },
						_('Goal: Expose router SSH (127.0.0.1:22) or a LAN service (e.g. NAS 192.168.1.10:8080) through public port 6000 on your remote tunnel server.')
					),
					guideTable(
						[_('Location'), _('Option'), _('Recommended Value & Notes')],
						[
							[
								_('FRPCox Settings → Common Settings'),
								_('Server address / Server port'),
								fmtNodes(_('Set your server domain or IP, e.g. %s and port %s.'), codeTag('server.example.com'), codeTag('7000'))
							],
							[
								_('FRPCox Settings → Authentication'),
								_('Authentication method / Token'),
								fmtNodes(_('Select %s and enter the exact shared token configured on the server.'), codeTag('token'))
							],
							[
								_('Overview → Add Rule → General Settings'),
								_('Proxy name / Proxy type'),
								fmtNodes(_('Name: %s, Type: %s, Enabled: checked.'), codeTag('router_ssh'), codeTag('tcp'))
							],
							[
								_('Overview → Add Rule → General Settings'),
								_('Local IP / Local port / Remote port'),
								fmtNodes(_('Local IP: %s, Local port: %s, Remote port: %s.'), codeTag('127.0.0.1'), codeTag('22'), codeTag('6000'))
							]
						]
					),
					E('div', { 'class': 'frpcox-guide-code-wrap' }, [
						E('div', { 'class': 'frpcox-guide-code-label' }, _('Generated runtime TOML snippet')),
						E('pre', { 'class': 'frpcox-code-box' },
`serverAddr = "server.example.com"
serverPort = 7000
auth.method = "token"
auth.token = "your_strong_token"

[[proxies]]
name = "router_ssh"
type = "tcp"
enabled = true
localIP = "127.0.0.1"
localPort = 22
remotePort = 6000`
						)
					])
				]),
				E('div', { 'class': 'frpcox-note' },
					_('Security notice: make sure port 6000 is open in your server firewall and prefer SSH key authentication over weak passwords when exposing SSH to the public internet.')
				)
			]),

			/* ── Panel 3: Example 2 — Private STCP Tunnel (Zero Public Service Port) ── */
			E('div', { 'class': 'frpcox-panel' }, [
				E('div', { 'class': 'frpcox-panel-head' }, [
					E('span', {}, _('Example 2: Private STCP Access')),
					E('span', { 'class': 'frpcox-count-pill' }, 'STCP')
				]),
				E('div', { 'class': 'frpcox-guide-card' }, [
					E('div', { 'class': 'frpcox-guide-intro' },
						_('Goal: Access an internal LAN web service (e.g. NAS 192.168.1.10:5000) privately without opening any service port on the relay server. Requires a Server-role rule at home and a Visitor-role rule on the remote client.')
					),
					guideTable(
						[_('Peer Role'), _('Tab & Options'), _('Configuration Values')],
						[
							[
								_('Home Router (Proxy / Server)'),
								_('General Settings'),
								fmtNodes(_('Proxy name: %s, Type: %s, Local IP: %s, Local port: %s.'), codeTag('nas_web'), codeTag('stcp'), codeTag('192.168.1.10'), codeTag('5000'))
							],
							[
								_('Home Router (Proxy / Server)'),
								_('STCP / XTCP / SUDP'),
								fmtNodes(_('Role: %s, Secret key: %s, Allow users: %s.'), codeTag('server'), codeTag('my_stcp_secret'), codeTag('*'))
							],
							[
								_('Remote Client (Visitor)'),
								_('General Settings'),
								fmtNodes(_('Proxy name: %s, Type: %s.'), codeTag('nas_visitor'), codeTag('stcp'))
							],
							[
								_('Remote Client (Visitor)'),
								_('STCP / XTCP / SUDP'),
								fmtNodes(_('Role: %s, Secret key: %s, Server name: %s, Bind address: %s, Bind port: %s.'), codeTag('visitor'), codeTag('my_stcp_secret'), codeTag('nas_web'), codeTag('127.0.0.1'), codeTag('9000'))
							]
						]
					),
					E('div', { 'class': 'frpcox-guide-code-wrap' }, [
						E('div', { 'class': 'frpcox-guide-code-label' }, _('Generated runtime TOML comparison (Home vs Remote)')),
						E('pre', { 'class': 'frpcox-code-box' },
`# Home router (role = "server") -> [[proxies]]
[[proxies]]
name = "nas_web"
type = "stcp"
localIP = "192.168.1.10"
localPort = 5000
secretKey = "my_stcp_secret"
allowUsers = ["*"]

# Remote client (role = "visitor") -> [[visitors]]
[[visitors]]
name = "nas_visitor"
type = "stcp"
serverName = "nas_web"
secretKey = "my_stcp_secret"
bindAddr = "127.0.0.1"
bindPort = 9000`
						)
					])
				]),
				E('div', { 'class': 'frpcox-note frpcox-note-ok' },
					_('Usage: once both clients connect to the server, open http://127.0.0.1:9000 on the remote device to securely reach 192.168.1.10:5000.')
				)
			])
		]);

		if (this.pollFn)
			poll.remove(this.pollFn);

		this.pollFn = L.bind(function () {
			return frpcox.getServiceStatus().then(L.bind(function (st) {
				this.lastStatus = st;
				frpcox.updateServiceBadge(st);
			}, this));
		}, this);

		poll.add(this.pollFn, 5);

		return root;
	},

	addFooter: function () {
		return E([]);
	}
});
