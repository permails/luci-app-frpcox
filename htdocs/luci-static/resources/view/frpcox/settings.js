// SPDX-License-Identifier: Apache-2.0
// Copyright (C) 2026 permails <logo@permails.com>

'use strict';
'require view';
'require form';
'require uci';
'require poll';
'require view.frpcox.common as frpcox';

return view.extend({
	lastStatus: { running: false, pid: null },
	pollFn: null,

	load: function () {
		return Promise.all([
			uci.load('frpc'),
			frpcox.getServiceStatus()
		]);
	},

	render: function (loadData) {
		frpcox.injectStyle();

		const initialStatus = (loadData && loadData[1]) || { running: false, pid: null };
		this.lastStatus = initialStatus;

		const m = new form.Map('frpc', _('FRPCox Settings'),
			_('Configure remote server connection, authentication, transport, TLS/QUIC, Web server, logging, and startup options.'));
		frpcox.guardUciDeleteNotFound(m.data, 'frpc');

		const s = m.section(form.NamedSection, 'common', 'conf');
		s.dynamic = true;

		s.tab('common', _('Common Settings'));
		s.tab('auth', _('Authentication'));
		s.tab('transport', _('Transport Settings'));
		s.tab('tls_quic', _('TLS / QUIC'));
		s.tab('web', _('Web Server'));
		s.tab('advanced', _('Advanced'));
		s.tab('log', _('Log Settings'));
		s.tab('init', _('Startup Settings'));

		frpcox.addOpts(s, 'common', frpcox.commonBaseConf, { optional: true });
		frpcox.addOpts(s, 'auth', frpcox.commonAuthConf, { optional: true });
		frpcox.addOpts(s, 'transport', frpcox.commonTransportConf, { optional: true });
		frpcox.addOpts(s, 'tls_quic', frpcox.commonTlsQuicConf, { optional: true });
		frpcox.addOpts(s, 'web', frpcox.commonWebConf, { optional: true });
		frpcox.addOpts(s, 'advanced', frpcox.commonAdvancedConf, { optional: true });
		frpcox.addOpts(s, 'log', frpcox.commonLogConf, { optional: true });

		const o = s.taboption('init', form.SectionValue, 'init', form.TypedSection, 'init', _('Startup Settings'));
		const initSection = o.subsection;
		initSection.anonymous = true;
		initSection.dynamic = true;

		frpcox.addOpts(initSection, null, frpcox.startupConf);

		return m.render().then(L.bind(function (mapEl) {
			mapEl.classList.add('frpcox-view', 'frpcox-view-settings');
			frpcox.attachHeaderBadge(mapEl, this.lastStatus);

			if (this.pollFn)
				poll.remove(this.pollFn);

			this.pollFn = L.bind(function () {
				return frpcox.getServiceStatus().then(L.bind(function (status) {
					this.lastStatus = status;
					frpcox.updateServiceBadge(status);
				}, this));
			}, this);

			poll.add(this.pollFn, 5);

			return mapEl;
		}, this));
	}
});
