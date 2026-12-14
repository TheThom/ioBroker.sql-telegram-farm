'use strict';

//Wenn man aus einem Dialog zurück kommt, werden die Befehle (setCache usw. nicht abgearbeitet.)
//Gespeichertes Target im dialog Cache vermerken
//Bei der Rückkehr in das menü, das den Dialog aufgerufen hat: Das menü nochmal bearbeiten, aber ohne der Dialog Funktion

/*
 * Created with @iobroker/create-adapter v2.6.5
 */

// The adapter-core module gives you access to the core ioBroker functions
// you need to create an adapter
const utils = require('@iobroker/adapter-core');
const DEBUG = false;

//const menu = require('./lib/menu.json');

//var xml = new XML(menu);

// Load your modules here, e.g.:
// const fs = require("fs");
let intervalEnsureConnection;
////let intervalMaintenanceReport;

const TELEGRAM_NODE = 'telegram.';
let telegramInstanceNode = 'telegram.0.';

//let tgInstancePath = 'telegram.0.'; //tg = Telegram
//let nodeTgConnection = 'telegram.0.info.connection';

//const func = require('./lib/functions');
const fs = require('fs');
////const schedule = require('node-schedule');
const mySql = require('./lib/mySql');
const docRec = require('./lib/documentRecognition');
const backup = require('./lib/backup');
//const web = require('./lib/web');
const MENU = require('./lib/menu.json');
const MENU_DYNAMIC_DEFAULT = { '/': { title: 'Ungültige JSON', buttons: [{ text: 'Keine Optionen', target: '/' }] } };
let MENU_DYNAMIC = MENU_DYNAMIC_DEFAULT;
const SETTINGS = require('./lib/settings.json');
const MYSQL = require('./lib/mySql.json');
const FOLDER = require('./lib/folder.json');

const Ajv = require('ajv/dist/2020');
const schema = require('./lib/menuVerification.json');

console.log('Pfad:', require.resolve('./lib/menuVerification.json'));
console.log('Keys:', Object.keys(schema));
const ajv = new Ajv({ allErrors: true });
const validate = ajv.compile(schema);

class SqlTelegramFarm extends utils.Adapter {
	/**
	 * @param {Partial<utils.AdapterOptions>} [options={}]
	 */
	constructor(options) {
		super({
			...options,
			name: 'sql-telegram-farm',
		});
		this.on('ready', this.onReady.bind(this));
		this.on('stateChange', this.onStateChange.bind(this));
		// this.on('objectChange', this.onObjectChange.bind(this));
		this.on('message', this.onMessage.bind(this));
		this.on('unload', this.onUnload.bind(this));
		this.sql = null;
		this.docRec = null;
		this.backup = null;
		//	this.web = null;
	}

	/**
	 * Is called when databases are connected and adapter received configuration.
	 *
	 */
	async onReady() {
		// Initialize your adapter here
		this.sql = new mySql({ adapter: this });
		intervalEnsureConnection = setInterval(
			this.sql.mySqlEnsureConnection,
			this.config.database.intervalEnsureConnection * 60000,
		); //user input [min] interval [ms]

		this.docRec = new docRec({ adapter: this });
		this.backup = new backup({ adapter: this });

		/////////intervalMaintenanceReport = setInterval()
		// Reset the connection indicator during startup
		this.setState('info.connection', false, true);

		// The adapters config (in the instance object everything under the attribute "native") is accessible via
		// this.config:
		//------------------------------------------------------
		if (this.config.telegram.users.length == 0) {
			this.log.error('There are no registered users in this instance');
			return;
		}
		for (const user of this.config.telegram.users) {
			await this.setObjectNotExistsAsync('users.' + user['name'] + '.menu', {
				type: 'state',
				common: {
					name: 'menu',
					type: 'string',
					role: 'text',
					read: true,
					write: true,
				},
				native: {},
			});
			await this.setObjectNotExistsAsync('users.' + user['name'] + '.cache', {
				type: 'state',
				common: {
					name: 'cache',
					type: 'string',
					role: 'json',
					read: true,
					write: true,
				},
				native: {},
			});
		}

		await this.setObjectNotExistsAsync('nextMaintenanceReminder', {
			type: 'state',
			common: {
				name: 'nextMaintenanceReminder',
				type: 'number',
				role: 'value.time',
				read: true,
				write: false,
			},
			native: {},
		});
		const NextMaintenanceReminderTemp = await this.getStateAsync('nextMaintenanceReminder');
		const nextMaintenanceReminder = NextMaintenanceReminderTemp ? Number(NextMaintenanceReminderTemp.val) : 0;
		console.log(nextMaintenanceReminder);
		console.log(Date.now());
		if (this.config.machines.maintenanceReminderInterval != 0) {
			const configReminder = new Date(Date.now());
			configReminder.setDate(configReminder.getDate() + this.config.machines.maintenanceReminderInterval);
			configReminder.setUTCHours(Number(this.config.machines.maintenanceReminderHour));

			if (nextMaintenanceReminder < Date.now() || nextMaintenanceReminder > configReminder.valueOf()) {
				this.setState('nextMaintenanceReminder', configReminder.valueOf());
			}

			////			const jobMaintenanceReminder = schedule.scheduleJob(configReminder, function () {
			////				console.error('jobMaintenanceReminder executed');
			////			});
		}

		// In order to get state updates, you need to subscribe to them. The following line adds a subscription for our variable we have created above.
		//		this.subscribeStates('testVariable');

		telegramInstanceNode = TELEGRAM_NODE + this.config.telegram.instance + '.';
		this.getForeignState(telegramInstanceNode + 'info.connection', (err, state) => {
			if (err) {
				this.log.error('getForeignState - info.connection' + err);
				return;
			} else {
				if (!state) {
					this.log.error('Telegram instance: ' + this.config.telegram.instance + ' is not existing');
					return;
				} else {
					this.log.info('telegramState: ' + state.val);
				}
			}
		});
		await this.subscribeForeignStatesAsync(telegramInstanceNode + 'info.connection');
		await this.subscribeForeignStatesAsync(telegramInstanceNode + 'communicate.request');
		await this.subscribeForeignStatesAsync(telegramInstanceNode + 'communicate.pathFile');

		/*this.mySqlCon.config.host = this.config.database.server;
		this.mySqlCon.config.user = this.config.database.user;
		this.mySqlCon.config.password = this.config.database.password;
		this.mySqlCon.config.database = this.config.database.database;
*/

		await this.sql.mySqlEnsureConnection();

		// You can also add a subscription for multiple states. The following line watches all states starting with "lights."
		// this.subscribeStates('lights.*');
		// Or, if you really must, you can also watch all states. Don't do this if you don't need to. Otherwise this will cause a lot of unnecessary load on the system:
		// this.subscribeStates('*');

		// examples for the checkPassword/checkGroup functions
		//	let result = await this.checkPasswordAsync('admin', 'iobroker');
		//	this.log.info('check user admin pw iobroker: ' + result);

		//	result = await this.checkGroupAsync('admin', 'admin');
		//	this.log.info('check group user admin group admin: ' + result);

		////		if (!fs.existsSync(this.config.database.filepath + FOLDER.MACHINES.MAINTENANCE)) {
		////			fs.mkdirSync(this.config.database.filepath + FOLDER.MACHINES.MAINTENANCE);
		////		}

		await this.updateFileSystem('noUser');

		let reloadTimeout = null;
		this.watcher = fs.watch('./lib/menuDynamic.json', (eventType) => {
			if (eventType === 'change') {
				clearTimeout(reloadTimeout);
				reloadTimeout = setTimeout(async () => {
					console.warn('menuDynamic.json has changed, reloading...');

					MENU_DYNAMIC = await this.loadDynamicMenu();
				}, 1000);
			}
		});

		MENU_DYNAMIC = await this.loadDynamicMenu();
		this.setState('info.connection', true, true);
	}

