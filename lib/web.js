/**
 * ioBroker Web Extension für den Adapter "sql-telegram-farm"
 */
function SqlTelegramFarmWebExtension(server, settings, adapter) {
	this.app = server.app;
	this.adapter = adapter;
	this.settings = settings;

	// Routen direkt initialisieren
	this.initRoutes();
}

SqlTelegramFarmWebExtension.prototype.initRoutes = function () {
	const adapterName = this.adapter.name; // "sql-telegram-farm"

	// Registriert beide Pfade, um 404-Fehler im Frontend auszuschließen
	const pfade = ['/' + adapterName + '/api/berechne', '/' + this.adapter.namespace + '/api/berechne'];

	pfade.forEach((pfad) => {
		this.app.get(pfad, (req, res) => {
			res.setHeader('Content-Type', 'application/json');

			// Sicherheitsschutz (ioBroker-Authentifizierung)
			if (this.settings.auth && !req.user) {
				res.status(401).send(JSON.stringify({ success: false, error: 'Nicht autorisiert' }));
				return;
			}

			const uebergebenerWert = req.query.wert || '';
			let antwortGesendet = false;

			// Timeout-Absicherung (5 Sekunden), falls der Hauptadapter nicht läuft/antwortet
			const timeout = setTimeout(() => {
				if (!antwortGesendet) {
					antwortGesendet = true;
					this.adapter.log.warn('Timeout bei Anfrage an ' + this.adapter.namespace);
					res.status(504).send(
						JSON.stringify({
							success: false,
							error: 'Adapter antwortet nicht (Timeout)',
						}),
					);
				}
			}, 5000);

			// Nachricht über ioBroker-Message-System an main.js senden
			this.adapter.sendTo(this.adapter.namespace, 'berechne', { wert: uebergebenerWert }, (response) => {
				clearTimeout(timeout);
				if (antwortGesendet) return;
				antwortGesendet = true;

				if (response && response.error) {
					res.status(500).send(
						JSON.stringify({
							success: false,
							error: response.error,
						}),
					);
				} else {
					res.status(200).send(
						JSON.stringify({
							success: true,
							result: response,
						}),
					);
				}
			});
		});
	});

	this.adapter.log.info('Web-API erfolgreich auf Pfaden registriert: ' + pfade.join(', '));
};

// Als Konstruktor-Funktion exportieren
module.exports = SqlTelegramFarmWebExtension;
