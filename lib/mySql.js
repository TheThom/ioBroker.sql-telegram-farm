const mysql = require('mysql2/promise');

const MENU = require('./menu.json');
const MYSQL = require('./mySql.json');

const TELEGRAM_NODE = 'telegram.';

let mySqlCon;

class mySql {
	constructor(options) {
		this.options = options || {};
		this.config = options.adapter.adapterConfig.native;
		this.adapter = options.adapter;
		this.mySqlEnsureConnection();
	}

	async execute(user, sqlFunction, parameters) {
		try {
			await this.mySqlEnsureConnection(user);
			switch (sqlFunction) {
				case 'firewood.printStatus': {
					//Calculate statistics
					/*	const [result] = awaitmySqlCon.query(
					'SELECT id, nr, amount, 	(SELECT propertyText FROM wood_datapoints WHERE wood.typ = wood_datapoints.propertyInt) AS typ, humidity, ' +
						'(SELECT dateMod FROM wood w1 WHERE w1.Id = wood.Id ORDER BY dateMod DESC LIMIT 1) AS dateCreation, ' +
						'(SELECT propertyText FROM wood_datapoints WHERE wood.location = wood_datapoints.propertyInt) AS location ' +
						'FROM wood WHERE activ > 1 ORDER BY humidity',
				);*/
					const [result] = await mySqlCon.query(
						'SELECT id AS idTemp, id, nr, amount, typ, humidity, notes, location, ' +
							'(SELECT dateMod FROM wood WHERE activ >0 and id=idTemp ORDER BY dateMod LIMIT 1) AS dateCreate ' +
							'FROM wood WHERE activ = 2 ORDER BY humidity',
					);

					const [resultStat] = await mySqlCon.query(
						'SELECT SUM(amount) AS amountTotal, ' +
							'(SELECT SUM(amount) FROM wood WHERE humidity < 18 AND activ = 2) AS amountFinished, ' +
							'Round(AVG(humidity),1) AS humidityAvg ' +
							'FROM wood WHERE activ = 2',
					);

					const text = [];
					text[0] = '<b>Brennholzstatus:</b>    ' + createDateTime();
					text[1] = ' ';
					text[2] = '<code>';
					for (let i = 0; i < result.length; i++) {
						if (result[i].humidity < 10) {
							result[i].humidity = ' ' + result[i].humidity;
						}
						if (result[i].nr < 10) {
							result[i].nr = ' ' + result[i].nr;
						}
						text.push(
							result[i].humidity +
								'%   ' +
								result[i].amount +
								'Ster  #' +
								result[i].nr +
								'  ' +
								result[i].location +
								'\r\n ' +
								result[i].dateCreate.getUTCFullYear() +
								'_' +
								(result[i].dateCreate.getUTCMonth() + 1) +
								' ' +
								result[i].typ +
								' ' +
								result[i].notes +
								'\r\n',
						);
					}

					text.push('\n');
					text.push('</code>');
					text.push('#####################');
					text.push('###<b> Zusammenfassung</b>###');
					text.push('#####################');
					text.push('<code>');
					//Enter Statistics
					text.push(
						'Menge gesamt      : </code><span class="tg-spoiler">' +
							resultStat[0].amountTotal +
							'Ster</span><code>',
					);
					text.push(
						'Menge &lt18%        : </code><span class="tg-spoiler">' +
							resultStat[0].amountFinished +
							'Ster</span><code>',
					);
					text.push(
						'Durchschn. Feuchte: </code><span class="tg-spoiler">' +
							resultStat[0].humidityAvg +
							'%</span><code>',
					);
					text.push('</code>');

					await this.sendTextToUser(user, text);
					return true;
				}
				case 'firewood.saveNew': {
					//Create the new entry
					const [maxId] = await mySqlCon.query('SELECT MAX(id) As id FROM wood');
					const sql =
						'INSERT INTO wood (id, activ, nr, amount, typ, dateMod, humidity, notes, location, user) ';
					const arrValues = [
						String(maxId[0].id + 1),
						'2',
						String(parameters['newNr']),
						String(parameters['amount']),
						String(parameters['typ']),
						String(parameters['dateMod']),
						String(parameters['humidity']),
						String(parameters['notes']),
						String(parameters['location']),
						String(user),
					];
					const values = generateSqlValues(arrValues);
					const [result] = await mySqlCon.query(sql + values);
					if (result.warningStatus == '') {
						await this.sendTextToUser(
							user,
							'Neuer Eintrag ' + parameters['nr'] + ' erfolgreich gespeichert',
						);
						return true;
					}
					await this.sendTextToUser(user, 'Fehler beim Speichern: ' + result.warningStatus);
					return false;
				}
				case 'firewood.saveEdit': {
					//Set the last entry to "History"
					const sql = 'UPDATE wood SET activ="1" WHERE activ="2" AND id="' + parameters['id'] + '"';
					const [saveResult] = await mySqlCon.query(sql);
					if (saveResult.warningStatus == '') {
						//Insert the new row
						const sql =
							'INSERT INTO wood (id, activ, nr, amount, typ, dateMod, humidity, notes, location, user) ';
						const arrValues = [
							String(parameters['id']),
							'2',
							String(parameters['nr']),
							String(parameters['amount']),
							String(parameters['typ']),
							String(parameters['dateMod']),
							String(parameters['humidity']),
							String(parameters['notes']),
							String(parameters['location']),
							String(user),
						];
						const values = generateSqlValues(arrValues);
						const [result] = await mySqlCon.query(sql + values);
						if (result.warningStatus == '') {
							return true;
						}
						return false;
					}
					return false;
				}
				case 'firewood.delete': {
					const sql = 'UPDATE wood SET activ="0" WHERE id="' + parameters['/id'] + '"';
					const [result] = await mySqlCon.query(sql);
					if (result.warningStatus == '') {
						return true;
					}
					return false;
				}

				case 'machines.addUse': {
					const machineId = await this.getList(user, MYSQL.GET.MACHINES.MACHINEID, parameters);
					const hourMeterOffset = await this.getList(user, MYSQL.GET.MACHINES.HOUR_METER_OFFSET, parameters);
					const [resultHoursUse] = await mySqlCon.query(
						'SELECT SUM(hoursUse) AS durationTotal FROM machine_use WHERE machineId="' + machineId + '"',
					);
					let additionallyUsedHours = parseFloat(parameters[MENU.MACHINES_CATEGORY.MACHINE.ACTIONS_USE._]);

					if (hourMeterOffset > 0) {
						additionallyUsedHours =
							parseFloat(parameters[MENU.MACHINES_CATEGORY.MACHINE.ACTIONS_USE._]) -
							(parseFloat(resultHoursUse[0].durationTotal) + parseFloat(hourMeterOffset));
						await this.adapter.log.error(String(additionallyUsedHours));
						if (additionallyUsedHours < 0.0 || additionallyUsedHours > 999.0) {
							await this.sendTextToUser(
								user,
								'konnte nicht übernommen werden. Gültige Werte: 0 - 999h zusätzlich',
							);
							await this.sendTextToUser(
								user,
								'Der Stundenzähler hat bereits ' +
									String(parseFloat(resultHoursUse[0].durationTotal) + parseFloat(hourMeterOffset)) +
									'h',
							);
							return false;
						}
					} else {
						if (additionallyUsedHours < 0.0 || additionallyUsedHours > 999.0) {
							await this.sendTextToUser(user, 'konnte nicht übernommen werden. Gültige Werte: 0 - 999h');
							return false;
						}
					}

					const sql = 'INSERT into machine_use (dateUse, machineId, hoursUse, user) ';
					const arrValues = [
						createDateTime(),
						String(machineId),
						String(additionallyUsedHours),
						String(user),
					];
					const values = generateSqlValues(arrValues);
					const [result] = await mySqlCon.query(sql + values);
					if (result.warningStatus == '') {
						return true;
					}
					return false;
				}

				case 'machines.maintenance.done': {
					const maintenanceId = await this.getList(user, MYSQL.GET.MACHINES.MAINTENANCE.ID, parameters);
					const sql = 'INSERT into machine_maintenance_done (maintenanceId, maintenanceDate, notes, user) ';
					const arrValues = [
						String(maintenanceId),
						createDateTime(),
						String(parameters[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.NOTE._]),
						String(user),
					];
					const values = generateSqlValues(arrValues);
					const [result] = await mySqlCon.query(sql + values);
					if (result.warningStatus == '') {
						return true;
					}
					return false;
				}

				case 'machines.maintenance.saveEdit': {
					/*		let sql =
						'SELECT maintenanceId FROM machine_maintenance_plan  WHERE maintenanceId="' +
						parameters[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID._] +
						'"';
					const [existsResult] = await mySqlCon.query(sql);
					//Insert the new row
					if (existsResult != '') {
						sql =
							'UPDATE machine_maintenance_plan SET (machineId, activ, intervalHoursUse, intervalMonth, title, description) WHERE maintenanceId="' +
							String(parameters[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID._]) +
							'"';
					} else {*/
					const sql =
						'REPLACE INTO machine_maintenance_plan (maintenanceId, machineId, activ, intervalHoursUse, intervalMonth, title, description)';
					//		}
					const arrValues = [
						String(parameters[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID._]),
						String(await this.getList(user, MYSQL.GET.MACHINES.MACHINEID, parameters)),
						String(parameters[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.ACTIV._]),
						String(parameters[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.INTERVAL_HOUR._]),
						String(parameters[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.INTERVAL_MONTH._]),
						String(parameters[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.TITLE._]),
						String(parameters[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.DESCRIPTION._]),
					];
					const values = generateSqlValues(arrValues);
					console.log(sql + values);
					const [result] = await mySqlCon.query(sql + values);
					if (result.warningStatus == '') {
						return true;
					}
					return false;
				}
				case 'machines.printHistory': {
					const machineId = await this.getList(user, MYSQL.GET.MACHINES.MACHINEID, parameters);
					const [resultStat] = await mySqlCon.query(
						'SELECT SUM(hoursUse) AS durationTotal, ROUND(AVG(hoursUse),1) AS durationAvg FROM machine_use WHERE machineId="' +
							machineId +
							'"',
					);
					const [history] = await mySqlCon.query(
						'SELECT DATE_FORMAT(dateUse, "%Y-%m-%d") as dateUse, hoursUse, user FROM machine_use WHERE machineId="' +
							machineId +
							'" ORDER BY dateUse',
					);
					const hourMeterOffset = await this.getList(user, MYSQL.GET.MACHINES.HOUR_METER_OFFSET, parameters);

					const text = [];
					text.push(
						'Verlauf von: "<b>' +
							parameters[MENU.MACHINES_CATEGORY.MACHINE._] +
							'</b>"     ' +
							createDateTime(),
					);
					text.push(' ');
					if (hourMeterOffset != 0) {
						text.push('Offset Betriebsstundenzähler: <b>' + hourMeterOffset + 'h</b>');
					}
					text.push('<code>');
					for (let i = 0; i < history.length; i++) {
						text.push(history[i].dateUse + '  ' + history[i].hoursUse + 'h  - ' + history[i].user + '\r\n');
					}

					text.push('\n');
					text.push('</code>');
					text.push('#####################');
					text.push('###<b> Zusammenfassung</b>###');
					text.push('#####################');
					text.push('<code>');
					//Enter Statistics
					text.push(
						'Stunden gesamt    : </code><span class="tg-spoiler">' +
							(parseFloat(resultStat[0].durationTotal) + parseFloat(hourMeterOffset)) +
							'h</span><code>',
					);
					text.push(
						'Durchschn. Dauer  : </code><span class="tg-spoiler">' +
							resultStat[0].durationAvg +
							'h</span><code>',
					);
					text.push('</code>');

					return text;
				}

				case 'receipt.addMapping': {
					const sql = 'INSERT INTO receipt_item_mappings(receiptId, itemId, entityType, entityId) ';
					const arrValues = [
						String(parameters['receipt.addMapping.receiptId']),
						String(parameters['receipt.addMapping.itemId']),
						String(parameters['receipt.addMapping.entityType']),
						String(parameters['receipt.addMapping.entityId']),
					];
					const values = generateSqlValues(arrValues);
					const [result] = await mySqlCon.query(sql + values);
					if (result.warningStatus == '') {
						return true;
					}
					await this.sendTextToUser(
						user,
						'MYSQL.SET.RECEIPT.ADD_MAPPING: warningStatus:' + result.warningStatus,
					);
					return false;
				}

				case MYSQL.SET.RECEIPT.SAVE_DOCREC: {
					const sql = 'INSERT INTO receipt(storeId, total, dateTime, isAssigned, note)';
					const arrValues = [
						String(parameters[MENU.MASTER_DATA.ACCOUNT.EDIT.ID._]),
						String(parameters[MENU.DIALOG.DOCREC.SHOW_REC._]['total'].toFixed(2)),
						String(parameters[MENU.DIALOG.DOCREC.SHOW_REC._]['datetime']),
						parameters[MENU.DIALOG.DOCREC.CATEGORY._] === MENU.DIALOG.DOCREC.CATEGORY.NO_CATEGORY
							? String(0)
							: String(1),
						String(parameters[MENU.DIALOG.DOCREC.FILE_NOTE._]),
					];
					const values = generateSqlValues(arrValues);
					const [result] = await mySqlCon.query(sql + values);
					if (result.warningStatus == '') {
						const [receiptIdArr] = await mySqlCon.query('SELECT LAST_INSERT_ID() AS receiptId');
						const receiptId = receiptIdArr[0].receiptId;
						const sql2 = 'INSERT INTO receipt_items(receipt, item, name, quantity, price, itemId)';
						const arrValues2 = [];

						for (const item in parameters[MENU.DIALOG.DOCREC.SHOW_REC._]['items']) {
							arrValues2.push([
								String(receiptId),
								String(parseInt(item) + 1),
								String(parameters[MENU.DIALOG.DOCREC.SHOW_REC._]['items'][item]['name']),
								String(
									parameters[MENU.DIALOG.DOCREC.SHOW_REC._]['items'][item]['quantity']
										? Number(
												parameters[MENU.DIALOG.DOCREC.SHOW_REC._]['items'][item]['quantity'] ||
													0,
											)
										: 0,
								),
								String(
									parameters[MENU.DIALOG.DOCREC.SHOW_REC._]['items'][item]['price']
										? Number(
												parameters[MENU.DIALOG.DOCREC.SHOW_REC._]['items'][item]['price'] || 0,
											).toFixed(2)
										: 0,
								),
								String(parameters[MENU.DIALOG.DOCREC.SHOW_REC._]['items'][item]['item_id']),
							]);
						}

						const values2 = generateSqlValues(arrValues2);
						const [result] = await mySqlCon.query(sql2 + values2);
						if (result.warningStatus == '') {
							if (parameters[MENU.DIALOG.DOCREC.CATEGORY._] !== MENU.DIALOG.DOCREC.CATEGORY.NO_CATEGORY) {
								const param = {};
								param[MYSQL.SET.RECEIPT.ADD_MAPPING.receiptId] = receiptId;
								param[MYSQL.SET.RECEIPT.ADD_MAPPING.itemId] = '0';
								param[MYSQL.SET.RECEIPT.ADD_MAPPING.entityType] = await this.getEnumId(
									user,
									MYSQL.ENUM.TYPES.RECIEPT.MAPPING.ENTITY_TYPE,
									parameters[MENU.DIALOG.DOCREC.CATEGORY._],
								);
								param[MYSQL.SET.RECEIPT.ADD_MAPPING.entityId] = '0';
								const res = await this.execute(user, 'receipt.addMapping', param);
								if (!res) {
									return false;
								}
							}
							return receiptId;
						} else {
							await this.sendTextToUser(
								user,
								'MYSQL.SET.RECEIPT.SAVE_DOCREC: warningStatus:' + result.warningStatus,
							);
						}
					}
					return false;
				}
				//#region MASTER_DATA
				case MYSQL.SET.MASTER_DATA.SAVE_ACCOUNT: {
					if (parameters[MENU.MASTER_DATA.ACCOUNT.EDIT.ID._] == 0) {
						const [res] = await mySqlCon.query('SELECT MAX(accountId) + 1 AS newId FROM accounts');
						parameters[MENU.MASTER_DATA.ACCOUNT.EDIT.ID._] = String(res[0].newId);
					}
					const sql =
						'REPLACE INTO accounts (accountId, name, category, note, street, houseNumber, postalCode, city, state, countryCode, created)';
					const arrValues = [
						String(parameters[MENU.MASTER_DATA.ACCOUNT.EDIT.ID._]),
						String(parameters[MENU.MASTER_DATA.ACCOUNT.EDIT.NAME._]),
						String(
							await this.getEnumId(
								user,
								MYSQL.ENUM.TYPES.ACCOUNTS.CATEGORY,
								parameters[MENU.MASTER_DATA.ACCOUNT.EDIT.CATEGORY._],
							),
						),
						String(parameters[MENU.MASTER_DATA.ACCOUNT.EDIT.NOTE._]),
						String(parameters[MENU.MASTER_DATA.ACCOUNT.EDIT.STREET._]),
						String(parameters[MENU.MASTER_DATA.ACCOUNT.EDIT.HOUSENUMBER._]),
						String(parameters[MENU.MASTER_DATA.ACCOUNT.EDIT.POSTALCODE._]),
						String(parameters[MENU.MASTER_DATA.ACCOUNT.EDIT.CITY._]),
						String(parameters[MENU.MASTER_DATA.ACCOUNT.EDIT.STATE._]),
						String(
							await this.getEnumId(
								user,
								MYSQL.ENUM.TYPES.ACCOUNTS.COUNTRY_CODES,
								parameters[MENU.MASTER_DATA.ACCOUNT.EDIT.COUNTRYCODE._],
							),
						),
						createDateTime(),
					];
					const values = generateSqlValues(arrValues);
					console.log(sql + values);
					const [result] = await mySqlCon.query(sql + values);
					if (result.warningStatus == '') {
						return true;
					}
					return false;
				}
				//#endregion

				default:
					await this.sendTextToUser(user, 'executeMySql: sqlFunction "' + sqlFunction + '"not available');
					await this.sendTextToUser(user, 'Parameters: "' + JSON.stringify(parameters) + '"');
					return false;
			}
		} catch (err) {
			await this.adapter.log.error(String(err));
			await this.sendTextToUser(user, 'executeMySql: "' + sqlFunction + '" - ' + err);
			await this.sendTextToUser(user, 'Parameters: "' + JSON.stringify(parameters) + '"');
		}
		return false;
	}