	/**
	 * Is called when adapter shuts down - callback has to be called under any circumstances!
	 * @param {() => void} callback
	 */
	onUnload(callback) {
		try {
			// Here you must clear all timeouts or intervals that may still be active
			// clearTimeout(timeout1);
			// clearTimeout(timeout2);
			// ...
			// clearInterval(interval1);
			clearInterval(intervalEnsureConnection);
			callback();
		} catch (e) {
			callback();
		}
	}

	// If you need to react to object changes, uncomment the following block and the corresponding line in the constructor.
	// You also need to subscribe to the objects with `this.subscribeObjects`, similar to `this.subscribeStates`.
	// /**
	//  * Is called if a subscribed object changes
	//  * @param {string} id
	//  * @param {ioBroker.Object | null | undefined} obj
	//  */
	// onObjectChange(id, obj) {
	// 	if (obj) {
	// 		// The object was changed
	// 		this.log.info(`object ${id} changed: ${JSON.stringify(obj)}`);
	// 	} else {
	// 		// The object was deleted
	// 		this.log.info(`object ${id} deleted`);
	// 	}
	// }

	/**
	 * Is called if a subscribed state changes
	 * @param {string} id
	 * @param {ioBroker.State | null | undefined} state
	 */
	onStateChange(id, state) {
		if (state) {
			// The state was changed
			this.log.info(`state ${id} changed: ${state.val} (ack = ${state.ack})`);
		}
		if (id == telegramInstanceNode + 'communicate.request') {
			if (state?.val) {
				const STATEVAL = String(state.val);
				const user = STATEVAL.substring(1, STATEVAL.indexOf(']')); // Extract user from the message
				const command = STATEVAL.substring(STATEVAL.indexOf(']') + 1, STATEVAL.length); //Extract command/text form the message
				this.prepareRequest(user, command);
				//this.getForeignStateAsync(telegramInstanceNode + 'users' + user + 'menu');
			}
		} else if (id == telegramInstanceNode + 'communicate.pathFile') {
			if (state?.val) {
				const path = state.val;
				this.getForeignState(telegramInstanceNode + 'communicate.requestRaw', (err, requestRaw) => {
					if (err) {
						this.log.error('getForeignState - communicate.requestRaw' + err);
						return;
					} else {
						if (!state) {
							this.log.error('Telegram instance: ' + this.config.telegram.instance + ' is not existing');
							return;
						} else {
							const emtyRequestRaw = JSON.parse('{"from": {"first_name":"noUser"}}');
							const requestRawJSON = requestRaw ? JSON.parse(String(requestRaw.val)) : emtyRequestRaw;
							let user = 'noUser';
							try {
								user = requestRawJSON['from']['first_name'];
							} catch (err) {
								this.log.error('prepareRequest: UserCache could not read user Cache ' + err);
							}
							this.prepareRequest(user, path);
						}
					}
				});
			}
		} else if (id == telegramInstanceNode + 'info.connection') {
			if (state) {
				if (state.val) {
					this.log.info('Telegram is connected');
				} else {
					this.log.info('Telegram is not connected');
				}
			}
		}
	}

