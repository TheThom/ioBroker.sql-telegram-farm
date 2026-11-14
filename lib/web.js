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
				res.status(401).send(JSON.stringify({ error: 'Nicht autorisiert' }));
				return;
			}

			const uebergebenerWert = req.query.wert || '';

			// Funktion in der main.js aufrufen
			if (typeof this.adapter.verarbeiteWebKlick === 'function') {
				this.adapter.verarbeiteWebKlick(uebergebenerWert, (ergebnis) => {
					res.status(200).send(JSON.stringify({ success: true, result: ergebnis }));
				});
			} else {
				this.adapter.log.error('Die Funktion verarbeiteWebKlick fehlt in der main.js!');
				res.status(500).send(
					JSON.stringify({
						success: false,
						error: 'Backend-Methode nicht in main.js implementiert',
					}),
				);
			}
		});
	});

	this.adapter.log.info('Web-API erfolgreich auf Pfaden registriert: ' + pfade.join(', '));
};

// Als Konstruktor-Funktion exportieren
module.exports = SqlTelegramFarmWebExtension;