	//parameters: firewood.number
	async getDataset(user, sqlFunction, parameters) {
		try {
			await this.mySqlEnsureConnection(user);
			let result = {};
			switch (sqlFunction) {
				case 'firewood.datasetByNumber': {
					const [arrDATASET] = await mySqlCon.query(
						'SELECT id, nr, activ, amount, typ, DATE_FORMAT(dateMod, "%Y-%m-%d") as dateMod, humidity, notes, location FROM wood WHERE activ = "2" AND nr = "' +
							parameters.nr +
							'"',
					);
					console.warn('arrDataset - ' + JSON.stringify(parameters));
					console.warn(arrDATASET);
					result = arrDATASET[0];
					//	result.id = arrDATASET[0].id;
					//	result.nr = arrDATASET[0].nr;
					//	result.amount = arrDATASET[0].amount;
					//	result.typ = arrDATASET[0].typ;
					//	result.dateMod = arrDATASET[0].dateMod;
					//	result.humidity = arrDATASET[0].humidity;
					//	result.notes = arrDATASET[0].notes;
					//	result.location = arrDATASET[0].location;
					console.warn('result');
					console.warn(result);
					return result;
				}

				case MYSQL.GET.MACHINES.MAINTENANCE.DATASET_BY_ID: {
					console.warn(parameters[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID._]);
					const [details] = await mySqlCon.query(
						'SELECT title, description, activ, intervalHoursUse, intervalMonth FROM machine_maintenance_plan WHERE maintenanceId="' +
							parameters[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID._] +
							'";',
					);
					const result = {};
					result[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.TITLE._] = details[0].title;
					result[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.DESCRIPTION._] = details[0].description;
					result[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.ACTIV._] = details[0].activ;
					result[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.INTERVAL_HOUR._] =
						details[0].intervalHoursUse;
					result[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.INTERVAL_MONTH._] =
						details[0].intervalMonth;
					return result;
				}

				default: {
					const WARNING =
						'MySql: getDataset: sqlFunction: "' +
						sqlFunction +
						'" could not be found; User: "' +
						user +
						'", parameters: "' +
						parameters +
						'"';
					await this.sendTextToUser(user, WARNING);
					break;
				}
			}
		} catch (err) {
			await this.sendTextToUser(user, 'MySql: getDataset: "' + sqlFunction + '" - ' + err);
			await this.sendTextToUser(user, 'Parameters' + JSON.stringify(parameters));
		}
		return ['noResults'];
	}