	async prepareRequest(user, command) {
		//let commandText = command.replace(/[^\x00-\xFF]/g,'').trim();                   //remove the emojis from the command (used to switch the command)
		//const commandText = command;
		command = String(command).replace(/\s+/g, ' ').trim();

		if (!this.sql) {
			this.sendTextToUser(user, 'prepareRequest: this.sql is not available');
			return;
		}
		if (!this.docRec) {
			this.sendTextToUser(user, 'prepareRequest: this.docRec is not available');
			return;
		}
		if (!this.backup) {
			this.sendTextToUser(user, 'prepareRequest: this.backup is not available');
			return;
		}

		console.log(this.config.telegram.users);
		let userExists = false;
		let userAdmin = false;
		for (const userTemp of this.config.telegram.users) {
			if (userTemp['name'] == user) {
				userAdmin = userTemp['admin'];
				userExists = true;
				break;
			}
		}
		if (!userExists) {
			this.sendTextToUser(user, 'Hello World');
			this.log.error('Invalid user "' + user + '" tried to send a message!');
			return;
		}

		const userMenuState = await this.getStateAsync('users.' + user + '.menu');
		let userMenuKey = userMenuState ? String(userMenuState.val) : MENU._;
		let newUserMenu = [];
		let newUserMenuKey = '';
		const emtyUserCache = JSON.parse('{"cache": {}, "dialogs": []}');
		const userCacheState = await this.getStateAsync('users.' + user + '.cache');
		let userCacheComplete = emtyUserCache;
		let userCacheActual = {};
		let userDialogPropsActual = { "namespace:'', target": '' };
		try {
			userCacheComplete = userCacheState ? JSON.parse(String(userCacheState.val)) : emtyUserCache;
			userCacheComplete[MENU.ADMIN._] = userAdmin;
			userCacheActual = userCacheComplete?.dialogs?.[0]?.cache ?? userCacheComplete?.cache ?? {};
			userDialogPropsActual = userCacheComplete?.dialogs?.[0] ?? { "namespace:'', target": '' };
		} catch (err) {
			this.log.error('prepareRequest: UserCache could not read user Cache ' + err);
		}

		//		console.debug('userMenu: "' + userMenuKey + '" - userCacheActual:');
		//		console.debug(userCacheActual);
		/*
		const validateInput = await this.validateUserInput(user, userMenuKey, command, userCache); //true, if the input e.g. number is in the correct format. MENU.SPECIAL is handled below.
		let validInput = false;
		if (validateInput.substring(0, 1) != '!') {
			validInput = true;
			command = validateInput;
		}
*/
		if (command == MENU._text || command == MENU._escape) {
			//If Main Menu is called: Always go to main menu; It doesn't matter in which menu you are at the moment
			userMenuKey = MENU._;
			userCacheActual = {};
			userCacheComplete = emtyUserCache;
		}
		let userMenu = await this.getMenu(user, userMenuKey);
		let keyboard = [];
		const text = [];
		let validInputs = [];

		//	this.log.warn('userMenu: ' + JSON.stringify(userMenu));

		//-----------------------
		// get the clicked button, validate the input and save it in the cache
		//-----------------------
		let verifiedUserInput = null;

		for (const button of userMenu?.buttons?.flat() ?? []) {
			if (!button || typeof button !== 'object') continue;

			//		console.log(newUserMenuKey + '==' + MENU._ + '&&' + '_escape' + 'in' + JSON.stringify(button));
			if (newUserMenuKey == MENU._) {
				newUserMenu = await this.getMenu(user, MENU._);
				break;
			}
			if ('validate' in button) {
				const parser = typeParsers[button.validate];
				if (!parser) {
					await this.sendTextToUser('Parse user Input "${button.validate}" ist nicht definiert.');
					return false;
				}
				if (parser(command) !== null) {
					newUserMenu = button;
					verifiedUserInput = parser(command);
					break;
				} else {
					validInputs.push('Ein Wert vom Typ: "' + button.validate + '"');
				}
			} else if ('text' in button) {
				const buttonText = await this.dynamicTextToString(user, button.text, userCacheActual);
				if (buttonText == command) {
					newUserMenu = button;
					break;
				} else {
					validInputs.push('"' + buttonText + '"');
				}
			} else if ('generate' in button) {
				const buttonGenerate = await this.generateNumbers(user, button, userCacheActual);
				if (buttonGenerate.includes(command)) {
					newUserMenu = button;
					verifiedUserInput = command;
					break;
				} else {
					validInputs.push('eine Zahl aus dieser Auswahl: ');
					for (const btn in buttonGenerate) {
						validInputs.push('"' + buttonGenerate[btn] + '", ');
					}
					validInputs.push(' ');
				}
			} else if ('getList' in button) {
				const arrValues = await this.functions(user, 'getList', button.getList, userCacheActual);
				if (!arrValues) {
					await this.sendTextToUser(
						user,
						'Fehler beim Abrufen der Liste für Button: "' + JSON.stringify(button) + '"',
					);
					continue;
				} else if (arrValues.includes(command)) {
					newUserMenu = button;
					verifiedUserInput = command;
					break;
				} else {
					validInputs.push('Ein Element aus dieser Auswahl: ');
					for (const val in arrValues) {
						validInputs.push('"' + arrValues[val] + '", ');
					}
					validInputs.push(' ');
				}
			} else {
				await this.sendTextToUser(
					user,
					'Fehler im Menü: "' +
						userMenuKey +
						'" Kein "validate", "text", "generate" oder "getList" in button',
				);
			}
		}
		if (Array.isArray(newUserMenu) && newUserMenu.length === 0) {
			await this.sendTextToUser(user, 'Ungültige Eingabe: "' + command + '" Akzeptierte Eingaben:');
			await this.sendTextToUser(user, validInputs);
			newUserMenuKey = userMenuKey;
		} else {
			//Handle the instructions inside the clicked button (or a nested dialog (DoWhile))

			let attempts = 0;
			const maxAttempts = 50; // Sicherheitslimit gegen Endlosschleifen
			do {
				console.debug('Durchlauf "' + String(attempts) + '" - newUserMenu:');
				console.debug(JSON.stringify(newUserMenu));
				if ('clearCache' in newUserMenu) {
					if (newUserMenu.clearCache == 'all') {
						userCacheComplete = emtyUserCache;
						userCacheActual = {};
					} else if (newUserMenu.clearCache == 'namespace') {
						await this.sendTextToUser(user, 'ClearCache: Namespace is not programmed yet');
					} else {
						await this.sendTextToUser(
							user,
							'ClearCache: Option:"' + newUserCache + '" ist nicht definiert',
						);
					}
				}
				if ('setCache' in newUserMenu) {
					const entries = Array.isArray(newUserMenu.setCache) ? newUserMenu.setCache : [newUserMenu.setCache];
					for (const entry of entries) {
						if (!entry) continue;
						//		console.error('setCache - userCacheActual');
						//		console.error(userCacheActual);
						console.error('setCahce - entry');
						console.error(entry);
						if (typeof entry === 'string') {
							userCacheActual[entry] = verifiedUserInput;
							verifiedUserInput = null;
							continue;
						}
						if (typeof entry !== 'object') {
							continue;
						}
						const hasKey = typeof entry.key === 'string' && entry.key.startsWith('/');
						const hasValue = 'value' in entry;
						const slashKey = Object.keys(entry).find((k) => k.startsWith('/'));

						if (hasKey && hasValue) {
							userCacheActual[entry.key] = await this.dynamicTextToString(
								user,
								entry.value,
								userCacheActual,
							);
						} else if (hasKey && verifiedUserInput !== null) {
							userCacheActual[entry.key] = verifiedUserInput;
							verifiedUserInput = null;
						} else if (hasValue) {
							userCacheActual[userMenuKey] = await this.dynamicTextToString(
								user,
								entry.value,
								userCacheActual,
							);
						} else if (slashKey) {
							userCacheActual[slashKey] = await this.dynamicTextToString(
								user,
								entry[slashKey],
								userCacheActual,
							);
						} else if (entry?.getDataset !== undefined) {
							const dictResult = await this.functions(
								user,
								'getDataset',
								entry.getDataset,
								userCacheActual,
							);
							//	console.log(
							//		'setCache: dictResult: "' + JSON.stringify(dictResult) + '"; - UserCacheActual:',
							//	);
							//	console.log(userCacheActual);
							if (!dictResult) {
								await this.sendTextToUser(
									user,
									'SetCache: Fehler beim Abrufen von getDataset: "' + JSON.stringify(entry) + '"',
								);
								continue;
							}
							const namespace = 'namespace' in entry.getDataset ? entry.getDataset.namespace : '';
							for (const entry in dictResult) {
								userCacheActual[namespace + entry] = dictResult[entry];
							}
							//		console.log(
							//			'setCache: dictResult after Namespace: "' +
							//				JSON.stringify(dictResult) +
							//				'"; - UserCacheActual:',
							//		);
							//		console.log(userCacheActual);
						} else {
							await this.sendTextToUser(
								user,
								'setCache: Kein "key", "value", "getDataset" oder "/.." gefunden: "' +
									JSON.stringify(entry) +
									'"',
							);
						}
					}
				}
				if (verifiedUserInput !== null) {
					//If setCache is not present in the button, but there is a input to cache
					userCacheActual[userMenuKey] = verifiedUserInput;
				}

				if ('deleteCache' in newUserMenu) {
					const deleteCaches = Array.isArray(newUserMenu.deleteCache)
						? newUserMenu.deleteCache
						: [newUserMenu.deleteCache];
					for (const cache of deleteCaches) {
						if (cache in userCacheActual) {
							console.log('deleteCache: ' + JSON.stringify(cache));
							if (DEBUG) {
								await this.sendTextToUser(
									user,
									'deleteCache: "' + cache + '": "' + userCacheActual[cache] + '"',
								);
							}
							delete userCacheActual[cache];
						} else {
							await this.sendTextToUser(
								user,
								'deleteCache: Cache Eintrag "' + cache + '" existiert nicht im userCache',
							);
						}
					}
				}

				if ('execute' in newUserMenu) {
					const resExecute = await this.functions(user, 'execute', newUserMenu.execute, userCacheActual);
					if (resExecute === null) {
						return;
					}
				}
				if ('dialog' in newUserMenu) {
					const dialog = newUserMenu.dialog;
					if (!(dialog && typeof dialog === 'object' && 'target' in dialog)) {
						await this.sendTextToUser(
							user,
							'Kein "target" im dialog. Button des Aufrufes: "' + JSON.stringify(newUserMenu) + '"',
						);
						return;
					}

					newUserMenuKey = dialog.target;
					const cleanDialog = {};
					const dialogCache = dialog?.parameters ? dialog.parameters : {};
					for (const paramKey in dialogCache) {
						dialogCache[paramKey] = await this.dynamicTextToString(
							user,
							dialogCache[paramKey],
							userCacheActual,
						);
					}
					cleanDialog.cache = dialogCache;
					cleanDialog.target = newUserMenu.target;
					//////////////					cleanDialog.target =
					cleanDialog.namespace = dialog?.namespace ?? '';
					userCacheComplete.dialogs.unshift(cleanDialog); //Insert the cleanDialog at the beginning of the dialogsArray
					userCacheActual = dialogCache;
				} else if ('target' in newUserMenu) {
					newUserMenuKey = newUserMenu.target;
				} else if (Array.isArray(userCacheComplete?.dialogs) && userCacheComplete.dialogs.length > 0) {
					const dialog = userCacheComplete.dialogs.shift(); //get the first item of the dialogs Array
					newUserMenuKey = dialog.target;

					const newUserCacheActual = userCacheComplete.dialogs[0]
						? userCacheComplete.dialogs[0]?.cache
						: userCacheComplete.cache;
					//		await this.sendTextToUser(user, 'userCacheActual: "' + JSON.stringify(userCacheActual) + '"');
					for (const [key, value] of Object.entries(userCacheActual)) {
						newUserCacheActual[(dialog?.namespace ?? '') + key] = value;
					}
					//		await this.sendTextToUser(user, 'newUserCacheActual: "' + JSON.stringify(newUserCacheActual) + '"');

					userCacheActual = newUserCacheActual;

					//			await this.sendTextToUser(user, 'userCacheActual: "' + JSON.stringify(userCacheActual));
				} else {
					await this.sendTextToUser(
						user,
						'Fehlender Key in Button:' +
							JSON.stringify(newUserMenu) +
							'" - Gültige Werte: "dialog", "target" oder Wert aus dem user Cache "dialogs"',
					);
				}

				//		this.log.warn('newUserMenu: ' + newUserMenuKey + ':' + JSON.stringify(newUserMenu));
				newUserMenu = await this.getMenu(user, newUserMenuKey);

				attempts++;
				if (attempts > maxAttempts) {
					await this.sendTextToUser(user, 'dialog: Maximales Schleifenlimit erreicht.');
					break;
				}
			} while (newUserMenu && typeof newUserMenu === 'object' && 'dialog' in newUserMenu);
		}
		//Find the new Menu

		/*
			if ('target' in newUserMenu) {
				userCacheComplete.dialogs.push(newUserMenu.target);
				await this.sendTextToUser(user, 'WAS IST DA LOS? : "' + JSON.stringify(userCache) + '"');
			} else {
				await this.sendTextToUser(user, 'Dialog: "' + newUserMenuKey + '" - kein "target" definiert');
				newUserMenuKey = MENU._;
			}
			if ('title' in newUserMenu) {
				text.push(await this.dynamicTextToString(user, newUserMenu.title, userCacheActual));
			}
			*/

		if (!newUserMenu || (Array.isArray(newUserMenu) && newUserMenu.length === 0)) {
			await this.sendTextToUser(user, '"newUserMenu" konnte nicht gefunden werden');
			newUserMenuKey = MENU._;
			newUserMenu = await this.getMenu(user, newUserMenuKey);
		}

		if (!Array.isArray(text) || text.length === 0) {
			if ('title' in newUserMenu) {
				text.push(await this.dynamicTextToString(user, newUserMenu.title, userCacheActual));
			} else {
				text.push('Kein "title" definiert. Der "title" kann auch in einem vorgelagerten Dialog gesetzt werden');
			}
		}
		//Handle the new user Menu
		console.debug('Handle new user menu:');
		console.debug(newUserMenu);
		console.debug('userCacheActual:');
		console.debug(userCacheActual);

		//		if ('clear-cache' in newUserMenu) {
		//			userCacheActual = {};
		//		}

		//show the new user Menu
		if ('buttons' in newUserMenu) {
			for (const buttonRow of newUserMenu.buttons) {
				const keyboardRow = [];
				const buttons = Array.isArray(buttonRow) ? buttonRow : buttonRow ? [buttonRow] : [];
				for (const button of buttons) {
					if ('text' in button) {
						keyboardRow.push(await this.dynamicTextToString(user, button.text, userCacheActual));
					} else if ('getList' in button) {
						const newList = await this.functions(user, 'getList', button.getList, userCacheActual);
						if (!newList) {
							await this.sendTextToUser(
								user,
								'Fehler beim Abrufen der Liste für Button: "' + JSON.stringify(button) + '"',
							);
							continue;
						}
						keyboard = updateKeyboard(keyboard, newList, button?.columns);
					} else if ('generate' in button) {
						keyboard = updateKeyboard(
							keyboard,
							await this.generateNumbers(user, button.generate, userCacheActual),
							button.columns ? button.columns : 1,
						);
						continue;
					} else {
						await this.sendTextToUser(
							user,
							'Fehler im Menü: "' +
								newUserMenuKey +
								'" Kein "text", "getList" oder "generate" im button: "' +
								JSON.stringify(button) +
								'"',
						);
					}
				}
				keyboard.push(keyboardRow);
			}
		}

		await this.sendKeyboardToUser(user, text, keyboard);

		await this.setState('users.' + user + '.menu', { val: newUserMenuKey, ack: true });
		//console.warn(userCache);
		//console.warn(JSON.stringify(userCache));
		console.log('Cache rückspeichern: userCacheActual:');
		console.log(userCacheActual);
		console.log('Cache rückspeichern userCacheComplete:');
		console.log(userCacheComplete);
		if (Array.isArray(userCacheComplete?.dialogs) && userCacheComplete?.dialogs.length > 0) {
			userCacheComplete.dialogs[0].cache = structuredClone(userCacheActual);
		} else {
			for (const [key, value] of Object.entries(userCacheActual)) {
				userCacheComplete.cache[/*(userDialogPropsActual?.namespace ?? '') + */ key] = value;
			}
		}
		await this.setState('users.' + user + '.cache', { val: JSON.stringify(userCacheComplete), ack: true });

		//#region notused
	}

