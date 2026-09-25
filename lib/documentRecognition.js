const { GoogleGenAI } = require('@google/genai');
const fs = require('fs');

const MENU = require('./menu.json');
//const tesseract = require('node-tesseract-ocr');
//const sharp = require('sharp');
//const fuse = require('fuse.js');

const TELEGRAM_NODE = 'telegram.';
class docRec {
	constructor(options) {
		this.options = options || {};
		this.config = options.adapter.adapterConfig.native;
		this.adapter = options.adapter;
		this.genAI = new GoogleGenAI({ apiKey: this.config.ai.apiKey });
	}

	async recognice(user, userCache) {
		const type = userCache[MENU.DIALOG.DOCREC.TYPE._];
		const fileExtension = userCache[MENU.DIALOG.DOCREC.FILE._].split('.').pop().toLowerCase();
		try {
			if (fileExtension !== 'jpg' && fileExtension !== 'jpeg' && fileExtension !== 'pdf') {
				this.sendTextToUser(
					user,
					'docRec: recognice "' +
						type +
						'" - filetype: "' +
						fileExtension +
						'" not supported. Only jpg/jpeg and pdf are supported',
				);
				return false;
			}
			switch (type) {
				case MENU.DIALOG.DOCREC.TYPE.RECEIPT: {
					const base64Data = fs.readFileSync(userCache[MENU.DIALOG.DOCREC.FILE._]).toString('base64');
					try {
						this.sendTextToUser(user, 'einlesen..');
						let promt = '';
						let mimeType = '';
						if (fileExtension === 'pdf') {
							promt =
								'Gib die Rechnung in JSON aus. Der Preis bezieht sich auf Stückzahl 1. Es muss mindestens einen Eintrag in items geben. Felder: store_name, address[street, housenumber, city, postcode], items[name, price, item_id, quantity], total, datetime im Format YYYY-MM-DD hh:mm:ss';
							mimeType = 'application/pdf';
						} else if (fileExtension === 'jpeg' || fileExtension === 'jpg') {
							promt =
								'Gib den Kassenbeleg in JSON aus. Der Preis bezieht sich auf Stückzahl 1. Es muss mindestens einen Eintrag in items geben. Felder: store_name, address[street, housenumber, city, postcode], items[name, price, item_id, quantity], total, datetime im Format YYYY-MM-DD hh:mm:ss';
							mimeType = 'image/jpeg';
						}
						const result = await this.genAI.models.generateContent({
							model: this.config.ai.model, // Aktuellstes Modell
							contents: [
								{
									role: 'user',
									parts: [
										{
											text: promt,
										},
										{
											inlineData: {
												data: base64Data,
												mimeType: mimeType,
											},
										},
									],
								},
							],
						});
						const resultTextString = result.text
							? result.text.replace(/```json|```/g, '').trim()
							: '{"store_name" : "noResult"}';
						const resultTextJson = JSON.parse(resultTextString);
						this.adapter.log.warn(JSON.stringify(resultTextJson));

						//Make sure all fields exists:
						for (const item in resultTextJson.items) {
							//this.adapter.log.warn(resultTextJson.items[item].name);
							resultTextJson.items[item].quantity = resultTextJson.items[item].quantity
								? resultTextJson.items[item].quantity
								: '1';
							resultTextJson.items[item].name = resultTextJson.items[item].name
								? resultTextJson.items[item].name
								: 'null';
							resultTextJson.items[item].price = resultTextJson.items[item].price
								? resultTextJson.items[item].price
								: 'null';
							resultTextJson.items[item].item_id = resultTextJson.items[item].item_id
								? resultTextJson.items[item].item_id
								: 'null';
						}

						resultTextJson.store_name = resultTextJson.store_name ? resultTextJson.store_name : 'null';
						resultTextJson.total = resultTextJson.total ? resultTextJson.total : 'null';
						resultTextJson.address.street = resultTextJson.address.street
							? resultTextJson.address.street
							: 'null';
						resultTextJson.address.housenumber = resultTextJson.address.housenumber
							? resultTextJson.address.housenumber
							: 'null';
						resultTextJson.address.city = resultTextJson.address.city
							? resultTextJson.address.city
							: 'null';
						resultTextJson.address.postcode = resultTextJson.address.postcode
							? resultTextJson.address.postcode
							: 'null';

						resultTextJson.datetime = resultTextJson.datetime
							? resultTextJson.datetime
							: '2000-01-01 00:00';

						const text = [];
						text.push('### Kassenbeleg ###');
						text.push(resultTextJson.store_name);
						text.push(resultTextJson.address.street + ' ' + resultTextJson.address.housenumber);
						text.push(resultTextJson.address.postcode + ' ' + resultTextJson.address.city);
						text.push(resultTextJson.datetime);

						text.push('SUMME:' + resultTextJson.total + '€');
						text.push(' ');
						for (const item of resultTextJson.items) {
							text.push(item.price + ' ' + item.quantity + 'x (' + item.item_id + ')' + item.name);
						}
						await this.sendTextToUser(user, text);

						return resultTextJson;
					} catch (error) {
						this.adapter.log.warn('Fehler: ' + String(error));
						await this.sendTextToUser(user, 'Fehler bei der Belegerfassung');
						await this.sendTextToUser(user, String(error));
					}

					return 'false';
				}

				default:
					this.sendTextToUser(user, 'docRec: recognice "' + type + '"not available');
					this.sendTextToUser(user, 'Parameters: "' + JSON.stringify(userCache) + '"');
					return false;
			}
		} catch (err) {
			this.adapter.log.error(String(err));
			this.sendTextToUser(user, 'docRec: "' + type + '" - ' + err);
			this.sendTextToUser(user, 'Parameters: "' + JSON.stringify(userCache) + '"');
		}
		return false;
	}

	async sendTextToUser(user, text) {
		let displayText = '';
		if (!user) {
			this.adapter.log.warn('sendTextToUser: No user defined; text: "' + text + '"');
		}

		if (Array.isArray(text)) {
			for (let i = 0; i < text.length; i++) {
				displayText += text[i] + '\n';
			}
		} else {
			displayText = text;
		}
		//displayText = displayText.substring(0, 4095); //Max Limit of Text is 4096
		const SPECIAL_CHARS = [
			// '\\',
			'_',
			//'*',
			'[',
			']',
			//'(',
			//')',
			'~',
			'`',
			'>',
			'<',
			//	'&',
			//'#',
			'+',
			//'-',
			'=',
			//'|',
			'{',
			'}',
			//	'.',
			//'!',
		]; //Take care of special characters
		for (const num in SPECIAL_CHARS) {
			displayText = displayText.replaceAll(SPECIAL_CHARS[num], '[Invalid]');
		}

		this.adapter.sendTo(
			TELEGRAM_NODE + this.config.telegram.instance,
			'send',
			{
				text: displayText,
				user: user,
				parse_mode: 'html',
			},
			(instance, message) => {
				if (message) {
					this.adapter.log.error('sendTextToUser:' + instance + message);
				}
			},
		);
	}
}

/*
function createDateTime() {
	const date = new Date(Date.now());
	return (
		date.getUTCFullYear() +
		'-' +
		(date.getUTCMonth() + 1) +
		'-' +
		date.getUTCDate() +
		' ' +
		date.getUTCHours() +
		':' +
		date.getUTCMinutes() +
		':' +
		date.getUTCSeconds()
	);
}
	*/
module.exports = docRec;