	async getList(user, sqlFunction, parameters) {
		try {
			await this.mySqlEnsureConnection(user);
			switch (sqlFunction) {
				case MYSQL.ENUM.VALID_TEXTS._: {
					const [arrEnum] = await mySqlCon.query(
						'SELECT id, text FROM enum WHERE type = "' + parameters[MYSQL.ENUM.VALID_TEXTS.P_TYPE] + '"',
					);
					const result = [];
					for (const count in arrEnum) {
						result.push(String(arrEnum[count].text));
					}
					return result;
				}
				case MYSQL.ENUM.ID._: {
					const [arrEnum] = await mySqlCon.query(
						'SELECT id FROM enum WHERE type = "' +
							parameters[MYSQL.ENUM.ID.P_TYPE] +
							'" AND text = "' +
							parameters[MYSQL.ENUM.ID.P_TEXT] +
							'"',
					);
					const result = String(arrEnum[0].id);
					return result;
				}
				//#region FIREWOOD
				case 'firewood.usedNumbers': {
					const [arrNr] = await mySqlCon.query('SELECT DISTINCT nr FROM wood WHERE activ > 0 ORDER BY nr');
					const result = [];
					for (const count in arrNr) {
						result.push(String(arrNr[count].nr));
					}
					return result;
				}
				case 'firewood.unUsedNumbers': {
					const result = await this.getList(user, 'firewood.usedNumbers');
					const arrAnswers = [];
					let resultCount = 0;
					let answersCount = 0;
					let testedInt = 1;
					while (answersCount < 20) {
						//Generate 20 free numers, that are not active in use
						if (result[resultCount] != String(testedInt)) {
							arrAnswers.push(String(testedInt));
							answersCount++;
						} else if (result[resultCount] == String(testedInt) && result.length > resultCount + 1) {
							resultCount++;
						}
						testedInt++;
					}
					return arrAnswers;
				}
				case 'firewood.validTypes': {
					const [arrTypes] = await mySqlCon.query('SHOW COLUMNS FROM wood WHERE FIELD = "typ"');
					return mySqlColumnToArray(arrTypes);
				}
				case 'firewood.validLocations': {
					const [arrLocations] = await mySqlCon.query('SHOW COLUMNS FROM wood WHERE FIELD = "location"');
					return mySqlColumnToArray(arrLocations);
				}

				//#endregion
				//#region MACHINES
				case MYSQL.GET.MACHINES.CATEGORY: {
					const [arrNr] = await mySqlCon.query(
						'SELECT DISTINCT category FROM machine_datapoints WHERE activ=1 ORDER BY category',
					);
					const result = [];
					for (const count in arrNr) {
						result.push(String(arrNr[count].category));
					}
					return result;
				}
				case MYSQL.GET.MACHINES.MACHINEID: {
					const [machineId] = await mySqlCon.query(
						'SELECT machineId FROM machine_datapoints WHERE activ=1 AND category="' +
							parameters[MENU.MACHINES_CATEGORY._] +
							'" AND machineName="' +
							parameters[MENU.MACHINES_CATEGORY.MACHINE._] +
							'"',
					);
					return machineId[0].machineId;
				}
				case MYSQL.GET.MACHINES.MAINTENANCE.ID: {
					const machineId = await this.getList(user, MYSQL.GET.MACHINES.MACHINEID, parameters);
					console.log(machineId);
					const [maintenanceId] = await mySqlCon.query(
						'SELECT maintenanceId FROM machine_maintenance_plan WHERE machineId="' +
							machineId +
							'" AND title="' +
							parameters[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE._] +
							'"',
					);
					console.log(parameters);
					return maintenanceId[0].maintenanceId;
				}
				case MYSQL.GET.MACHINES.MAINTENANCE.FREE_ID: {
					const machineId = await this.getList(user, MYSQL.GET.MACHINES.MACHINEID, parameters);
					const [maintenanceId] = await mySqlCon.query(
						'SELECT IFNULL(' +
							'(SELECT(maintenanceId + 1) FROM machine_maintenance_plan WHERE machineId="' +
							machineId +
							'" ORDER BY maintenanceId DESC LIMIT 1),' +
							'(SELECT ' +
							machineId +
							'*10+1)) AS maintenanceId',
					);
					console.log('mtId' + maintenanceId[0].maintenanceId);

					return maintenanceId[0].maintenanceId;
				}
				case MYSQL.GET.MACHINES.MAINTENANCE.ALL_IDS: {
					const [allMaintenanceIds] = await mySqlCon.query(
						'SELECT maintenanceId FROM machine_maintenance_plan',
					);
					const result = [];
					for (const id of allMaintenanceIds) {
						result.push(id.maintenanceId);
					}
					return result;
				}
				case MYSQL.GET.MACHINES.MACHINES: {
					const [arrNr] = await mySqlCon.query(
						'SELECT machineName FROM machine_datapoints WHERE activ=1 AND category="' +
							parameters[MENU.MACHINES_CATEGORY._] +
							'" ORDER BY machineName',
					);
					const result = [];
					for (const count in arrNr) {
						result.push(String(arrNr[count].machineName));
					}
					return result;
				}
				case MYSQL.GET.MACHINES.MAINTENANCE.MAINTENANCE: {
					const machineId = await this.getList(user, MYSQL.GET.MACHINES.MACHINEID, parameters);
					const [maintenance] = await mySqlCon.query(
						'SELECT 	machineId,' +
							'maintenanceId, ' +
							'IFNULL(intervalHoursUse ' +
							'- (SELECT SUM(hoursUse) ' +
							'	FROM machine_use' +
							'	WHERE machineId="' +
							machineId +
							'"' +
							'	AND machine_use.dateUse > ( ' +
							'		SELECT max(machine_maintenance_done.maintenanceDate) ' +
							'		FROM machine_maintenance_done' +
							'		WHERE machine_maintenance_done.maintenanceId = machine_maintenance_plan.maintenanceId)), 0)' +
							'AS hoursLeft, ' +
							'IFNULL(TIMESTAMPDIFF(MONTH, CURDATE(), ADDDATE((' +
							'	SELECT max(maintenanceDate) ' +
							'		FROM machine_maintenance_done ' +
							'		WHERE machine_maintenance_plan.maintenanceId = machine_maintenance_done.maintenanceId), ' +
							'	INTERVAL machine_maintenance_plan.intervalMonth MONTH))' +
							', 0)AS monthsLeft,' +
							'title FROM machine_maintenance_plan WHERE machineId="' +
							machineId +
							'";',
					);

					const result = [];
					for (let i = 0; i < maintenance.length; i++) {
						result.push(
							'<' +
								maintenance[i].monthsLeft +
								'M ' +
								maintenance[i].hoursLeft +
								'h> ' +
								maintenance[i].title,
						);
					}
					return result;
				}
				case MYSQL.GET.MACHINES.MAINTENANCE.DESCRIPTION: {
					const [description] = await mySqlCon.query(
						'SELECT description FROM machine_maintenance_plan WHERE maintenanceId="' +
							parameters[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID._] +
							'";',
					);
					console.log(description);
					return description[0].description;
				}

				case MYSQL.GET.MACHINES.MAINTENANCE.TODO: {
					const [maintenance] = await mySqlCon.query(
						'SELECT 	machineId,' +
							'maintenanceId, ' +
							'IFNULL(intervalHoursUse ' +
							'- (SELECT SUM(hoursUse) ' +
							'	FROM machine_use' +
							'	WHERE machine_use.dateUse > ( ' +
							'		SELECT max(machine_maintenance_done.maintenanceDate) ' +
							'		FROM machine_maintenance_done' +
							'		WHERE machine_maintenance_done.maintenanceId = machine_maintenance_plan.maintenanceId)), 0)' +
							'AS hoursLeft, ' +
							'IFNULL(TIMESTAMPDIFF(MONTH, CURDATE(), ADDDATE((' +
							'	SELECT max(maintenanceDate) ' +
							'		FROM machine_maintenance_done ' +
							'		WHERE machine_maintenance_plan.maintenanceId = machine_maintenance_done.maintenanceId), ' +
							'	INTERVAL machine_maintenance_plan.intervalMonth MONTH))' +
							', 0)AS monthsLeft,' +
							'title FROM machine_maintenance_plan' +
							';',
					);

					const text = [];
					text.push('<b>Überfällige Wartungen:</b>    ' + createDateTime());
					text.push(' ');
					text.push('<code>');
					for (let i = 0; i < maintenance.length; i++) {
						if (maintenance[i].monthsLeft < 1 || maintenance[i].hoursLeft < 0) {
							text.push(maintenance[i].machineId + maintenance[i].maintenanceId);
							text.push(
								'' +
									maintenance[i].monthsLeft +
									'M ' +
									maintenance[i].hoursLeft +
									'h ' +
									maintenance[i].title,
							);
							text.push('');
						}
					}
					text.push('</code>');
					return text;
				}

				case MYSQL.GET.MACHINES.HOUR_METER_OFFSET: {
					const machineId = await this.getList(user, MYSQL.GET.MACHINES.MACHINEID, parameters);
					const [hourMeterOffset] = await mySqlCon.query(
						'SELECT hourMeterOffset FROM machine_datapoints WHERE machineId="' + machineId + '"',
					);
					return hourMeterOffset[0].hourMeterOffset;
				}

				//#endregion
				//#region MASTER_DATA
				/*
				case MYSQL.GET.MASTER_DATA.ACCOUNTS.DATASET_BY_ID: {
					const [arrDATASET] = await mySqlCon.query(
						'SELECT accountId, name, category, note, street, houseNumber, postalCode, city, state, countryCode, FROM accounts WHERE accountId = "' +
							parameters +
							'"',
					);
					const result = {};
					result[MENU.MASTER_DATA.ACCOUNT.EDIT.ID._] = arrDATASET[0].accountId;
					result[MENU.MASTER_DATA.ACCOUNT.EDIT.NAME._] = arrDATASET[0].name;
					result[MENU.MASTER_DATA.ACCOUNT.EDIT.CATEGORY._] = arrDATASET[0].category;
					result[MENU.MASTER_DATA.ACCOUNT.EDIT.NOTE._] = arrDATASET[0].note;
					result[MENU.MASTER_DATA.ACCOUNT.EDIT.STREET._] = arrDATASET[0].street;
					result[MENU.MASTER_DATA.ACCOUNT.EDIT.HOUSENUMBER._] = arrDATASET[0].houseNumber;
					result[MENU.MASTER_DATA.ACCOUNT.EDIT.POSTALCODE._] = arrDATASET[0].postalCode;
					result[MENU.MASTER_DATA.ACCOUNT.EDIT.CITY._] = arrDATASET[0].city;
					result[MENU.MASTER_DATA.ACCOUNT.EDIT.STATE._] = arrDATASET[0].state;
					result[MENU.MASTER_DATA.ACCOUNT.EDIT.COUNTRYCODE._] = arrDATASET[0].countryCode;

					return result;
				}*/

				case MYSQL.GET.MASTER_DATA.ACCOUNTS.EXISTS: {
					const [arrDATASET] = await mySqlCon.query(
						'SELECT IFNULL(MIN(accountId), 0) AS accountId FROM accounts WHERE name="' +
							parameters[MENU.MASTER_DATA.ACCOUNT.EDIT.NAME._] +
							'" AND street="' +
							parameters[MENU.MASTER_DATA.ACCOUNT.EDIT.STREET._] +
							'" AND houseNumber="' +
							parameters[MENU.MASTER_DATA.ACCOUNT.EDIT.HOUSENUMBER._] +
							'" AND postalCode="' +
							parameters[MENU.MASTER_DATA.ACCOUNT.EDIT.POSTALCODE._] +
							'" AND city="' +
							parameters[MENU.MASTER_DATA.ACCOUNT.EDIT.CITY._] +
							'"',
					);
					return arrDATASET[0].accountId;
				}

				//#endregion
				default: {
					const WARNING =
						'getMySql: sqlFunction: "' +
						sqlFunction +
						'" could not be found; User: "' +
						user +
						'", parameters: "' +
						parameters +
						'"';
					await this.sendTextToUser(user, WARNING);
					break;
				}
			}
		} catch (err) {
			await this.sendTextToUser(user, 'getMySql: "' + sqlFunction + '" - ' + err);
			await this.sendTextToUser(user, 'Parameters' + JSON.stringify(parameters));
		}
		return ['noResults'];
	}
	async getEnumValidTexts(user, enumType) {
		const param = [];
		param[MYSQL.ENUM.VALID_TEXTS.P_TYPE] = enumType;
		const texts = await this.getList(user, MYSQL.ENUM.VALID_TEXTS._, param);
		return texts;
	}