	async loadDynamicMenu(fallbackMenu = MENU_DYNAMIC_DEFAULT) {
		try {
			const rawData = await fs.promises.readFile('./lib/menuDynamic.json', 'utf-8');
			const parsedData = JSON.parse(rawData);

			if (validate(parsedData)) {
				this.log.info('Menü-Struktur ist gültig und wurde übernommen!');
				return parsedData;
			} else {
				this.log.error(`Validierungsfehler (bisheriges Menü bleibt aktiv): ${JSON.stringify(validate.errors)}`);
			}
		} catch (err) {
			this.log.error(
				`Fehler beim Laden/Parsen von menuDynamic.json (bisheriges Menü bleibt aktiv): ${err.message}`,
			);
		}
		return fallbackMenu;
	}
	async onMessage(obj) {
		// Prüfen, ob ein gültiges Nachrichten-Objekt mit Befehl vorliegt
		if (typeof obj === 'object' && obj.message) {
			if (obj.command === 'berechne') {
				try {
					const wert = obj.message.wert;

					// Eigentliche Logik ausführen
					const ergebnis = await this.verarbeiteWebKlick(wert);

					// Ergebnis an web.js zurücksenden
					if (obj.callback) {
						this.sendTo(obj.from, obj.command, ergebnis, obj.callback);
					}
				} catch (err) {
					this.log.error(`Fehler bei Befehl 'berechne': ${err.message}`);

					// Fehler sauber an web.js zurückgeben (triggert dort HTTP 500)
					if (obj.callback) {
						this.sendTo(obj.from, obj.command, { error: err.message }, obj.callback);
					}
				}
			}
		}
	}
	/**
	 * DIESE FUNKTION WIRD DIREKT VON DER LIB/WEB.JS AUFGERUFEN
	 *
	 */
	async verarbeiteWebKlick(wert) {
		this.log.info(`Webseite hat die API getriggert. Übergebener Wert: "${wert}"`);

		try {
			// 1. Deine eigentliche Logik im Backend
			const zeitstempel = new Date().toLocaleTimeString('de-DE');
			const bereinigterWert = String(wert || '').trim();

			let verarbeiteterText = '';
			if (bereinigterWert === '') {
				verarbeiteterText = `[${zeitstempel}] Du hast ein leeres Feld abgeschickt!`;
			} else {
				verarbeiteterText = `[${zeitstempel}] Backend-Erfolg! Du hast gesendet: "${bereinigterWert.toUpperCase()}"`;
			}

			// 3. Ergebnis direkt per return an onMessage -> web.js -> Browser zurückgeben
			return verarbeiteterText;
		} catch (error) {
			this.log.error(`Fehler bei verarbeiteWebKlick: ${error.message}`);
			return 'Fehler bei der internen Verarbeitung im Adapter-Backend.';
		}
	}

