

//Find the new menu and get it as JSON

		/*
    async prepareRequest - Alter Teil
		for (const menu of userMenu.children) {
			if (typeof menu.title === 'string') {
				this.log.warn(JSON.stringify(menu));
				
				if (menu.title === command) {
					if('new-url' in menu){
						newUserMenu = findNodeInteractive(MENU_DYNAMIC, 'url', menu.url)
					}
					else if('url' in menu){
						newUserMenu = menu
					}
					else{
						this.log.error('Kein "url" oder "new-url" im Menü:"' + menu.title + '"');
						return;
					}
				}
			}
		}
		
							text.push(newMenu.title);

							newUserMenu = newMenu.url;
							this.log.info(`MENU_DYNAMIC title: ${newMenu.title} - url: ${newMenu.url}`);
							for (const child of newMenu.children) {
								this.log.error(`Childs ${child.url}`);
								if (typeof child.title === 'string') {
									this.log.info(`MENU_DYNAMIC title: ${child.title}`);
									keyboard.push([child.title]);
								}
							}

							
		this.sendKeyboardToUser(user, text, keyboard);
		this.log.debug('users.' + user + '.menu: ' + newUserMenu);
		await this.setState('users.' + user + '.menu', { val: newUserMenu, ack: true });
		//console.warn(userCache);
		//console.warn(JSON.stringify(userCache));
		await this.setState('users.' + user + '.cache', { val: JSON.stringify(userCache), ack: true });

		/*
		switch (userMenu) {
			case MENU._:
				if (command == MENU.FIREWOOD._text) {
					newUserMenu = MENU.FIREWOOD._;
				} else if (command == MENU.MACHINES_CATEGORY._text) {
					newUserMenu = MENU.MACHINES_CATEGORY._;
				} else if (command == MENU.DIALOG.DOCREC._text) {
					newUserMenu = MENU.DIALOG.DOCREC._;
					userCache[MENU.DIALOG.DOCREC.FILE._] = '';
					userCache[MENU.DIALOG.DOCREC.FILE_NOTE._] = ' ';
					userCache[MENU.DIALOG.DOCREC.TYPE._] = MENU.DIALOG.DOCREC.TYPE.RECEIPT;
					userCache[MENU.DIALOG.DOCREC.CATEGORY._] = MENU.DIALOG.DOCREC.CATEGORY.NO_CATEGORY;
					userCache[MENU.DIALOG.DOCREC.SHOW_REC._] = '';
				} else if (command == MENU.MASTER_DATA._text) {
					newUserMenu = MENU.MASTER_DATA._;
				} else if (command == MENU.BACKUP._text) {
					await this.backup.backupToDropbox(user);
					newUserMenu = MENU._;
					break;
				} else {
					newUserMenu = MENU._;
				}
				break;

			//#region Dialog
			case MENU.DIALOG.FILE._:
				if (command == MENU.SPECIALS.BACK) {
					newUserMenu = userCache[MENU.DIALOG.FILE.MENU_AT_EXIT];
				} else if (command == MENU.DIALOG.FILE.ADD_FILE._text) {
					newUserMenu = MENU.DIALOG.FILE.ADD_FILE._;
				} else if (validInput) {
					await this.sendFileToUser(
						user,
						FOLDER.MACHINES.MAINTENANCE + userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID._],
					);
					newUserMenu = MENU.DIALOG.FILE.ADD_FILE._;
				}
				break;

			case MENU.DIALOG.FILE.ADD_FILE._:
				if (command == MENU.SPECIALS.ABORT) {
					newUserMenu = userCache[MENU.DIALOG.FILE.MENU_AT_EXIT];
				} else if (command == MENU.SPECIALS.BACK) {
					newUserMenu = MENU.DIALOG.FILE._;
				} else if (validInput) {
					userCache[MENU.DIALOG.FILE.ADD_FILE._path] = command;
					newUserMenu = MENU.DIALOG.FILE.ADD_FILE.NAME._;
				}
				break;

			case MENU.DIALOG.FILE.ADD_FILE.NAME._:
				if (command == MENU.SPECIALS.ABORT) {
					newUserMenu = MENU.DIALOG.FILE._;
					userCache[MENU.DIALOG.FILE.ADD_FILE.NAME._] = '';
					userCache[MENU.DIALOG.FILE.ADD_FILE._path] = '';
				} else if (validInput) {
					const destinationPath = this.config.database.filepath + userCache[MENU.DIALOG.FILE.FILE_PATH];
					const destinationFileName =
						command + '.' + userCache[MENU.DIALOG.FILE.ADD_FILE._path].split('.').pop();
					if (
						await this.moveFile(
							user,
							userCache[MENU.DIALOG.FILE.ADD_FILE._path],
							destinationPath,
							destinationFileName,
						)
					) {
						this.sendTextToUser('Datei "' + command + '" erfolgreich übernommen');
						userCache[MENU.DIALOG.FILE.FILE_COUNT] = userCache[MENU.DIALOG.FILE.FILE_COUNT] + 1;
					}
					userCache[MENU.DIALOG.FILE.ADD_FILE.NAME._] = '';
					userCache[MENU.DIALOG.FILE.ADD_FILE._path] = '';
					newUserMenu = MENU.DIALOG.FILE._;
				}
				break;
			//#region MASTER_DATA

			case MENU.MASTER_DATA._:
				if (command == MENU.SPECIALS.BACK) {
					newUserMenu = MENU._;
					userCache = emtyUserCache;
				} else if (command == MENU.MASTER_DATA.ACCOUNT._text) {
					newUserMenu = MENU.MASTER_DATA.ACCOUNT._;
				}
				break;

			case MENU.MASTER_DATA.ACCOUNT._:
				if (command == MENU.SPECIALS.BACK) {
					newUserMenu = MENU.MASTER_DATA._;
				} else if (command == MENU.MASTER_DATA.ACCOUNT.NEW._text) {
					newUserMenu = MENU.MASTER_DATA.ACCOUNT.EDIT._;

					userCache = resetAccount(user, userCache);
				}

				break;

			case MENU.MASTER_DATA.ACCOUNT.EDIT._:
				if (command == MENU.SPECIALS.ABORT) {
					if (userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.MENU_AT_EXIT]) {
						newUserMenu = userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.MENU_AT_EXIT];
					} else {
						newUserMenu = MENU.MASTER_DATA._;
					}
				} else if (command == MENU.SPECIALS.SAVE) {
					await this.sql.set(user, MYSQL.SET.MASTER_DATA.SAVE_ACCOUNT, userCache);
					if (userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.MENU_AT_EXIT]) {
						newUserMenu = userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.MENU_AT_EXIT];
					} else {
						newUserMenu = MENU.MASTER_DATA._;
					}
				} else if (command.includes(MENU.MASTER_DATA.ACCOUNT.EDIT.NAME._text)) {
					newUserMenu = MENU.MASTER_DATA.ACCOUNT.EDIT.NAME._;
				} else if (command.includes(MENU.MASTER_DATA.ACCOUNT.EDIT.CATEGORY._text)) {
					newUserMenu = MENU.MASTER_DATA.ACCOUNT.EDIT.CATEGORY._;
				} else if (command.includes(MENU.MASTER_DATA.ACCOUNT.EDIT.NOTE._text)) {
					newUserMenu = MENU.MASTER_DATA.ACCOUNT.EDIT.NOTE._;
				} else if (command.includes(MENU.MASTER_DATA.ACCOUNT.EDIT.STREET._text)) {
					newUserMenu = MENU.MASTER_DATA.ACCOUNT.EDIT.STREET._;
				} else if (command.includes(MENU.MASTER_DATA.ACCOUNT.EDIT.HOUSENUMBER._text)) {
					newUserMenu = MENU.MASTER_DATA.ACCOUNT.EDIT.HOUSENUMBER._;
				} else if (command.includes(MENU.MASTER_DATA.ACCOUNT.EDIT.POSTALCODE._text)) {
					newUserMenu = MENU.MASTER_DATA.ACCOUNT.EDIT.POSTALCODE._;
				} else if (command.includes(MENU.MASTER_DATA.ACCOUNT.EDIT.CITY._text)) {
					newUserMenu = MENU.MASTER_DATA.ACCOUNT.EDIT.CITY._;
				} else if (command.includes(MENU.MASTER_DATA.ACCOUNT.EDIT.COUNTRYCODE._text)) {
					newUserMenu = MENU.MASTER_DATA.ACCOUNT.EDIT.COUNTRYCODE._;
				} else if (command.includes(MENU.MASTER_DATA.ACCOUNT.EDIT.STATE._text)) {
					newUserMenu = MENU.MASTER_DATA.ACCOUNT.EDIT.STATE._;
				}
				break;
			case MENU.MASTER_DATA.ACCOUNT.EDIT.CATEGORY._:
			case MENU.MASTER_DATA.ACCOUNT.EDIT.NAME._:
			case MENU.MASTER_DATA.ACCOUNT.EDIT.NOTE._:
			case MENU.MASTER_DATA.ACCOUNT.EDIT.POSTALCODE._:
			case MENU.MASTER_DATA.ACCOUNT.EDIT.CITY._:
			case MENU.MASTER_DATA.ACCOUNT.EDIT.STREET._:
			case MENU.MASTER_DATA.ACCOUNT.EDIT.HOUSENUMBER._:
			case MENU.MASTER_DATA.ACCOUNT.EDIT.COUNTRYCODE._:
			case MENU.MASTER_DATA.ACCOUNT.EDIT.STATE._:
				if (command == MENU.SPECIALS.BACK) {
					newUserMenu = MENU.MASTER_DATA.ACCOUNT.EDIT._;
				} else if (validInput) {
					userCache[userMenu] = command;
					newUserMenu = MENU.MASTER_DATA.ACCOUNT.EDIT._;
				}
				break;
			//#endregion
			//#region Document Recognition
			case MENU.DIALOG.DOCREC._:
				if (command == MENU.SPECIALS.ABORT) {
					newUserMenu = MENU._;
					userCache = emtyUserCache;
				} else if (command == MENU.SPECIALS.SAVE) {
					if (userCache[MENU.DIALOG.DOCREC.TYPE._] == '') {
						this.sendTextToUser(user, 'Dokument Typ auswählen');
					} else {
						const sqlId = await this.sql.set(user, MYSQL.SET.RECEIPT.SAVE_DOCREC, userCache);
						if (sqlId) {
							await this.moveFile(
								user,
								userCache[MENU.DIALOG.DOCREC.FILE._],
								FOLDER.DOCREC.RECEIPT,
								sqlId + '.' + userCache[MENU.DIALOG.DOCREC.FILE._].split('.').pop(),
							);
							this.sendTextToUser(user, 'Beleg <b>' + sqlId + '</b> erfolgreich gespeichert');
							userCache[MENU.DIALOG.DOCREC.SHOW_REC._] = '';
							userCache[MENU.DIALOG.DOCREC.FILE._] = '';
							userCache[MENU.DIALOG.DOCREC.FILE_NOTE._] = ' ';
							userCache = resetAccount(user, userCache);
						} else {
							this.sendTextToUser(user, 'Beleg NICHT gespeichert. Ungültige sqlId:' + sqlId);
						}
					}
					newUserMenu = MENU.DIALOG.DOCREC._;
				} else if (command == MENU.MASTER_DATA.ACCOUNT.EDIT._text) {
					newUserMenu = MENU.MASTER_DATA.ACCOUNT.EDIT._;
				} else if (command.includes(MENU.DIALOG.DOCREC.FILE_NOTE._text)) {
					newUserMenu = MENU.DIALOG.DOCREC.FILE_NOTE._;
				} else if (command.includes(MENU.DIALOG.DOCREC.FILE._text)) {
					userCache[MENU.DIALOG.DOCREC.FILE._] = '';
					userCache[MENU.DIALOG.DOCREC.SHOW_REC._] = '';
					userCache = resetAccount(user, userCache);
					newUserMenu = MENU.DIALOG.DOCREC.FILE._;
				} else if (command.includes(MENU.DIALOG.DOCREC.TYPE._text)) {
					newUserMenu = MENU.DIALOG.DOCREC.TYPE._;
				} else if (command.includes(MENU.DIALOG.DOCREC.CATEGORY._text)) {
					newUserMenu = MENU.DIALOG.DOCREC.CATEGORY._;
				} else if (command.includes(MENU.DIALOG.DOCREC.SHOW_REC._text)) {
					newUserMenu = MENU.DIALOG.DOCREC._;
					if (userCache[MENU.DIALOG.DOCREC.TYPE._] && userCache[MENU.DIALOG.DOCREC.FILE._]) {
						const res = await this.docRec.recognice(user, userCache);
						userCache[MENU.DIALOG.DOCREC.SHOW_REC._] = res;
						await this.sendTextToUser(user, res);

						userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.CATEGORY._] = 'Geschäft';
						userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.CITY._] =
							userCache[MENU.DIALOG.DOCREC.SHOW_REC._]['address']['city'];
						userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.COUNTRYCODE._] = 'DE';
						userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.HOUSENUMBER._] =
							userCache[MENU.DIALOG.DOCREC.SHOW_REC._]['address']['housenumber'];
						userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.ID._] = 0;
						userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.NAME._] =
							userCache[MENU.DIALOG.DOCREC.SHOW_REC._]['store_name'];
						userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.NOTE._] = ' ';
						userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.POSTALCODE._] =
							userCache[MENU.DIALOG.DOCREC.SHOW_REC._]['address']['postcode'];
						userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.STATE._] = 'BY';
						userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.STREET._] =
							userCache[MENU.DIALOG.DOCREC.SHOW_REC._]['address']['street'];
						userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.MENU_AT_EXIT] = MENU.DIALOG.DOCREC._;

						userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.ID._] = await this.sql.get(
							user,
							MYSQL.GET.MASTER_DATA.ACCOUNTS.EXISTS,
							userCache,
						);
					} else {
						this.sendTextToUser(user, 'Dokumenttyp wählen und Datei hochladen');
					}
				}

				break;

			case MENU.DIALOG.DOCREC.FILE_NOTE._:
			case MENU.DIALOG.DOCREC.TYPE._:
			case MENU.DIALOG.DOCREC.CATEGORY._: {
				if (command == MENU.SPECIALS.BACK) {
					newUserMenu = MENU.DIALOG.DOCREC._;
				} else if (validInput) {
					switch (command) {
						case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE._text:
							userCache[MENU.MACHINES_CATEGORY.MACHINE._dialogReturnMenu] =
								MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE._;
							userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE._dialogReturnMenu] =
								MENU.DIALOG.DOCREC._;
							newUserMenu = MENU.MACHINES_CATEGORY._;
							break;
						case MENU.MACHINES_CATEGORY.MACHINE._text:
							userCache[MENU.MACHINES_CATEGORY.MACHINE._dialogReturnMenu] = MENU.DIALOG.DOCREC._;
							newUserMenu = MENU.MACHINES_CATEGORY._;
							break;
						default:
							userCache[userMenu] = command;
							newUserMenu = MENU.DIALOG.DOCREC._;
							break;
					}
				}
				break;
			}
			case MENU.DIALOG.DOCREC.FILE._:
				if (command == MENU.SPECIALS.BACK) {
					newUserMenu = MENU.DIALOG.DOCREC._;
				} else if (validInput) {
					userCache[MENU.DIALOG.DOCREC.FILE._] = command;
					newUserMenu = MENU.DIALOG.DOCREC._;
				}
				break;

			//#endregion
			//#endregion
			// #region FIREWOOD
			case MENU.FIREWOOD._:
				if (command == MENU.FIREWOOD.NEW._text) {
					userCache = emtyUserCache;
					newUserMenu = MENU.FIREWOOD.NEW.NUMBER;
				} else if (command == MENU.FIREWOOD.EDIT._text) {
					newUserMenu = MENU.FIREWOOD.EDIT.NUMBER._;
				} else if (command == MENU.FIREWOOD.STATUS._text) {
					newUserMenu = MENU.FIREWOOD._;
					this.sendTextToUser(user, await this.sql.get(user, MYSQL.GET.FIREWOOD.STATUS));
				} else {
					newUserMenu = MENU._;
				}
				break;
			// #region FIREWOOD.New
			case MENU.FIREWOOD.NEW.NUMBER: //Sequence - 1 - Number
				if (command == MENU.SPECIALS.ABORT) {
					newUserMenu = MENU.FIREWOOD._;
					userCache = emtyUserCache;
				} else if (validInput) {
					userCache[MENU.FIREWOOD.NEW.NUMBER] = parseInt(command);
					newUserMenu = MENU.FIREWOOD.NEW.AMOUNT;
				}
				break;
			case MENU.FIREWOOD.NEW.AMOUNT: //Sequence - 2 - Amount
				if (command == MENU.SPECIALS.BACK) {
					newUserMenu = MENU.FIREWOOD.NEW.NUMBER;
					userCache = emtyUserCache;
				} else if (validInput) {
					userCache[MENU.FIREWOOD.NEW.AMOUNT] = parseInt(command);
					newUserMenu = MENU.FIREWOOD.NEW.AMOUNT_DETAILED;
				}
				break;
			case MENU.FIREWOOD.NEW.AMOUNT_DETAILED: //Sequence - 3 - Amount Detailed
				if (command == MENU.SPECIALS.BACK) {
					newUserMenu = MENU.FIREWOOD.NEW.AMOUNT;
				} else if (validInput) {
					userCache[MENU.FIREWOOD.NEW.AMOUNT_DETAILED] = parseFloat(command);
					newUserMenu = MENU.FIREWOOD.NEW.TYPE;
				}
				break;
			case MENU.FIREWOOD.NEW.TYPE: //Sequence - 4 - Type
				if (command == MENU.SPECIALS.BACK) {
					newUserMenu = MENU.FIREWOOD.NEW.AMOUNT_DETAILED;
				} else if (validInput) {
					userCache[MENU.FIREWOOD.NEW.TYPE] = command;
					newUserMenu = MENU.FIREWOOD.NEW.HUMIDITY;
				}
				break;
			case MENU.FIREWOOD.NEW.HUMIDITY: //Sequence - 5 - Humidity
				if (command == MENU.SPECIALS.BACK) {
					newUserMenu = MENU.FIREWOOD.NEW.TYPE;
				} else if (validInput) {
					userCache[MENU.FIREWOOD.NEW.HUMIDITY] = parseInt(command);
					newUserMenu = MENU.FIREWOOD.NEW.DATE;
				}
				break;
			case MENU.FIREWOOD.NEW.DATE: //Sequence - 6 - Date
				if (command == MENU.SPECIALS.BACK) {
					newUserMenu = MENU.FIREWOOD.NEW.HUMIDITY;
				} else if (validInput) {
					userCache[MENU.FIREWOOD.NEW.DATE] = textToDate(command);
					newUserMenu = MENU.FIREWOOD.NEW.LOCATION;
				}
				break;
			case MENU.FIREWOOD.NEW.LOCATION: //Sequence - 7 - Location
				if (command == MENU.SPECIALS.BACK) {
					newUserMenu = MENU.FIREWOOD.NEW.DATE;
				} else if (validInput) {
					userCache[MENU.FIREWOOD.NEW.LOCATION] = command;
					newUserMenu = MENU.FIREWOOD.NEW.NOTES;
				}
				break;
			case MENU.FIREWOOD.NEW.NOTES: //Sequence - 8 - Notes
				if (command == MENU.SPECIALS.BACK) {
					newUserMenu = MENU.FIREWOOD.NEW.LOCATION;
				} else if (validInput) {
					userCache[MENU.FIREWOOD.NEW.NOTES] = command;
					newUserMenu = MENU.FIREWOOD.NEW.REVIEW;
				}
				break;
			case MENU.FIREWOOD.NEW.REVIEW: //Sequence - 9 - Review
				if (command == MENU.SPECIALS.BACK) {
					newUserMenu = MENU.FIREWOOD.NEW.NOTES;
				} else if (command == MENU.SPECIALS.ABORT) {
					userCache = emtyUserCache;
					newUserMenu = MENU.FIREWOOD._;
				} else if (command == MENU.SPECIALS.SAVE) {
					if (await this.sql.set(user, MYSQL.SET.FIREWOOD.SAVE_NEW, userCache)) {
						this.sendTextToUser(user, 'Neuer Eintrag wurde erfolgreich gespeichert');
						userCache = emtyUserCache;
						newUserMenu = MENU.FIREWOOD._;
					} else {
						newUserMenu = MENU.FIREWOOD.NEW.REVIEW;
					}
				}

				break;
			// #endregion
			// #region FIREWOOD.Edit
			case MENU.FIREWOOD.EDIT.NUMBER._:
				if (command == MENU.SPECIALS.ABORT) {
					newUserMenu = MENU.FIREWOOD._;
					userCache = emtyUserCache;
				} else if (validInput) {
					userCache[MENU.FIREWOOD.EDIT.NUMBER._] = command;
					userCache = await this.sql.get(user, MYSQL.GET.FIREWOOD.DATASET_BY_NUMBER, userCache);
					newUserMenu = MENU.FIREWOOD.EDIT._;
				}
				break;
			case MENU.FIREWOOD.EDIT._: {
				if (command == MENU.SPECIALS.ABORT) {
					newUserMenu = MENU.FIREWOOD._;
					userCache = emtyUserCache;
				} else if (command == MENU.SPECIALS.SAVE) {
					if (await this.sql.set(user, MYSQL.SET.FIREWOOD.SAVE_EDIT, userCache)) {
						this.sendTextToUser(user, 'Eintrag wurde erfolgreich geändert');
						userCache = emtyUserCache;
						newUserMenu = MENU.FIREWOOD._;
					} else {
						newUserMenu = MENU.FIREWOOD.EDIT._;
					}
					userCache = emtyUserCache;
				} else if (command.includes(MENU.FIREWOOD.EDIT.ID._text)) {
					newUserMenu = userMenu;
					this.sendTextToUser(user, 'Die Id kann nicht bearbeitet werden');
				} else if (command.includes(MENU.FIREWOOD.EDIT.NUMBER._text)) {
					newUserMenu = MENU.FIREWOOD.EDIT.NUMBER.CHANGE;
				} else if (command.includes(MENU.FIREWOOD.EDIT.TYPE._text)) {
					newUserMenu = MENU.FIREWOOD.EDIT.TYPE._;
				} else if (command.includes(MENU.FIREWOOD.EDIT.AMOUNT_DETAILED._text)) {
					newUserMenu = MENU.FIREWOOD.EDIT.AMOUNT;
				} else if (command.includes(MENU.FIREWOOD.EDIT.HUMIDITY._text)) {
					newUserMenu = MENU.FIREWOOD.EDIT.HUMIDITY._;
				} else if (command.includes(MENU.FIREWOOD.EDIT.LOCATION._text)) {
					newUserMenu = MENU.FIREWOOD.EDIT.LOCATION._;
				} else if (command.includes(MENU.FIREWOOD.EDIT.NOTES._text)) {
					newUserMenu = MENU.FIREWOOD.EDIT.NOTES._;
				} else if (command.includes(MENU.FIREWOOD.EDIT.DELETE._text)) {
					newUserMenu = MENU.FIREWOOD.EDIT.DELETE._;
				}
				break;
			}
			case MENU.FIREWOOD.EDIT.NUMBER.CHANGE:
			case MENU.FIREWOOD.EDIT.TYPE._:
			case MENU.FIREWOOD.EDIT.AMOUNT_DETAILED._:
			case MENU.FIREWOOD.EDIT.HUMIDITY._:
			case MENU.FIREWOOD.EDIT.LOCATION._:
			case MENU.FIREWOOD.EDIT.NOTES._:
				if (command == MENU.SPECIALS.BACK) {
					newUserMenu = MENU.FIREWOOD.EDIT._;
				} else if (validInput) {
					userCache[userMenu] = command;
					newUserMenu = MENU.FIREWOOD.EDIT._;
				}
				break;
			case MENU.FIREWOOD.EDIT.AMOUNT:
				if (command == MENU.SPECIALS.BACK) {
					newUserMenu = MENU.FIREWOOD.EDIT._;
				} else if (validInput) {
					userCache[MENU.FIREWOOD.EDIT.AMOUNT] = parseInt(command);
					newUserMenu = MENU.FIREWOOD.EDIT.AMOUNT_DETAILED._;
				}
				break;
			case MENU.FIREWOOD.EDIT.DELETE._:
				if (command == MENU.SPECIALS.DELETE) {
					userCache[MENU.FIREWOOD.EDIT.AMOUNT_DETAILED._] = 0;
					if (await this.sql.set(user, MYSQL.SET.FIREWOOD.SAVE_EDIT, userCache)) {
						if (await this.sql.set(user, MYSQL.SET.FIREWOOD.DELETE, userCache)) {
							this.sendTextToUser(user, 'Eintrag wurde erfolgreich gelöscht');
							userCache = emtyUserCache;
							newUserMenu = MENU.FIREWOOD._;
						} else {
							newUserMenu = MENU.FIREWOOD.EDIT._;
						}
					} else {
						newUserMenu = MENU.FIREWOOD.EDIT._;
					}
				} else {
					newUserMenu = MENU.FIREWOOD.EDIT._;
				}
				break;
			//#endregion
			//#endregion
			//#region MACHINES
			case MENU.MACHINES_CATEGORY._:
				if (command == MENU.SPECIALS.MAIN_MENU) {
					newUserMenu = MENU._;
					userCache = emtyUserCache;
				} else if (command == MENU.MACHINES_CATEGORY.EVALUATION._text) {
					this.sendTextToUser(user, await this.sql.get(user, MYSQL.GET.MACHINES.MAINTENANCE.TODO));
					newUserMenu = MENU.MACHINES_CATEGORY._;
				} else if (validInput) {
					userCache[MENU.MACHINES_CATEGORY._] = command;
					newUserMenu = MENU.MACHINES_CATEGORY.MACHINE._;
				}
				break;
			case MENU.MACHINES_CATEGORY.MACHINE._:
				if (command == MENU.SPECIALS.BACK) {
					userCache = emtyUserCache;
					newUserMenu = MENU.MACHINES_CATEGORY._;
				} else if (validInput) {
					userCache[MENU.MACHINES_CATEGORY.MACHINE._] = command;
					if (userCache[MENU.MACHINES_CATEGORY.MACHINE._dialogReturnMenu]) {
						newUserMenu = userCache[MENU.MACHINES_CATEGORY.MACHINE._dialogReturnMenu];
					} else {
						newUserMenu = MENU.MACHINES_CATEGORY.MACHINE.ACTIONS_USE._;
					}
				}
				break;
			case MENU.MACHINES_CATEGORY.MACHINE.ACTIONS_USE._:
				if (command == MENU.SPECIALS.ABORT) {
					userCache = emtyUserCache;
					newUserMenu = MENU.MACHINES_CATEGORY._;
				} else if (command == MENU.SPECIALS.BACK) {
					const tempUserCache = userCache[MENU.MACHINES_CATEGORY._]; //Delete UserCache except the selected GROUP
					userCache = emtyUserCache;
					userCache[MENU.MACHINES_CATEGORY._] = tempUserCache;
					newUserMenu = MENU.MACHINES_CATEGORY.MACHINE._;
				} else if (command == MENU.MACHINES_CATEGORY.MACHINE.HISTORY._text) {
					newUserMenu = MENU.MACHINES_CATEGORY.MACHINE.HISTORY._;
				} else if (command == MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE._text) {
					newUserMenu = MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE._;
				} else if (validInput) {
					userCache[MENU.MACHINES_CATEGORY.MACHINE.ACTIONS_USE._] = command;
					if (await this.sql.set(user, MYSQL.SET.MACHINES.ADD_USE, userCache)) {
						this.sendTextToUser(user, 'Eintrag wurde erfolgreich geändert');
						userCache = emtyUserCache;
						newUserMenu = MENU.MACHINES_CATEGORY._;
					} else {
						newUserMenu = MENU.MACHINES_CATEGORY.MACHINE.ACTIONS_USE._;
					}
				}
				break;
			case MENU.MACHINES_CATEGORY.MACHINE.HISTORY._:
				if (command == MENU.SPECIALS.BACK) {
					newUserMenu = MENU.MACHINES_CATEGORY.MACHINE.ACTIONS_USE._;
				}
				break;
			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE._:
				if (command == MENU.SPECIALS.BACK) {
					newUserMenu = MENU.MACHINES_CATEGORY.MACHINE.ACTIONS_USE._;
				} else if (command == MENU.SPECIALS.ABORT) {
					newUserMenu = MENU.MACHINES_CATEGORY._;
					userCache = emtyUserCache;
				} else if (validInput) {
					userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE._] = command;
					userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID._] = await this.sql.get(
						user,
						MYSQL.GET.MACHINES.MAINTENANCE.ID,
						userCache,
					);
					//		await this.sendFileToUser(
					//			user,
					//			FOLDER.MACHINES.MAINTENANCE +
					//				(await this.sql.get(user, MYSQL.GET.MACHINES.MAINTENANCE.ID, userCache)),
					//		);

					newUserMenu = MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID._;
				} else if (command == MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE._textNew) {
					userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID._] = await this.sql.get(
						user,
						MYSQL.GET.MACHINES.MAINTENANCE.FREE_ID,
						userCache,
					);
					userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.TITLE._] = '-';
					userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.DESCRIPTION._] = '-';
					userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.ACTIV._] = 1;
					userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.INTERVAL_HOUR._] = '0';
					userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.INTERVAL_MONTH._] = '0';
					userCache[MENU.DIALOG.FILE.FILE_COUNT] = '0';
					newUserMenu = MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT._;
				}
				break;
			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID._:
				if (command == MENU.SPECIALS.BACK) {
					newUserMenu = MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE._;
				} else if (command == MENU.SPECIALS.SAVE) {
					newUserMenu = MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.NOTE._;
				} else if (command == MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT._text) {
					const dataset = await this.sql.get(user, MYSQL.GET.MACHINES.MAINTENANCE.DATASET_BY_ID, userCache);
					userCache = datasetToUserCash(userCache, dataset);
					newUserMenu = MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT._;
				} else if (validInput) {
					newUserMenu = MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID._;
					await this.sendFileToUser(user, command);
				}
				break;
			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.NOTE._:
				if (command == MENU.SPECIALS.BACK) {
					newUserMenu = MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID._;
				} else if (validInput) {
					userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.NOTE._] = command;
					newUserMenu = MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.DONE._;
				}
				break;
			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.DONE._:
				if (command == MENU.SPECIALS.BACK) {
					newUserMenu = MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE._;
				} else if (command == MENU.SPECIALS.SAVE) {
					if (await this.sql.set(user, MYSQL.SET.MACHINES.MAINTENANCE.DONE, userCache)) {
						userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.NOTE._] = 'null';
						userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE._] = 'null';
						this.sendTextToUser(user, 'Neuer Eintrag wurde erfolgreich gespeichert');
					}
					newUserMenu = MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE._;
				}
				break;

			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT._:
				if (command == MENU.SPECIALS.ABORT) {
					newUserMenu = MENU.MACHINES_CATEGORY._;
					userCache = emtyUserCache;
				} else if (command == MENU.SPECIALS.SAVE) {
					if (await this.sql.set(user, MYSQL.SET.MACHINES.MAINTENANCE.SAVE_EDIT, userCache)) {
						this.sendTextToUser(user, 'Eintrag wurde erfolgreich geändert');
						await this.updateFileSystem(user);
						userCache = emtyUserCache;
						newUserMenu = MENU.MACHINES_CATEGORY._;
					} else {
						this.sendTextToUser(user, '!Fehler beim Speichern in die Datenbank');
						newUserMenu = MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT._;
						break;
					}
					userCache = emtyUserCache;
				} else if (command.includes(MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.TITLE._text)) {
					newUserMenu = MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.TITLE._;
				} else if (command.includes(MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.DESCRIPTION._text)) {
					newUserMenu = MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.DESCRIPTION._;
				} else if (command.includes(MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.INTERVAL_HOUR._text)) {
					newUserMenu = MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.INTERVAL_HOUR._;
				} else if (command.includes(MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.INTERVAL_MONTH._text)) {
					newUserMenu = MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.INTERVAL_MONTH._;
				} else if (command.includes(MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.ACTIV._text)) {
					if (userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.ACTIV._]) {
						userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.ACTIV._] = 0;
					} else {
						userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.ACTIV._] = 1;
					}
					newUserMenu = MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT._;
				} else if (command.includes(MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.FILE_COUNT._text)) {
					fs.mkdirSync(
						this.config.database.filepath +
							FOLDER.MACHINES.MAINTENANCE +
							userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID._],
						{ recursive: true },
					);
					userCache[MENU.DIALOG.FILE.MENU_AT_EXIT] = MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT._;
					userCache[MENU.DIALOG.FILE.FILE_PATH] =
						FOLDER.MACHINES.MAINTENANCE + userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID._] + '/';
					userCache[MENU.DIALOG.FILE.ENABLE_ADD_FILE] = MENU.ADMIN._;
					userCache[MENU.DIALOG.FILE.USER_TEXT] =
						userCache[MENU.MACHINES_CATEGORY.MACHINE._] +
						' - ' +
						userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID._] +
						' - Wartungspläne';
					newUserMenu = MENU.DIALOG.FILE._;
				}
				break;

			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.TITLE._:
			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.DESCRIPTION._:
			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.INTERVAL_HOUR._:
			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.INTERVAL_MONTH._:
			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.ACTIV._:
				if (command == MENU.SPECIALS.BACK) {
					newUserMenu = MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT._;
				} else if (validInput) {
					userCache[userMenu] = command;
					newUserMenu = MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT._;
				}
				break;
			//#endregion

			default:
				if (command == MENU._text) {
					newUserMenu = MENU._;
					this.sendMenuToUser(user, MENU._);
				}
				break;

		}
				*/

		/*
		if (newUserMenu) {
			this.sendMenuToUser(user, newUserMenu, userCache);
		} else {
			if (!validInput) {
				this.sendTextToUser(user, validateInput);
				newUserMenu = userMenu;
			} else {
				const WARNING =
					'prepareRequest - \r\nrequest: "' +
					command +
					'" could not be handled;\r\n User: "' +
					user +
					'",\r\n Menu: "' +
					userMenu +
					'",\r\n\r\n cache: "' +
					JSON.stringify(userCache);
				newUserMenu = MENU._;
				userCache = emtyUserCache;
				this.log.warn(WARNING);
				await this.sendTextToUser(user, WARNING);
				await this.sendMenuToUser(user, MENU._, userCache);
			}
		}
		this.log.debug('users.' + user + '.menu: ' + newUserMenu);
		await this.setState('users.' + user + '.menu', { val: newUserMenu, ack: true });
		//console.warn(userCache);
		//console.warn(JSON.stringify(userCache));
		await this.setState('users.' + user + '.cache', { val: JSON.stringify(userCache), ack: true });
		*/
	}

	async sendMenuToUser(user, menu, userCache) {
		if (!this.sql) {
			return;
		}
		let keyboard = [];
		const text = [' '];
		switch (menu) {
			case MENU._:
				text.push(MENU._text);
				keyboard.push([MENU.FIREWOOD._text]);
				keyboard.push([MENU.MACHINES_CATEGORY._text]);
				keyboard.push([MENU.DIALOG.DOCREC._text]);
				keyboard.push([MENU.MASTER_DATA._text]);
				if (userCache[MENU.ADMIN._]) {
					keyboard.push([MENU.ADMIN._textTrue]);
					keyboard.push([MENU.BACKUP._text]);
				} else {
					keyboard.push([MENU.ADMIN._textFalse]);
				}
				break;
			//#region Dialog
			case MENU.DIALOG.FILE._: {
				text.push(userCache[MENU.DIALOG.FILE.USER_TEXT]);
				const result = await this.getFiles(user, userCache[MENU.DIALOG.FILE.FILE_PATH]);
				for (const res in result) {
					keyboard.push([result[res]]);
				}
				if (userCache[MENU.DIALOG.FILE.ENABLE_ADD_FILE]) {
					keyboard.push([MENU.DIALOG.FILE.ADD_FILE._text]);
				}
				keyboard.push([MENU.SPECIALS.BACK]);
				break;
			}
			case MENU.DIALOG.FILE.ADD_FILE._:
				text.push(userCache[MENU.DIALOG.FILE.USER_TEXT] + ' - Neue Datei in diesen Chat schicken');
				keyboard.push([MENU.SPECIALS.BACK]);
				keyboard.push([MENU.SPECIALS.ABORT]);
				break;

			case MENU.DIALOG.FILE.ADD_FILE.NAME._:
				text.push(MENU.DIALOG.FILE.ADD_FILE.NAME._text);
				keyboard.push([MENU.SPECIALS.ABORT]);
				break;

			//region docRec
			case MENU.DIALOG.DOCREC._: {
				text.push(MENU.DIALOG.DOCREC._text);
				keyboard.push([MENU.DIALOG.DOCREC.TYPE._text + ' ' + userCache[MENU.DIALOG.DOCREC.TYPE._]]);
				if (userCache[MENU.DIALOG.DOCREC.FILE._]) {
					keyboard.push([MENU.DIALOG.DOCREC.FILE._text + ' \u{1F5CE}']);
				} else {
					keyboard.push([MENU.DIALOG.DOCREC.FILE._text]);
				}
				keyboard.push([MENU.DIALOG.DOCREC.CATEGORY._text + ' ' + userCache[MENU.DIALOG.DOCREC.CATEGORY._]]);
				keyboard.push([MENU.DIALOG.DOCREC.FILE_NOTE._text + ' ' + userCache[MENU.DIALOG.DOCREC.FILE_NOTE._]]);
				keyboard.push([MENU.DIALOG.DOCREC.SHOW_REC._text]);
				if (userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.ID._] > 0) {
					keyboard.push([MENU.SPECIALS.ABORT, MENU.SPECIALS.SAVE]);
				} else if (userCache[MENU.DIALOG.DOCREC.SHOW_REC._]['store_name']) {
					keyboard.push([MENU.SPECIALS.ABORT, MENU.MASTER_DATA.ACCOUNT.EDIT._text]);
				} else {
					keyboard.push([MENU.SPECIALS.ABORT]);
				}
				break;
			}
			case MENU.DIALOG.DOCREC.FILE._:
				text.push(MENU.DIALOG.DOCREC.FILE._text);
				keyboard.push([MENU.SPECIALS.BACK]);
				break;

			case MENU.DIALOG.DOCREC.FILE_NOTE._:
				text.push(MENU.DIALOG.DOCREC.FILE_NOTE._text);
				keyboard.push([MENU.SPECIALS.BACK]);
				break;

			case MENU.DIALOG.DOCREC.TYPE._:
				text.push(MENU.DIALOG.DOCREC.TYPE._text);
				keyboard.push([MENU.DIALOG.DOCREC.TYPE.RECEIPT]);
				keyboard.push([MENU.SPECIALS.BACK]);
				break;
			case MENU.DIALOG.DOCREC.CATEGORY._: {
				text.push(MENU.DIALOG.DOCREC.CATEGORY._text);
				keyboard.push([MENU.DIALOG.DOCREC.CATEGORY.NO_CATEGORY]);
				const categories = await this.sql.getEnumValidTexts(user, MYSQL.ENUM.TYPES.RECIEPT.MAPPING.ENTITY_TYPE);
				for (const cat in categories) {
					keyboard.push([categories[cat]]);
				}
				keyboard.push([MENU.SPECIALS.BACK]);
				break;
			}

			//endregion
			//#region MasterData
			case MENU.MASTER_DATA._:
				text.push(MENU.MASTER_DATA._text);
				keyboard.push([MENU.MASTER_DATA.ACCOUNT._text]);
				keyboard.push([MENU.SPECIALS.BACK]);
				break;

			case MENU.MASTER_DATA.ACCOUNT._: {
				text.push(MENU.MASTER_DATA.ACCOUNT._text);
				keyboard.push([MENU.MASTER_DATA.ACCOUNT.NEW._text]);
				keyboard.push([MENU.SPECIALS.BACK]);
				break;
			}

			case MENU.MASTER_DATA.ACCOUNT.EDIT._:
				text.push(MENU.MASTER_DATA.ACCOUNT._text);
				keyboard.push([
					MENU.MASTER_DATA.ACCOUNT.EDIT.ID._text + userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.ID._],
					MENU.MASTER_DATA.ACCOUNT.EDIT.NAME._text + userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.NAME._],
				]);
				keyboard.push([
					MENU.MASTER_DATA.ACCOUNT.EDIT.CATEGORY._text + userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.CATEGORY._],
				]);
				keyboard.push([
					MENU.MASTER_DATA.ACCOUNT.EDIT.NOTE._text + userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.NOTE._],
				]);
				keyboard.push([
					MENU.MASTER_DATA.ACCOUNT.EDIT.STREET._text + userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.STREET._],
					MENU.MASTER_DATA.ACCOUNT.EDIT.HOUSENUMBER._text +
						userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.HOUSENUMBER._],
				]);
				keyboard.push([
					MENU.MASTER_DATA.ACCOUNT.EDIT.POSTALCODE._text +
						userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.POSTALCODE._],
					MENU.MASTER_DATA.ACCOUNT.EDIT.CITY._text + userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.CITY._],
				]);
				keyboard.push([
					MENU.MASTER_DATA.ACCOUNT.EDIT.COUNTRYCODE._text +
						userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.COUNTRYCODE._],
					MENU.MASTER_DATA.ACCOUNT.EDIT.STATE._text + userCache[MENU.MASTER_DATA.ACCOUNT.EDIT.STATE._],
				]);

				keyboard.push([MENU.SPECIALS.ABORT, MENU.SPECIALS.SAVE]);

				break;

			case MENU.MASTER_DATA.ACCOUNT.EDIT.NAME._:
				text.push('Account Namen eingeben');
				keyboard.push([MENU.SPECIALS.BACK]);
				break;
			case MENU.MASTER_DATA.ACCOUNT.EDIT.CATEGORY._: {
				const arrCategories = await this.sql.getEnumValidTexts(user, MYSQL.ENUM.TYPES.ACCOUNTS.CATEGORY);
				text.push('Account Kategorie eingeben');
				for (const count in arrCategories) {
					keyboard.push([arrCategories[count]]);
				}
				keyboard.push([MENU.SPECIALS.BACK]);
				break;
			}
			case MENU.MASTER_DATA.ACCOUNT.EDIT.NOTE._:
				text.push('Account Notiz eingeben');
				keyboard.push([MENU.SPECIALS.BACK]);
				break;
			case MENU.MASTER_DATA.ACCOUNT.EDIT.STREET._:
				text.push('Account Strasse eingeben');
				keyboard.push([MENU.SPECIALS.BACK]);
				break;
			case MENU.MASTER_DATA.ACCOUNT.EDIT.HOUSENUMBER._:
				text.push('Account Hausnummer eingeben');
				keyboard.push([MENU.SPECIALS.BACK]);
				break;
			case MENU.MASTER_DATA.ACCOUNT.EDIT.POSTALCODE._:
				text.push('Account Postleitzahl eingeben');
				keyboard.push([MENU.SPECIALS.BACK]);
				break;
			case MENU.MASTER_DATA.ACCOUNT.EDIT.CITY._:
				text.push('Account Stadt eingeben');
				keyboard.push([MENU.SPECIALS.BACK]);
				break;
			case MENU.MASTER_DATA.ACCOUNT.EDIT.COUNTRYCODE._:
				text.push('Account Land eingeben');
				keyboard.push([MENU.SPECIALS.BACK]);
				break;
			case MENU.MASTER_DATA.ACCOUNT.EDIT.STATE._:
				text.push('Account Bundesland eingeben');
				keyboard.push([MENU.SPECIALS.BACK]);
				break;

			//#endregion

			//#endregion
			//#region FIREWOOD
			case MENU.FIREWOOD._:
				text.push(MENU.FIREWOOD._text);
				keyboard.push([MENU._text]);
				keyboard.push([MENU.FIREWOOD.STATUS._text]);
				keyboard.push([MENU.FIREWOOD.NEW._text]);
				keyboard.push([MENU.FIREWOOD.EDIT._text]);
				break;
			case MENU.FIREWOOD.NEW.NUMBER:
			case MENU.FIREWOOD.EDIT.NUMBER.CHANGE: {
				const result = await this.sql.getList(user, MYSQL.GET.FIREWOOD.USED_NUMBERS);
				const arrAnswers = [];
				let resultCount = 0;
				let answersCount = 0;
				let testedInt = 1;
				while (answersCount < 20) {
					//Generate 20 free numers, that are not active in use
					if (result[resultCount] != String(testedInt)) {
						arrAnswers[answersCount] = testedInt;
						answersCount++;
					} else if (result[resultCount] == String(testedInt) && result.length > resultCount + 1) {
						resultCount++;
					}
					testedInt++;
				}
				text.push('Welche Nummer wurde angebracht?');
				keyboard = generateKeyboard(arrAnswers, 3, MENU.SPECIALS.ABORT);
				break;
			}
			case MENU.FIREWOOD.EDIT.NUMBER._: {
				const result = await this.sql.getList(user, MYSQL.GET.FIREWOOD.USED_NUMBERS);
				text.push('Welche Nummer wurde angebracht?');
				keyboard = generateKeyboard(result, 3, MENU.SPECIALS.ABORT);
				break;
			}
			case MENU.FIREWOOD.EDIT._: {
				text.push('Holz Nr. ' + userCache[MENU.FIREWOOD.EDIT.NUMBER._] + ' bearbeiten');
				keyboard.push([
					MENU.FIREWOOD.EDIT.ID._text + userCache[MENU.FIREWOOD.EDIT.ID._],
					MENU.FIREWOOD.EDIT.NUMBER._text + userCache[MENU.FIREWOOD.EDIT.NUMBER.CHANGE],
					MENU.FIREWOOD.EDIT.TYPE._text + userCache[MENU.FIREWOOD.EDIT.TYPE._],
				]);
				keyboard.push([
					MENU.FIREWOOD.EDIT.AMOUNT_DETAILED._text +
						userCache[MENU.FIREWOOD.EDIT.AMOUNT_DETAILED._] +
						'[Ster]',
				]);
				keyboard.push([MENU.FIREWOOD.EDIT.HUMIDITY._text + userCache[MENU.FIREWOOD.EDIT.HUMIDITY._] + '%']);
				keyboard.push([MENU.FIREWOOD.EDIT.LOCATION._text + userCache[MENU.FIREWOOD.EDIT.LOCATION._]]);
				keyboard.push([MENU.FIREWOOD.EDIT.NOTES._text + userCache[MENU.FIREWOOD.EDIT.NOTES._]]);
				keyboard.push([MENU.FIREWOOD.EDIT.DELETE._text]);
				keyboard.push([MENU.SPECIALS.SAVE, MENU.SPECIALS.ABORT]);
				break;
			}
			case MENU.FIREWOOD.NEW.AMOUNT:
			case MENU.FIREWOOD.EDIT.AMOUNT:
				text.push('Menge in Ster');
				keyboard = generateNumberedChoiseKeyboard(0, 20, 1, '', '', 3, MENU.SPECIALS.BACK);
				break;
			case MENU.FIREWOOD.NEW.AMOUNT_DETAILED:
			case MENU.FIREWOOD.EDIT.AMOUNT_DETAILED._:
				text.push('Detaillierte Menge in Ster');
				keyboard = generateNumberedChoiseKeyboard(
					0,
					75,
					25,
					(userCache[MENU.FIREWOOD.NEW.AMOUNT] || userCache[MENU.FIREWOOD.EDIT.AMOUNT] || 0) + '.',
					'',
					2,
					MENU.SPECIALS.BACK,
				);
				break;
			case MENU.FIREWOOD.NEW.TYPE:
			case MENU.FIREWOOD.EDIT.TYPE._:
				text.push('Holzart');
				keyboard = generateKeyboard(
					await this.sql.getList(user, MYSQL.GET.FIREWOOD.VALID_TYPES),
					2,
					MENU.SPECIALS.BACK,
				);
				break;
			case MENU.FIREWOOD.NEW.HUMIDITY:
			case MENU.FIREWOOD.EDIT.HUMIDITY._:
				text.push('Feuchtigkeit in %');
				keyboard = generateNumberedChoiseKeyboard(5, 30, 1, '', '%', 5, MENU.SPECIALS.BACK);
				break;
			case MENU.FIREWOOD.NEW.DATE:
				text.push('Anlage / Änderungsdatum');
				keyboard = generateKeyboard(
					['heute', 'letzteWoche', 'letztenMonat', 'letztesJahr', MENU.SPECIALS.BACK],
					1,
				);
				break;
			case MENU.FIREWOOD.NEW.LOCATION:
			case MENU.FIREWOOD.EDIT.LOCATION._:
				text.push('Lagerort');
				keyboard = generateKeyboard(
					await this.sql.getList(user, MYSQL.GET.FIREWOOD.VALID_LOCATIONS),
					2,
					MENU.SPECIALS.BACK,
				);
				break;
			case MENU.FIREWOOD.NEW.NOTES:
			case MENU.FIREWOOD.EDIT.NOTES._:
				text.push('Notizen (optional)');
				keyboard = generateKeyboard([MENU.SPECIALS.SKIP, MENU.SPECIALS.BACK], 1);
				break;
			case MENU.FIREWOOD.NEW.REVIEW:
				text[0] = 'Zusammenfassung';
				text[1] = 'Nr.           : ' + userCache[MENU.FIREWOOD.NEW.NUMBER];
				text[2] = 'Menge    : ' + userCache[MENU.FIREWOOD.NEW.AMOUNT_DETAILED] + '[Ster]';
				text[3] = 'Art           : ' + userCache[MENU.FIREWOOD.NEW.TYPE];
				text[4] = 'Feuchte  : ' + userCache[MENU.FIREWOOD.NEW.HUMIDITY] + '%';
				text[5] = 'Lagerort : ' + userCache[MENU.FIREWOOD.NEW.LOCATION];
				text[6] = 'Erstellt    : ' + userCache[MENU.FIREWOOD.NEW.DATE];
				text[7] = 'Notiz       : ' + userCache[MENU.FIREWOOD.NEW.NOTES];
				keyboard = generateKeyboard([MENU.SPECIALS.SAVE, MENU.SPECIALS.BACK, MENU.SPECIALS.ABORT], 1);
				break;

			case MENU.FIREWOOD.EDIT.DELETE._:
				text[0] = 'Soll das Holz wirklich gelöscht werden?';
				text[1] = 'Nr.           : ' + userCache[MENU.FIREWOOD.EDIT.NUMBER._];
				text[2] = 'Menge    : ' + userCache[MENU.FIREWOOD.EDIT.AMOUNT_DETAILED._] + '[Ster]';
				text[3] = 'Art           : ' + userCache[MENU.FIREWOOD.EDIT.TYPE._];
				text[4] = 'Feuchte  : ' + userCache[MENU.FIREWOOD.EDIT.HUMIDITY._] + '%';
				text[5] = 'Lagerort : ' + userCache[MENU.FIREWOOD.EDIT.LOCATION._];
				text[6] = 'Erstellt    : ' + userCache[MENU.FIREWOOD.EDIT.DATE];
				text[7] = 'Notiz       : ' + userCache[MENU.FIREWOOD.EDIT.NOTES._];
				keyboard = generateKeyboard([MENU.SPECIALS.BACK, MENU.SPECIALS.ABORT, MENU.SPECIALS.DELETE], 1);

				break;

			//#endregion
			//#region MACHINES
			case MENU.MACHINES_CATEGORY._:
				text.push('Maschinen Gruppe');
				keyboard = generateKeyboard(await this.sql.getList(user, MYSQL.GET.MACHINES.CATEGORY), 1, [
					MENU.MACHINES_CATEGORY.EVALUATION._text,
					MENU.SPECIALS.MAIN_MENU,
				]);
				break;
			case MENU.MACHINES_CATEGORY.MACHINE._:
				text.push('Maschine');
				keyboard = generateKeyboard(
					await this.sql.getList(user, MYSQL.GET.MACHINES.MACHINES, userCache),
					1,
					MENU.SPECIALS.BACK,
				);
				break;
			case MENU.MACHINES_CATEGORY.MACHINE.ACTIONS_USE._: {
				const hourMeterOffset = await this.sql.getList(user, MYSQL.GET.MACHINES.HOUR_METER_OFFSET, userCache);

				if (hourMeterOffset > 0) {
					text.push(userCache[MENU.MACHINES_CATEGORY.MACHINE._] + ' - Wert des Stundenzählers eingeben');
					keyboard = generateKeyboard(
						[MENU.MACHINES_CATEGORY.MACHINE.HISTORY._text, MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE._text],
						1,
						[MENU.SPECIALS.BACK, MENU.SPECIALS.ABORT],
					);
				} else {
					text.push(userCache[MENU.MACHINES_CATEGORY.MACHINE._] + ' - Verwendung in Stunden');
					keyboard = generateNumberedChoiseKeyboard(0.5, 8, 0.5, '', '', 4, [
						MENU.MACHINES_CATEGORY.MACHINE.HISTORY._text,
						MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE._text,
						MENU.SPECIALS.BACK,
						MENU.SPECIALS.ABORT,
					]);
				}

				break;
			}
			case MENU.MACHINES_CATEGORY.MACHINE.HISTORY._:
				this.sendTextToUser(user, await this.sql.getList(user, MYSQL.GET.MACHINES.HISTORY, userCache));
				text.push(userCache[MENU.MACHINES_CATEGORY.MACHINE._] + ' - Historie');
				keyboard = generateKeyboard([MENU.SPECIALS.BACK], 1);
				break;
			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE._: {
				const keyboardOptions = [];
				if (userCache[MENU.ADMIN._]) {
					keyboardOptions.push(MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE._textNew);
				}
				keyboardOptions.push(MENU.SPECIALS.BACK);
				keyboardOptions.push(MENU.SPECIALS.ABORT);

				text.push(userCache[MENU.MACHINES_CATEGORY.MACHINE._] + ' - Wartung durchführen:');
				keyboard = generateKeyboard(
					await this.sql.getList(user, MYSQL.GET.MACHINES.MAINTENANCE.MAINTENANCE, userCache),
					1,
					keyboardOptions,
				);
				break;
			}

			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID._: {
				const keyboardOptions = [];
				if (userCache[MENU.ADMIN._]) {
					keyboardOptions.push(MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT._text);
				}
				keyboardOptions.push(MENU.SPECIALS.SAVE);
				keyboardOptions.push(MENU.SPECIALS.BACK);

				text.push(userCache[MENU.MACHINES_CATEGORY.MACHINE._] + ':');
				text.push(userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE._]);
				text.push(await this.sql.getList(user, MYSQL.GET.MACHINES.MAINTENANCE.DESCRIPTION, userCache));
				keyboard = generateKeyboard(
					await this.getFiles(
						user,
						FOLDER.MACHINES.MAINTENANCE + userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID._],
					),
					1,
					keyboardOptions,
				);
				break;
			}
			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.NOTE._: {
				text.push(
					userCache[MENU.MACHINES_CATEGORY.MACHINE._] +
						' - ' +
						userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE._],
				);
				text.push('Notiz hinzufügen und speichern');
				keyboard = generateKeyboard([MENU.SPECIALS.SAVE, MENU.SPECIALS.BACK], 1);

				break;
			}
			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.DONE._: {
				if (await this.sql.set(user, MYSQL.SET.MACHINES.MAINTENANCE.DONE, userCache)) {
					text.push(userCache[MENU.MACHINES_CATEGORY.MACHINE._] + ':');
					text.push(userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE._]);
					text.push('wurde durchgeführt');
				} else text.push('Fehler beim Erstellen der Wartung!!');
				keyboard = generateKeyboard([MENU.SPECIALS.BACK], 1);
				break;
			}
			//#region Edit Maintenance
			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT._: {
				userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.FILE_COUNT._] = await this.getFileCount(
					//handled here and not in prepareRequest, because there is also a link from File dialog
					user,
					FOLDER.MACHINES.MAINTENANCE + userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID._],
				);

				text.push(
					'Wartung: "' +
						userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.TITLE._] +
						'" bearbeiten',
				);
				keyboard.push([
					MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.TITLE._text +
						userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.TITLE._],
				]);
				keyboard.push([
					MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.DESCRIPTION._text +
						userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.DESCRIPTION._].substring(0, 20) +
						' ...',
				]);
				keyboard.push([
					MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.INTERVAL_HOUR._text +
						userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.INTERVAL_HOUR._],
				]);
				keyboard.push([
					MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.INTERVAL_MONTH._text +
						userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.INTERVAL_MONTH._],
				]);
				let activ = 'nein';
				if (userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.ACTIV._]) {
					activ = 'ja';
				}
				keyboard.push([MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.ACTIV._text + activ]);

				keyboard.push([
					MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.FILE_COUNT._text +
						userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.FILE_COUNT._],
				]);
				keyboard.push([MENU.SPECIALS.SAVE, MENU.SPECIALS.ABORT]);
				break;
			}
			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.TITLE._:
				text.push('Titel bearbeiten - original:');
				text.push(userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.TITLE._]);
				keyboard = generateKeyboard([MENU.SPECIALS.BACK], 1);
				break;
			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.DESCRIPTION._:
				text.push('Beschreibung bearbeiten - original:');
				text.push(userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.DESCRIPTION._]);
				keyboard = generateKeyboard([MENU.SPECIALS.BACK], 1);
				break;
			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.INTERVAL_MONTH._:
				text.push(
					'Interval Monate bearbeiten - original:' +
						userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.TITLE._],
				);
				keyboard = generateNumberedChoiseKeyboard(1, 48, 1, '', '', 6, [MENU.SPECIALS.BACK]);
				break;
			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.INTERVAL_HOUR._:
				text.push(
					'Interval Betriebsstunden bearbeiten - original:' +
						userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.TITLE._],
				);
				keyboard = generateNumberedChoiseKeyboard(1, 48, 1, '', '', 6, [MENU.SPECIALS.BACK]);
				break;
			//#endregion
			//#endregion
			default:
				text.push('sendMenuToUser: menu: "' + JSON.stringify(menu) + '" is not defined');
				keyboard = generateKeyboard([MENU.SPECIALS.BACK, MENU.SPECIALS.ABORT, MENU._text]);
				this.log.error(String(text));
		}
		this.sendKeyboardToUser(user, text, keyboard);
	}

	//-------------------------------------

	async validateUserInput(user, keyboard, command, userCache) {
		this.log.debug('validateUserInput: ' + keyboard + '---' + command);
		if (!this.sql) {
			return;
		}
		switch (keyboard) {
			case MENU.FIREWOOD.NEW.NUMBER:
			case MENU.FIREWOOD.EDIT.NUMBER.CHANGE: {
				if (isInt(command)) {
					const usedNumbers = await this.sql.getList(user, MYSQL.GET.FIREWOOD.USED_NUMBERS);
					if (!usedNumbers.includes(command)) {
						return command;
					}
				}
				return '!Ungültige Nummer: "' + command + '" - Wird die Nummer bereits verwendet?';
			}
			case MENU.FIREWOOD.EDIT.NUMBER._: {
				if (isInt(command)) {
					const usedNumbers = await this.sql.getList(user, MYSQL.GET.FIREWOOD.USED_NUMBERS);
					if (usedNumbers.includes(command)) {
						return command;
					}
				}
				return '!Ungültige Nummer: "' + command + '" - Existiert die Nummer?';
			}

			case MENU.DIALOG.DOCREC._: //Always valid (Menu navigation)
			case MENU.FIREWOOD.EDIT._:
			case MENU.MACHINES_CATEGORY.MACHINE.HISTORY._:
			case MENU.MASTER_DATA._:
				return command;

			case MENU.MASTER_DATA.ACCOUNT.EDIT.NAME._:
			case MENU.MASTER_DATA.ACCOUNT.EDIT.NOTE._:
			case MENU.MASTER_DATA.ACCOUNT.EDIT.POSTALCODE._:
			case MENU.MASTER_DATA.ACCOUNT.EDIT.CITY._:
			case MENU.MASTER_DATA.ACCOUNT.EDIT.STREET._:
			case MENU.MASTER_DATA.ACCOUNT.EDIT.HOUSENUMBER._:
			case MENU.MASTER_DATA.ACCOUNT.EDIT.COUNTRYCODE._:
			case MENU.MASTER_DATA.ACCOUNT.EDIT.STATE._:
			case MENU.DIALOG.DOCREC.FILE_NOTE._: //Text
			case MENU.DIALOG.FILE.ADD_FILE.NAME._:
			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.TITLE._:
			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.DESCRIPTION._:
			case MENU.FIREWOOD.NEW.NOTES:
			case MENU.FIREWOOD.EDIT.NOTES._:
			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.NOTE._:
				if (command == MENU.SPECIALS.SKIP) {
					return '-';
				} else if (command == MENU.SPECIALS.SAVE) {
					return '-';
				}
				return command;

			case MENU.FIREWOOD.NEW.AMOUNT: //Number
			case MENU.FIREWOOD.EDIT.AMOUNT:
			case MENU.FIREWOOD.NEW.HUMIDITY:
			case MENU.FIREWOOD.EDIT.HUMIDITY._:
			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.INTERVAL_MONTH._:
			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.INTERVAL_HOUR._:
				if (!isInt(parseInt(command))) {
					return '!Ungültige Nummer: "' + command + '" - Es wird eine Zahl erwartet';
				}
				return String(parseInt(command));

			case MENU.FIREWOOD.NEW.AMOUNT_DETAILED: //Float
			case MENU.FIREWOOD.EDIT.AMOUNT_DETAILED._:
			case MENU.MACHINES_CATEGORY.MACHINE.ACTIONS_USE._:
				if (!isFloat(parseFloat(command))) {
					return '!Ungültige Nummer: "' + command + '" - Es wird eine Gleitkommazahl erwartet';
				}
				return String(parseFloat(command));

			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.ACTIV._: //bool (0 / 1)
				if (userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID.EDIT.ACTIV._] == 0) {
					return 1;
				} else return 0;

			case MENU.FIREWOOD.NEW.TYPE:
			case MENU.FIREWOOD.EDIT.TYPE._: {
				const validTypes = await this.sql.getList(user, MYSQL.GET.FIREWOOD.VALID_TYPES);

				if (validTypes.includes(command)) {
					return command;
				}
				return '!Ungültiger Typ: "' + command + '" - Bitte eine vorgeschlagenen Typ verwenden';
			}

			case MENU.MASTER_DATA.ACCOUNT.EDIT.CATEGORY._: {
				const validTypes = await this.sql.getEnumValidTexts(user, MYSQL.ENUM.TYPES.ACCOUNTS.CATEGORY);
				if (validTypes.includes(command)) {
					return command;
				}
				return '!Ungültige Kategorie: "' + command + '" - Bitte eine vorgeschlagene Kategorie verwenden';
			}

			case MENU.DIALOG.DOCREC.CATEGORY._: {
				const validCategories = await this.sql.getEnumValidTexts(
					user,
					MYSQL.ENUM.TYPES.RECIEPT.MAPPING.ENTITY_TYPE,
				);
				if (validCategories.includes(command) || MENU.DIALOG.DOCREC.CATEGORY.NO_CATEGORY.includes(command)) {
					return command;
				}
				return '!Ungültige Kategorie: "' + command + '" - Bitte eine vorgeschlagene Kategorie verwenden';
			}

			case MENU.FIREWOOD.NEW.DATE:
			case MENU.FIREWOOD.EDIT.DATE:
				return command; //Is Date function implementieren!!!
			case MENU.FIREWOOD.NEW.LOCATION:
			case MENU.FIREWOOD.EDIT.LOCATION._: {
				const validLocations = await this.sql.getList(user, MYSQL.GET.FIREWOOD.VALID_LOCATIONS);
				if (validLocations.includes(command)) {
					return command;
				}
				return '!Ungültiger Typ: "' + command + '" - Bitte eine vorgeschlagenen Typ verwenden';
			}

			case MENU.MACHINES_CATEGORY._: {
				const validCategory = await this.sql.getList(user, MYSQL.GET.MACHINES.CATEGORY);
				if (validCategory.includes(command)) {
					return command;
				}
				return '!Ungültige Kategorie: "' + command + '" - Bitte eine vorgeschlagene Kategorie verwenden';
			}
			case MENU.MACHINES_CATEGORY.MACHINE._: {
				const validMachine = await this.sql.getList(user, MYSQL.GET.MACHINES.MACHINES, userCache);
				if (validMachine.includes(command)) {
					return command;
				}
				return '!Ungültige Maschine: "' + command + '" - Bitte eine vorgeschlagene Maschine verwenden';
			}
			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE._: {
				const returnCommand = command.substring(command.search('>') + 1).trimStart();
				const validMaintenance = await this.sql.getList(
					user,
					MYSQL.GET.MACHINES.MAINTENANCE.MAINTENANCE,
					userCache,
				);
				if (validMaintenance.includes(command)) {
					return returnCommand;
				}
				return '!Ungültige Wartung: "' + returnCommand + '" - Bitte eine vorgeschlagene Wartung verwenden';
			}

			case MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID._: {
				const pathFile =
					this.config.database.filepath +
					FOLDER.MACHINES.MAINTENANCE +
					userCache[MENU.MACHINES_CATEGORY.MACHINE.MAINTENACE.ID._] +
					'/' +
					command;
				if (fs.existsSync(pathFile)) {
					return pathFile;
				}
				return '!Datei existiert nicht: "' + pathFile + '"';
			}

			case MENU.DIALOG.DOCREC.FILE._:
			case MENU.DIALOG.FILE.ADD_FILE._: {
				if (fs.existsSync(command)) {
					return command;
				}
				return '!Datei konnte nicht empfangen werden - Datei existiert nicht: "' + command + '"';
			}
			case MENU.DIALOG.FILE._: {
				const files = await this.getFiles(user, userCache[MENU.DIALOG.FILE.FILE_PATH]);
				for (const count in files) {
					if (files[count] == command) {
						return command;
					}
				}
				if (command == MENU.SPECIALS.ABORT || command == MENU.SPECIALS.BACK) {
					return command;
				}
				return '!Ungültige Datei: "' + command + '" ausgewählt - Bitte eine vorgeschlagene Datei auswählen';
			}

			case MENU.DIALOG.DOCREC.TYPE._: {
				switch (command) {
					case MENU.DIALOG.DOCREC.TYPE.RECEIPT:
						return command;
				}
				return '!Ungültiger Typ: "' + command + '" ausgewählt - Bitte einen vorgeschlagenen Typen auswählen';
			}

			default:
				return (
					'!validateUserInput: Keyboard "' +
					keyboard +
					'" is not defined\r\n\r\nEnter "' +
					MENU._escape +
					'" to go to the main menu'
				);
		}
	}