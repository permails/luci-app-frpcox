// SPDX-License-Identifier: Apache-2.0
// Copyright (C) 2026 permails <logo@permails.com>

'use strict';
'require view';
'require form';
'require uci';
'require dom';
'require poll';
'require view.frpcox.common as frpcox';

function buildStatusCard(title, tone, dotTone, dotText, mainText, subNode, mutedMain) {
	return E('div', { 'class': 'frpcox-card frpcox-card-' + tone }, [
		E('div', { 'class': 'frpcox-card-head' }, [
			E('span', { 'class': 'frpcox-card-title' }, title),
			E('span', { 'class': 'frpcox-dot frpcox-dot-' + dotTone }, dotText)
		]),
		E('div', {}, [
			E('div', { 'class': 'frpcox-card-main' + (mutedMain ? ' frpcox-muted' : ''), 'title': mainText }, mainText),
			E('div', { 'class': 'frpcox-card-sub', 'title': typeof subNode === 'string' ? subNode : null }, subNode)
		])
	]);
}

return view.extend({
	actionInProgress: null,
	lastStatus: { running: false, pid: null },
	transientNote: null,
	noteTimer: null,
	pollFn: null,
	readonly: false,

	load: function () {
		return Promise.all([
			uci.load('frpc'),
			frpcox.getServiceStatus()
		]);
	},

	getRestingNote: function (status, summary) {
		if (!summary.serverAddr)
			return {
				tone: '',
				text: _('Server address is not configured yet. Configure it under FRPCox Settings and click Save & Apply.')
			};

		if (summary.enabled === 0)
			return {
				tone: '',
				text: _('No enabled proxy or visitor rules yet. Add or enable a rule below and click Save & Apply.')
			};

		if (!status.running)
			return {
				tone: '',
				text: _('FRPCox is currently stopped. Click Start Service above or click Save & Apply after changing settings.')
			};

		return {
			tone: 'info',
			text: _('Changes to proxy or visitor rules take effect after clicking Save & Apply.')
		};
	},

	setTransientNote: function (tone, text, shake) {
		if (this.noteTimer) {
			window.clearTimeout(this.noteTimer);
			this.noteTimer = null;
		}

		this.transientNote = { tone: tone, text: text, shake: !!shake };
		this.applyNoteDOM(this.transientNote);

		this.noteTimer = window.setTimeout(L.bind(function () {
			this.transientNote = null;
			this.noteTimer = null;
			this.applyNoteDOM(this.getRestingNote(this.lastStatus, frpcox.readFrpcoxSummary()));
		}, this), 4500);
	},

	applyNoteDOM: function (note) {
		const noteEl = document.getElementById('frpcox_status_note');
		if (!noteEl)
			return;

		noteEl.className = 'frpcox-note' + (note.tone ? ' frpcox-note-' + note.tone : '');
		noteEl.textContent = note.text;

		if (note.shake) {
			noteEl.classList.remove('frpcox-note-shake');
			void noteEl.offsetWidth;
			noteEl.classList.add('frpcox-note-shake');
		}
	},

	updateCountPill: function (summary) {
		const pill = document.getElementById('frpcox_rules_count');
		if (pill)
			pill.textContent = String(summary.total);
	},

	renderStatusPanelContents: function (panel, status) {
		const summary = frpcox.readFrpcoxSummary();
		const busy = !!this.actionInProgress;
		const readonly = this.readonly;

		frpcox.updateServiceBadge(status);
		this.updateCountPill(summary);

		let toggleLabel;
		if (this.actionInProgress === 'start')
			toggleLabel = _('Starting...');
		else if (this.actionInProgress === 'stop')
			toggleLabel = _('Stopping...');
		else
			toggleLabel = status.running ? _('Stop Service') : _('Start Service');

		const restartLabel = this.actionInProgress === 'restart'
			? _('Restarting...')
			: _('Restart');

		const toggleBtn = E('button', {
			'type': 'button',
			'class': 'cbi-button frpcox-btn-primary-action ' + (status.running ? 'cbi-button-negative' : 'cbi-button-positive'),
			'disabled': (busy || readonly) ? true : null,
			'click': L.bind(function () {
				this.handleServiceAction(status.running ? 'stop' : 'start');
			}, this)
		}, toggleLabel);

		const restartBtn = E('button', {
			'type': 'button',
			'class': 'cbi-button cbi-button-neutral',
			'disabled': (busy || readonly || !status.running) ? true : null,
			'click': L.bind(function () {
				this.handleServiceAction('restart');
			}, this)
		}, restartLabel);

		let statusTone = 'muted';
		let statusDotTone = 'err';
		let statusDotText = _('Stopped');
		let statusMain = _('Stopped');
		let statusSub = _('Daemon is not running');

		if (status.running) {
			statusTone = 'ok';
			statusDotTone = 'ok';
			statusDotText = _('Running');
			statusMain = _('Running');
			statusSub = status.pid
				? _('PID %d · Auto-respawn: %s').format(status.pid, summary.respawnEnabled ? _('On') : _('Off'))
				: _('Auto-respawn: %s').format(summary.respawnEnabled ? _('On') : _('Off'));
		} else if (!summary.serverAddr) {
			statusTone = 'warn';
			statusDotTone = 'warn';
			statusDotText = _('Waiting');
			statusMain = _('Not Started');
			statusSub = _('Server address required');
		}

		const serverEndpoint = summary.serverAddr
			? '%s:%s'.format(summary.serverAddr, summary.serverPort)
			: _('Not configured');
		const serverSub = summary.serverAddr
			? _('%s · TLS %s · %s').format(
				summary.protocol,
				summary.tlsEnabled ? _('On') : _('Off'),
				summary.authLabel
			)
			: E('a', {
				'class': 'frpcox-card-link',
				'href': L.url('admin/services/frpcox/settings')
			}, _('Configure in FRPCox Settings →'));

		const rulesMain = summary.total > 0
			? _('%d / %d enabled').format(summary.enabled, summary.total)
			: _('None configured');
		const rulesSub = summary.total > 0
			? _('Proxies: %d · Visitors: %d · Disabled: %d').format(summary.proxies, summary.visitors, summary.disabled)
			: _('Add proxy or visitor rules below');

		const note = this.transientNote || this.getRestingNote(status, summary);

		dom.content(panel, [
			E('div', { 'class': 'frpcox-header-bar' }, [
				E('h3', {}, _('Service Status')),
				E('div', { 'class': 'frpcox-toolbar' }, [toggleBtn, restartBtn])
			]),
			E('div', { 'class': 'frpcox-summary-grid' }, [
				buildStatusCard(
					_('Daemon Status'),
					statusTone,
					statusDotTone,
					statusDotText,
					statusMain,
					statusSub,
					!status.running
				),
				buildStatusCard(
					_('Server Endpoint'),
					summary.serverAddr ? 'info' : 'warn',
					summary.serverAddr ? 'info' : 'warn',
					summary.serverAddr ? _('Configured') : _('Missing'),
					serverEndpoint,
					serverSub,
					!summary.serverAddr
				),
				buildStatusCard(
					_('Proxies & Visitors'),
					summary.enabled > 0 ? 'info' : 'muted',
					summary.enabled > 0 ? 'ok' : 'muted',
					summary.enabled > 0 ? _('Active') : _('Empty'),
					rulesMain,
					rulesSub,
					summary.total === 0
				)
			]),
			E('div', {
				'id': 'frpcox_status_note',
				'class': 'frpcox-note' + (note.tone ? ' frpcox-note-' + note.tone : '')
			}, note.text)
		]);
	},

	handleServiceAction: function (action) {
		if (this.readonly || this.actionInProgress)
			return;

		const summary = frpcox.readFrpcoxSummary();
		if ((action === 'start' || action === 'restart') && !summary.serverAddr) {
			this.setTransientNote('err',
				_('Cannot start service: please configure and apply the server address first.'),
				true);
			return;
		}

		const panel = document.getElementById('frpcox_status_panel');
		this.actionInProgress = action;

		const pendingMsg = action === 'start'
			? _('Starting FRPCox...')
			: action === 'stop'
				? _('Stopping FRPCox...')
				: _('Restarting FRPCox...');

		this.transientNote = { tone: 'info', text: pendingMsg, shake: false };
		if (panel)
			this.renderStatusPanelContents(panel, this.lastStatus);

		return frpcox.callRcInit('frpc', action).then(L.bind(function () {
			return frpcox.delayMs(900).then(frpcox.getServiceStatus).then(L.bind(function (st) {
				const expectedRunning = (action !== 'stop');
				if (st.running === expectedRunning)
					return st;

				return frpcox.delayMs(700).then(frpcox.getServiceStatus);
			}, this));
		}, this)).then(L.bind(function (finalStatus) {
			this.lastStatus = finalStatus;
			this.actionInProgress = null;

			const expectedRunning = (action !== 'stop');
			if (finalStatus.running !== expectedRunning) {
				if (panel)
					this.renderStatusPanelContents(panel, finalStatus);

				this.setTransientNote('err',
					action === 'stop'
						? _('FRPCox did not stop cleanly. Check system logs for details.')
						: _('FRPCox failed to stay running. Verify server settings and logs.'),
					true);
				return;
			}

			if (panel)
				this.renderStatusPanelContents(panel, finalStatus);

			const okMsg = action === 'start'
				? _('FRPCox started successfully.')
				: action === 'stop'
					? _('FRPCox stopped.')
					: _('FRPCox restarted successfully.');

			this.setTransientNote('ok', okMsg, false);
		}, this)).catch(L.bind(function (err) {
			this.actionInProgress = null;
			return frpcox.getServiceStatus().then(L.bind(function (st) {
				this.lastStatus = st;
				if (panel)
					this.renderStatusPanelContents(panel, st);
				this.setTransientNote('err',
					_('Service action failed: %s').format(frpcox.cleanRpcError(err)),
					true);
			}, this));
		}, this));
	},

	render: function (loadData) {
		frpcox.injectStyle();

		const initialStatus = (loadData && loadData[1]) || { running: false, pid: null };
		this.lastStatus = initialStatus;

		const m = new form.Map('frpc', _('FRPCox'),
			_('Monitor FRPCox runtime status and manage proxy or visitor rules.'));
		this.readonly = !L.hasViewPermission();
		frpcox.guardUciDeleteNotFound(m.data, 'frpc');

		/* ── Section 1: Status Overview Panel ── */
		let s = m.section(form.NamedSection, '_status');
		s.anonymous = true;
		s.render = L.bind(function () {
			this.readonly = !!m.readonly || !L.hasViewPermission();
			const panel = E('div', {
				'id': 'frpcox_status_panel',
				'class': 'frpcox-panel'
			});

			this.renderStatusPanelContents(panel, this.lastStatus);
			return panel;
		}, this);

		/* ── Section 2: Proxy / Visitor Rules Table (Detached Capsule Header) ── */
		s = m.section(form.GridSection, 'conf', _('Proxy / Visitor Rules'));
		s.anonymous = true;
		s.addremove = true;
		s.sortable = true;
		s.nodescriptions = true;
		s.addbtntitle = _('Add new proxy or visitor...');

		s.filter = function (section_id) {
			return section_id !== 'common';
		};

		s.tab('general', _('General Settings'));
		s.tab('transport', _('Transport'));
		s.tab('http', _('HTTP / Domain'));
		s.tab('plugin', _('Plugin'));
		s.tab('stcp_xtcp', _('STCP / XTCP / SUDP'));
		s.tab('health', _('Health Check'));
		s.tab('lb', _('Load Balancer'));
		s.tab('metadata', _('Metadata'));

		frpcox.addOpts(s, 'general', frpcox.baseProxyConf, { modalonly: null });
		frpcox.addOpts(s, 'transport', frpcox.proxyTransportConf, { optional: true, modalonly: true });

		frpcox.addOpts(s, 'http', frpcox.domainConf, {
			optional: true,
			modalonly: true,
			depends: [{ type: 'http' }, { type: 'https' }, { type: 'tcpmux' }]
		});

		frpcox.addOpts(s, 'http', frpcox.httpProxyConf, {
			optional: true,
			modalonly: true,
			depends: { type: 'http' }
		});

		frpcox.addOpts(s, 'http', frpcox.httpAuthConf, {
			optional: true,
			modalonly: true,
			depends: [{ type: 'http' }, { type: 'tcpmux' }]
		});

		frpcox.addOpts(s, 'http', frpcox.routeByHTTPUserConf, {
			optional: true,
			modalonly: true,
			depends: [{ type: 'http' }, { type: 'tcpmux' }]
		});

		frpcox.addOpts(s, 'http', frpcox.tcpmuxConf, {
			optional: true,
			modalonly: true,
			depends: { type: 'tcpmux' }
		});

		frpcox.addOpts(s, 'plugin', frpcox.pluginConf, {
			optional: true,
			modalonly: true
		});

		frpcox.addOpts(s, 'stcp_xtcp', frpcox.stcpXtcpConf, {
			optional: true,
			modalonly: true,
			depends: [{ type: 'stcp' }, { type: 'xtcp' }, { type: 'sudp' }]
		});

		frpcox.addOpts(s, 'health', frpcox.healthCheckConf, {
			optional: true,
			modalonly: true,
			depends: frpcox.healthCheckDepends
		});

		frpcox.addOpts(s, 'lb', frpcox.loadBalancerConf, {
			optional: true,
			modalonly: true
		});

		frpcox.addOpts(s, 'metadata', frpcox.metadataConf, {
			optional: true,
			modalonly: true
		});

		const viewCtx = this;
		const origGridRender = s.render;
		s.render = function () {
			return Promise.resolve(origGridRender.apply(this, arguments)).then(function (sectionEl) {
				const summary = frpcox.readFrpcoxSummary();
				const h3 = sectionEl.querySelector(':scope > h3');

				if (h3 && !h3.querySelector('#frpcox_rules_count'))
					h3.appendChild(E('span', { 'id': 'frpcox_rules_count', 'class': 'frpcox-count-pill' }, String(summary.total)));
				else if (h3) {
					const existingPill = h3.querySelector('#frpcox_rules_count');
					if (existingPill)
						existingPill.textContent = String(summary.total);
				}

				const table = sectionEl.querySelector(':scope > table.table');
				const createBar = sectionEl.querySelector(':scope > .cbi-section-create');

				if (table && !table.parentNode.classList.contains('frpcox-panel-body')) {
					const bodyWrap = E('div', { 'class': 'frpcox-panel-body' });
					sectionEl.insertBefore(bodyWrap, table);
					bodyWrap.appendChild(table);
					if (createBar)
						bodyWrap.appendChild(createBar);
				}

				const statusPanel = document.getElementById('frpcox_status_panel');
				if (statusPanel)
					viewCtx.renderStatusPanelContents(statusPanel, viewCtx.lastStatus);

				return sectionEl;
			});
		};

		return m.render().then(L.bind(function (mapEl) {
			this.readonly = !!m.readonly || !L.hasViewPermission();
			mapEl.classList.add('frpcox-view', 'frpcox-view-split');

			frpcox.attachHeaderBadge(mapEl, this.lastStatus);

			if (this.pollFn)
				poll.remove(this.pollFn);

			this.pollFn = L.bind(function () {
				if (this.actionInProgress)
					return Promise.resolve();

				return frpcox.getServiceStatus().then(L.bind(function (status) {
					if (this.actionInProgress)
						return;

					this.lastStatus = status;
					const panel = document.getElementById('frpcox_status_panel');
					if (panel)
						this.renderStatusPanelContents(panel, status);
				}, this));
			}, this);

			poll.add(this.pollFn, 5);

			return mapEl;
		}, this));
	}
});