	// If you need to accept messages in your adapter, uncomment the following block and the corresponding line in the constructor.
	// /**
	//  * Some message was sent to this instance over message box. Used by email, pushover, text2speech, ...
	//  * Using this method requires "common.messagebox" property to be set to true in io-package.json
	//  * @param {ioBroker.Message} obj
	//  */
	// onMessage(obj) {
	// 	if (typeof obj === 'object' && obj.message) {
	// 		if (obj.command === 'send') {
	// 			// e.g. send email or pushover or whatever
	// 			this.log.info('send command');v

	// 			// Send response in callback if required
	// 			if (obj.callback) this.sendTo(obj.from, obj.command, 'Message received', obj.callback);
	// 		}
	// 	}
	// }

	//#endregion
	async getMenu(user, target) {
		if (Object.hasOwn(MENU_DYNAMIC, target)) {
			return structuredClone(MENU_DYNAMIC[target]);
		} else {
			this.log.error('getMenu: target "' + JSON.stringify(target) + '" not found in MENU_DYNAMIC');
			console.trace('Aufruf von meineFunktion');
			await this.sendTextToUser(
				user,
				'getMenu: target "' + JSON.stringify(target) + '" not found in MENU_DYNAMIC',
			);
			return MENU_DYNAMIC_DEFAULT;
		}
	}