	async getEnumId(user, enumType, enumText) {
		const param = [];
		param[MYSQL.ENUM.ID.P_TYPE] = enumType;
		param[MYSQL.ENUM.ID.P_TEXT] = enumText;
		const id = await this.getList(user, MYSQL.ENUM.ID._, param);
		return id;
	}
	async mySqlEnsureConnection(user) {
		try {
			mySqlCon.query('SELECT 1');
		} catch (error) {
			try {
				mySqlCon = await mysql.createConnection({
					host: this.config.database.server,
					user: this.config.database.user,
					password: this.config.database.password,
					database: this.config.database.database,
					port: this.config.database.port,
				});
			} catch (err) {
				await this.adapter.log.error(err);
				if (user) {
					await this.sendTextToUser(
						user,
						'mySQLCreateConnection: Verbindung zur Datenbank nicht möglich: "' + err + '"',
					);
				}
			}
		}
	}
	async sendTextToUser(user, text) {
		let displayText = '';
		if (!user) {
			await this.adapter.log.warn('sendTextToUser: No user defined; text: "' + text + '"');
		}

		if (Array.isArray(text)) {
			for (let i = 0; i < text.length; i++) {
				displayText += text[i] + '\n';
			}
		} else {
			displayText = text;
		}
		await this.adapter.sendTo(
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
function generateSqlValues(arrValues) {
	if (!arrValues || (Array.isArray(arrValues) && arrValues.length === 0)) {
		return '';
	}

	const formatValue = (val) => {
		if (val === null || val === undefined) return 'NULL';

		// 1. Echte JS-Zahlen (Integer & Float, z. B. 31 oder 12.5)
		if (typeof val === 'number') {
			return Number.isFinite(val) ? String(val) : 'NULL';
		}

		const trimmed = String(val).trim();
		if (trimmed === '' || trimmed.toLowerCase() === 'null' || trimmed.toLowerCase() === 'undefined') {
			return 'NULL';
		}

		// 2. Numerische Strings erkennen (auch mit deutschem Komma wie "12,5" -> 12.5)
		// Führende Nullen wie "01234" bleiben Strings!
		const normalizedNumber = trimmed.replace(',', '.');
		if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(normalizedNumber)) {
			return normalizedNumber;
		}

		// 3. MySQL-sicheres Escaping für Backslashes und einfache Anführungszeichen
		return `'${trimmed.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
	};

	const formatRow = (row) => {
		const values = Object.values(row || {}).map(formatValue);
		return `(${values.join(', ')})`;
	};

	const isMultipleRows =
		Array.isArray(arrValues) && arrValues.length > 0 && typeof arrValues[0] === 'object' && arrValues[0] !== null;

	if (isMultipleRows) {
		const rows = arrValues.map(formatRow);
		return `VALUES ${rows.join(', ')}`;
	}

	return `VALUES ${formatRow(arrValues)}`;
}
function generateSqlValuesAlt(arrValues) {
	let result = ' VALUES';
	if (arrValues[0].constructor === Array) {
		//Multiple sets of values
		for (const row in arrValues) {
			result = result + '(';
			for (const column in arrValues[row]) {
				const rawValue = String(arrValues[row][column]).replace(/'/g, '`');
				result =
					result + "'" + rawValue != null && String(rawValue).trim() !== ''
						? String(rawValue).trim()
						: null + "', ";
			}
			result = result?.substring(0, result.length - 2) + '),';
		}
		result = result?.substring(0, result.length - 1);
	} else {
		result = result + '(';
		for (const column in arrValues) {
			const rawValue = String(arrValues[column]).replace(/'/g, '`');
			result =
				result +
				"'" +
				(rawValue != null && String(rawValue).trim() !== '' ? String(rawValue).trim() : null) +
				"', ";
		}
		result = result?.substring(0, result.length - 2) + ')';
	}
	return result;
}

function mySqlColumnToArray(arrResult) {
	let strTypes = '';
	let result = [];
	strTypes = String(arrResult[0].Type);
	strTypes = strTypes.replaceAll('enum(', '');
	strTypes = strTypes.replaceAll("'", '');
	strTypes = strTypes.replaceAll(')', '');
	result = strTypes.split(',');
	return result;
}
/*
function generateSqlValues(arrValues) {
	let result = ' VALUES(';
	for (const count in arrValues) {
		result = result + "'" + arrValues[count] + "', ";
	}
	result = result?.substring(0, result.length - 2) + ')';
	return result;
}
*/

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
module.exports = mySql;
