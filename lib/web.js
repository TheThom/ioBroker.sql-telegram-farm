/**
 * ioBroker Web Extension für den Adapter "sql-telegram-farm"
 */
function SqlTelegramFarmWebExtension(server, webSettings, adapter, instanceSettings, app) {
	this.app = app;
	this.adapter = adapter;
	this.settings = webSettings;

	this.targetAdapterName = 'sql-telegram-farm';
	this.targetNamespace =
		instanceSettings && instanceSettings._id
			? instanceSettings._id.replace('system.adapter.', '')
			: this.targetAdapterName + '.0';

	this.initRoutes();
}

SqlTelegramFarmWebExtension.prototype.initRoutes = function () {
	const basisPfade = ['/' + this.targetAdapterName, '/' + this.targetNamespace];

	basisPfade.forEach((basis) => {
		// 1. Bestehende Route: Aktion ausführen (/api/berechne)
		this.app.get(basis + '/api/berechne', (req, res) => {
			res.setHeader('Content-Type', 'application/json');

			if (this.settings && this.settings.auth && !req.user) {
				return res.status(401).send(JSON.stringify({ success: false, error: 'Nicht autorisiert' }));
			}

			const uebergebenerWert = req.query.wert || '';
			let antwortGesendet = false;

			const timeout = setTimeout(() => {
				if (!antwortGesendet) {
					antwortGesendet = true;
					res.status(504).send(JSON.stringify({ success: false, error: 'Adapter Timeout' }));
				}
			}, 5000);

			this.adapter.sendTo(this.targetNamespace, 'berechne', { wert: uebergebenerWert }, (response) => {
				clearTimeout(timeout);
				if (antwortGesendet) return;
				antwortGesendet = true;

				if (response && response.error) {
					res.status(500).send(JSON.stringify({ success: false, error: response.error }));
				} else {
					res.status(200).send(JSON.stringify({ success: true, result: response }));
				}
			});
		});

		// 2. NEUE ROUTE: Sicherer Lesezugriff NUR auf users.cache (/api/cache)
		this.app.get(basis + '/api/cache', (req, res) => {
			res.setHeader('Content-Type', 'application/json');

			if (this.settings && this.settings.auth && !req.user) {
				return res.status(401).send(JSON.stringify({ success: false, error: 'Nicht autorisiert' }));
			}

			const stateId = this.targetNamespace + '.users.Thomas.cache';
			this.adapter.getForeignState(stateId, (err, state) => {
				if (err || !state) {
					return res.status(500).send(
						JSON.stringify({
							success: false,
							error: 'Datenpunkt users.cache nicht gefunden oder leer',
						}),
					);
				}

				res.status(200).send(
					JSON.stringify({
						success: true,
						data: state.val,
						ts: state.ts, // Zeitstempel der letzten Änderung
					}),
				);
			});
		});
	});

	this.adapter.log.info(`[${this.targetNamespace}] Web-API erfolgreich registriert.`);
};

module.exports = SqlTelegramFarmWebExtension;