	async dynamicTextToString(user, text, cache) {
		text = Array.isArray(text) ? text : [text];
		let returnString = '';
		if (text.length === 1 && typeof text[0] === 'string') {
			returnString = text[0];
		} else if (!Array.isArray(text)) {
			this.sendMenuToUser(
				user,
				'dynamicTextToString: Der Text ist kein array [] : "' + JSON.stringify(text) + '"',
			);
			returnString = 'invalid array';
		} else {
			for (const item of text) {
				if ('string' in item) {
					returnString += item.string;
				} else if ('cache' in item) {
					if (item.cache in cache) {
						returnString += cache[item.cache];
					} else {
						this.log.error('dynamicTextToString: cache "' + item.cache + '" not found in cache');
						await this.sendTextToUser(
							user,
							'dynamicTextToString: cache "' + item.cache + '" not found in cache',
						);
					}
				} else if ('function' in item) {
					returnString += await this.getString(user, item.function, cache);
				} else {
					await this.sendTextToUser(
						user,
						'dynamicTextToString: kein gültiges Keywort gefunden in: "' + text + '"',
					);
					await this.sendTextToUser(user, 'Gültige Keywörter: "text, "cache", "function"');
				}
			}
		}
		return String(returnString).replace(/\s+/g, ' ').trim();
	}

	async functions(user, type, func, cache) {
		//	await this.sendTextToUser(user, 'functions - ' + type + ': "' + JSON.stringify(func) + '"');
		if (!func) {
			await this.sentTextToUser(user, 'functions - ' + type + ': Kein Wert angegeben. Es muss ein Objekt sein.');
			return null;
		} else if (typeof func === 'string') {
			await this.sendTextToUser(
				user,
				'functions - ' + type + ': ungültiger Wert vom Typ String. Es muss ein Objekt sein: "' + func + '"',
			);
			return null;
		} else if (Array.isArray(func)) {
			await this.sendTextToUser(
				user,
				'functions - ' + type + ': Mehrere Befehle nicht erlaubt (noch nicht programmiert)',
			);
			return null;
		} else if (typeof func === 'object') {
			const parameters = func?.parameters ? func.parameters : {};
			//		console.log('functions: parameters' + JSON.stringify(parameters));
			for (const paramKey in parameters) {
				func.parameters[paramKey] = await this.dynamicTextToString(user, parameters[paramKey], cache);
			}
			//		console.log('functions: func.parameters' + JSON.stringify(func.parameters));
			if (type === 'execute') {
				if ('sql' in func) {
					if (await this.sql.execute(user, func.sql, await this.getCacheSliceWithParams(user, cache, func))) {
						return true;
					}
				} else {
					await this.sendTextToUser(
						user,
						'execute: Kein erlaubter Funktionstyp angegeben: "' +
							JSON.stringify(func) +
							'" - erlaubt: "sql"',
					);
				}
			} else if (type === 'getList') {
				if ('sql' in func) {
					const resultList = await this.sql.getList(user, func.sql, func.parameters);
					if (resultList) {
						return resultList;
					}
				} else {
					await this.sendTextToUser(
						user,
						'getList: Kein erlaubter Funktionstyp angegeben: "' +
							JSON.stringify(func) +
							'" - erlaubt: "sql"',
					);
				}
			} else if (type === 'getDataset') {
				if ('sql' in func) {
					const resultDictionary = await this.sql.getDataset(user, func.sql, func.parameters);
					if (resultDictionary) {
						return resultDictionary;
					}
				} else {
					await this.sendTextToUser(
						user,
						'getDataset: Kein erlaubter Funktionstyp angegeben: "' +
							JSON.stringify(func) +
							'" - erlaubt: "sql"',
					);
				}
			} else {
				await this.sendTextToUser(
					user,
					'functions - ' +
						type +
						': Kein erlaubter Typ angegeben: "' +
						JSON.stringify(exCommand) +
						'" erlaubt: "execute", "getList", "getDataset"',
				);
			}
		}
		return null;
	}
	async getString(user, func, cache) {
		const match = func.trim().match(/^([a-zA-Z_$][a-zA-Z0-9_$]*)\((.*)\)$/);

		const name = match ? match[1] : func;
		const argsString = match ? match[2].trim() : '';
		const params = argsString === '' ? [] : argsString.split(',').map((p) => p.trim());
		//		await this.sendTextToUser(user, 'getString - func: "' + JSON.stringify(func) + '"');
		//		await this.sendTextToUser(user, 'getString - params: "' + JSON.stringify(params) + '"');
		//		await this.sendTextToUser(user, 'getString - cache: "' + JSON.stringify(cache) + '"');

		let returnString = '';
		switch (name) {
			case 'createDateMod': {
				const date = new Date(Date.now());
				date.setDate(date.getDate() + Number(params[2]) || 0);
				date.setMonth(date.getMonth() + Number(params[1]) || 0);
				date.setFullYear(date.getFullYear() + Number(params[0]) || 0);

				returnString =
					date.getUTCFullYear() +
					'-' +
					(date.getUTCMonth() + 1) + // months from 1-12
					'-' +
					date.getUTCDate() +
					' ' +
					date.getUTCHours() +
					':' +
					date.getUTCMinutes() +
					':' +
					date.getUTCSeconds();
				break;
			}
			default:
				await this.sendTextToUser(user, 'getString - Name: "' + name + '" keine gültige Funktion');
				break;
		}
		return returnString;
	}

	async generateNumbers(user, obj, cache) {
		const start = typeof obj?.start === 'number' && !Number.isNaN(obj.start) ? obj.start : 0;
		const end = typeof obj?.end === 'number' && !Number.isNaN(obj.end) ? obj.end : 0;
		const step = typeof obj?.step === 'number' && !Number.isNaN(obj.step) ? obj.step : 1;
		const pre = await this.dynamicTextToString(user, obj.pre ? obj.pre : '', cache);
		const post = await this.dynamicTextToString(user, obj.post ? obj.post : '', cache);

		const arrValues = [];
		for (let i = start; i <= end; i = i + step) {
			arrValues.push(pre + i + post);
		}
		return arrValues;
	}

	async getCacheSliceWithParams(user, cache, func) {
		const returnCache = {};
		if (!func) {
			return {};
		}
		if (!(cache && typeof cache === 'object' && !Array.isArray(cache))) {
			return {};
		}

		const namespace = func.namespace ? await this.dynamicTextToString(user, func.namespace, cache) : '';

		const cleanPrefix = String(namespace || '')
			.trim()
			.replace(/^\/+|\/+$/g, '');

		for (const [key, value] of Object.entries(cache)) {
			const trimmedKey = key.trim();

			// Nur Keys beachten, die überhaupt mit "/" beginnen
			if (!trimmedKey.startsWith('/')) continue;

			const cleanKey = trimmedKey.replace(/^\/+/, '');

			if (cleanPrefix === '') {
				// Root-Namespace "/": Alle Slash-Keys übernehmen (ohne führenden Slash)
				returnCache[cleanKey] = value;
			} else if (cleanKey === cleanPrefix || cleanKey.startsWith(cleanPrefix + '/')) {
				// Spezifischer Namespace (z. B. "/firewood"): Präfix + Slash entfernen
				const shortKey = cleanKey.slice(cleanPrefix.length).replace(/^\/+/, '');
				returnCache[shortKey] = value;
			}
		}

		const parameters = func?.parameters ? func.parameters : {};
		for (const paramKey in parameters) {
			returnCache[paramKey] = await this.dynamicTextToString(user, parameters[paramKey], cache);
		}
		return returnCache;
	}

	async sendTextToUser(user, text) {
		let displayText = '';
		if (!user) {
			this.log.warn('sendTextToUser: No user defined; text: "' + text + '"');
		}

		if (Array.isArray(text)) {
			for (let i = 0; i < text.length; i++) {
				displayText += text[i] + '\n';
			}
		} else {
			displayText = text;
		}

		this.sendTo(
			TELEGRAM_NODE + this.config.telegram.instance,
			'send',
			{
				text: displayText,
				user: user,
				parse_mode: 'html',
			},
			(instance, message) => {
				if (message) {
					this.log.error('sendTextToUser:' + instance + message);
				}
			},
		);
	}

	async sendKeyboardToUser(user, text, keyboard) {
		if (!user) {
			this.log.warn('sendKeyboardToUser: No user defined; text: "' + text + '"');
		}

		let displayText = '';
		if (Array.isArray(text)) {
			for (let i = 0; i < text.length; i++) {
				displayText += text[i] + '\n';
			}
			text = displayText; //To avoid using the unformatted "text" variable
		}

		this.sendTo(
			TELEGRAM_NODE + this.config.telegram.instance,
			{
				text: text || 'undefined',
				user: user,
				reply_markup: {
					parse_mode: 'html',
					keyboard: keyboard,
					resize_keyboard: true,
					one_time_keyboard: false,
				},
			},
			(msg, udf) => {
				msg = msg[0] ? msg : '{"error": "No Result"}';
				msg = JSON.parse(String(msg));
				if (msg.error) {
					this.log.error('Send KeyboardToUser: error:' + JSON.stringify(msg.error));
					this.log.error('Text: "' + text + '"');
					this.log.error('Keyboard: "' + JSON.stringify(keyboard) + '"');
					this.log.error('User: "' + user + '"');
				}
				msg = udf; //Just to ignore the value not used error
			},
		);
	}

	async sendFileToUser(user, filePath) {
		if (!filePath.startsWith(this.config.database.filepath)) {
			filePath = this.config.database.filepath + filePath + '/';
		}
		if (!user) {
			this.log.warn('sendFileToUser: No user defined; filePath: "' + filePath + '"');
			return;
		}
		if (!fs.existsSync(filePath)) {
			await this.sendTextToUser(user, 'sendFileToUser: Verzeichnis existiert nicht: "' + filePath + '"');
			return;
		}
		//const items = await fs.readdirSync(filePath);
		//for (const item of items) {
		this.sendTo(TELEGRAM_NODE + this.config.telegram.instance, 'send', {
			text: filePath,
			caption: 'Snapshot',
			user: user,
		});
		//}
	}

	async updateFileSystem(user) {
		if (!user) {
			this.log.warn('updateFileSystem: No user defined;');
		}
		if (!this.sql) {
			await this.sendTextToUser(user, 'updateFileSystem: No sql connection possible - return');
			return false;
		}

		const maintenanceIds = await this.sql.getList('noUser', MYSQL.GET.MACHINES.MAINTENANCE.ALL_IDS);
		for (const id of maintenanceIds) {
			try {
				fs.mkdirSync(this.config.database.filepath + FOLDER.MACHINES.MAINTENANCE + id, { recursive: true });
			} catch (err) {
				this.log.warn(err);
				continue;
			}
		}
		try {
			fs.mkdirSync(this.config.database.filepath + FOLDER.DOCREC.RECEIPT, { recursive: true });
			fs.mkdirSync(this.config.database.filepath + FOLDER.BACKUP.LOCAL.STORAGE, { recursive: true });
		} catch (err) {
			this.log.warn(err);
		}

		return true;
	}

	async moveFile(user, sourcePath, destinationPath, destinationFileName) {
		if (!fs.existsSync(sourcePath)) {
			await this.sendTextToUser(
				user,
				'copyFiles: sourcePath - Verzeichnis existiert nicht: "' + sourcePath + '"',
			);
			return false;
		}
		if (!destinationPath.startsWith(this.config.database.filepath)) {
			destinationPath = this.config.database.filepath + destinationPath + '/';
		}
		if (!fs.existsSync(destinationPath)) {
			await this.sendTextToUser(
				user,
				'copyFiles: destinationPath - Verzeichnis existiert nicht: "' + destinationPath + '"',
			);
			return false;
		}

		try {
			await fs.copyFileSync(sourcePath, destinationPath + destinationFileName);
			await fs.rmSync(sourcePath);
			this.log.debug(
				'file copied and removed source: ' + sourcePath + '\r\n' + destinationPath + destinationFileName,
			);
		} catch (err) {
			await this.sendTextToUser(user, 'copyFiles: Fehler beim Kopieren: ' + String(err));
		}
	}

	async getFiles(user, filePath) {
		if (!filePath.startsWith(this.config.database.filepath)) {
			filePath = this.config.database.filepath + filePath + '/';
		}
		if (!user) {
			this.log.warn('getFiles: No user defined; filePath: "' + filePath + '"');
			return;
		}
		const result = [];
		if (!fs.existsSync(filePath)) {
			//this.sendTextToUser(user, 'getFiles: Verzeichnis existiert nicht: "' + filePath + '"');
			return result;
		}
		const items = await fs.readdirSync(filePath);
		for (const item of items) {
			result.push(item);
		}
		return result;
	}

	async getFileCount(user, filePath) {
		const files = await this.getFiles(user, filePath);
		return Object.keys(files ? files : '').length;
	}

	// #endregion
}

function createDateMod(yearMod, monthMod, dayMod) {
	const date = new Date(Date.now());
	date.setDate(date.getDate() + dayMod);
	date.setMonth(date.getMonth() + monthMod);
	date.setFullYear(date.getFullYear() + yearMod);

	return (
		date.getUTCFullYear() +
		'-' +
		(date.getUTCMonth() + 1) + // months from 1-12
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

function textToDate(text) {
	let newDate;
	switch (text) {
		case 'heute':
			newDate = createDateMod(0, 0, 0);
			break;
		case 'gestern':
			newDate = createDateMod(0, 0, -1);
			break;
		case 'letzteWoche':
			newDate = createDateMod(0, 0, -7);
			break;
		case 'vorletzteWoche':
			newDate = createDateMod(0, 0, -14);
			break;
		case 'letztenMonat':
			newDate = createDateMod(0, -1, 0);
			break;
		case 'letztesJahr':
			newDate = createDateMod(-1, 0, 0);
			break;
	}
	return newDate;
}
function isInt(value) {
	return !isNaN(value) && parseInt(value) == value && !isNaN(parseInt(value, 10));
}
function isFloat(value) {
	return !isNaN(value) && parseFloat(value) == value && !isNaN(parseFloat(value));
}

function updateKeyboard(keyboard, values, columns) {
	columns ||= 1;
	const arrValuesLength = values ? values.length : 0;
	const arrValues = typeof values === 'string' ? values.split(',') : values || [];
	let row = [];
	let valuesCount = 0;

	for (let rowCount = 0; rowCount < arrValuesLength / columns; rowCount++) {
		row = [];
		for (let columnCount = 0; columnCount < columns; columnCount++) {
			if (arrValues.length > valuesCount) {
				row[columnCount] = String(arrValues[valuesCount]);
				valuesCount++;
			}
		}
		keyboard.push(row);
	}
	return keyboard;
}
function generateKeyboard(arrValues, columns, menu) {
	const arrKeyboard = new Array();
	let arrTemp = [];
	let valuesCount = 0;
	const arrValuesLength = arrValues ? arrValues.length : 0;
	//	console.error('arrValuesLength' + arrValuesLength);
	if (!columns) {
		columns = 1;
	}
	for (let rowCount = 0; rowCount < arrValuesLength / columns; rowCount++) {
		arrTemp = [];
		for (let columnCount = 0; columnCount < columns; columnCount++) {
			if (arrValues.length > valuesCount) {
				arrTemp[columnCount] = String(arrValues[valuesCount]);
				valuesCount++;
			}
		}
		arrKeyboard.push(arrTemp);
	}
	if (menu) {
		if (Array.isArray(menu)) {
			//A Menu has always one column
			for (const count in menu) {
				arrKeyboard.push([menu[count]]);
			}
		} else {
			arrKeyboard.push([menu]);
		}
	}
	return arrKeyboard;
}

function generateNumberedChoiseKeyboard(start, end, step, pre, post, columns, menu) {
	const arrValues = [];
	for (let i = start; i <= end; i = i + step) {
		arrValues.push(pre + i + post);
	}
	return generateKeyboard(arrValues, columns, menu);
}
function datasetToUserCash(userCache, dataset) {
	if (!userCache) {
		userCache = JSON.parse('{"emty": "true"}');
	}
	userCache = Object.assign(userCache, dataset); // add userCash to existing dataset

	return userCache;
}

function resetAccount(user, userCache) {
	userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.NAME._] = '';
	userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.ID._] = '0';
	userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.CATEGORY._] = 'null';
	userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.NOTE._] = '';
	userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.STREET._] = '';
	userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.HOUSENUMBER._] = '';
	userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.POSTALCODE._] = '';
	userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.CITY._] = '';
	userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.COUNTRYCODE._] = 'DE';
	userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.STATE._] = 'BY';
	return userCache;
}
// Hilfsfunktion: Extrahiert die erste Zahl (inkl. Vorzeichen und Punkt/Komma) als echte JS-Number
const parseNum = (val) => {
	if (typeof val === 'number') return Number.isFinite(val) ? val : null;
	if (typeof val !== 'string') return null;

	const match = val.match(/[+-]?\d+(?:[.,]\d+)?/);
	if (!match) return null;

	const num = Number(match[0].replace(',', '.'));
	return Number.isFinite(num) ? num : null;
};
const typeParsers = {
	// Text & Formate -> gibt getrimmten String oder null zurück
	string: (val) => {
		if (typeof val !== 'string') return null;
		const trimmed = val.trim();
		if (trimmed.toLowerCase() === 'leer') return '-';
		return trimmed.length > 0 ? trimmed : null;
	},

	// Ganzzahlen (Integer) -> gibt echte Ganzzahl (number) oder null zurück
	int: (val) => {
		const match = String(val).match(/(?:^|[^\d.,-])(-?\d+)(?![\d.,])/);
		return match ? Number(match[1]) : null; // z. B. "Wert: -5%" -> -5 | "15,5%" -> null
	},
	intPositive: (val) => {
		const match = String(val).match(/(?:^|[^\d.,-])([1-9]\d*)(?![\d.,])/);
		return match ? Number(match[1]) : null; // z. B. "15%" -> 15 | "0%" -> null
	},
	uint: (val) => {
		const match = String(val).match(/(?:^|[^\d.,-])(\d+)(?![\d.,])/);
		return match ? Number(match[1]) : null; // z. B. "0%" -> 0 | "-5" -> null
	},

	// Kommazahlen & allgemeine Zahlen -> gibt bereinigte Number zurück
	number: (val) => parseNum(val), // z. B. "12,5%" -> 12.5
	float: (val) => parseNum(val), // z. B. "-3,5 °C" -> -3.5

	floatPositive: (val) => {
		const num = parseNum(val);
		return num !== null && num > 0 ? num : null; // z. B. "0,5 kg" -> 0.5
	},

	floatNonNegative: (val) => {
		const num = parseNum(val);
		return num !== null && num >= 0 ? num : null; // z. B. "0%" -> 0
	},

	percentage: (val) => {
		const num = parseNum(val);
		return num !== null && num >= 0 && num <= 100 ? num : null; // z. B. "ca. 15,5%" -> 15.5
	},

	// Booleans -> gibt echtes true / false oder null zurück
	boolean: (val) => {
		if (typeof val === 'boolean') return val;
		const match = String(val).match(/\b(true|false|1|0|ja|nein)\b/i);
		if (!match) return null;

		const token = match[1].toLowerCase();
		return ['true', '1', 'ja'].includes(token); // "Antwort: ja" -> true | "Status: 0" -> false
	},
};

if (require.main !== module) {
	// Export the constructor in compact mode
	/**
	 * @param {Partial<utils.AdapterOptions>} [options={}]
	 */
	module.exports = (options) => new SqlTelegramFarm(options);
} else {
	// otherwise start the instance directly
	new SqlTelegramFarm();
}
//# sourceMappingURL=main.js.map
//# sourceMappingURL=main.js.map
