/// <reference path="../definitions.d.ts" />
// @ts-check
// Global Script
// Supported Events trigger for every character/item, use with care
const questSystemEnabled = GetServerSetting( "QuestSystemEnabled" );
const loginQuestEnabled = GetServerSetting( "LoginQuestEnabled" );

// 0x4000-0x7FFF: classic tracking; 0x8000-0xBFFF: classic polymorph.
function onScrollingGumpPress( socket, menuId, button )
{
	if( menuId >= 0x4000 && menuId <= 0x7FFF )
	{
		TriggerEvent( 821, "OnClassicTrackingChoice", socket, menuId, button );
		return false;
	}
	if( menuId >= 0x8000 && menuId <= 0xBFFF )
	{
		TriggerEvent( 656, "OnClassicPolymorphChoice", socket, menuId, button );
		return false;
	}
	return true;
}

/** @type { ( sockPlayer: Socket, pPlayer: Character ) => boolean } */
function onLogin( socket, pChar )
{
	const coreShardEra = EraStringToNum( GetServerSetting( "CoreShardEra" ));
	const youngPlayerSystem = GetServerSetting( "YoungPlayerSystem" );
	TriggerEvent(7508,"RefreshTitle",pChar);
	TriggerEvent( 7510, "GuildLogin", pChar );
	TriggerEvent( 7511, "FactionLogin", pChar );

	// Display Admin Welcome Gump for characters on admin account, until a choice has been made
	if( pChar.accountNum == 0 )
	{
		// Check if startupChoice has been saved in shared folder
		var seenWelcome = CheckCustomGlobalData( "welcomeGumpChoiceMade.jsdata", "seenWelcome" );
		if( !seenWelcome )
		{
			// Admin has either not seen or reacted to welcome gump yet
			TriggerEvent( 1, "DisplayAdminWelcomeGump", socket, pChar );
		}
	}

	// If it's first time player logs in with this character since server startup,
	// or in at least 6 hours, give them a small boost to hunger level to avoid
	// instant starving/hunger on login
	let currentClock = GetCurrentClock();
	if( pChar.hunger == 0 )
	{
		let oldLoginTime = pChar.GetTempTag( "loginTime" );
		if( oldLoginTime == 0 || ( currentClock / 1000 / 60 ) - oldLoginTime > 360 )
		{
			pChar.hunger = 1;
		}
	}

	// Store login timestamp (in minutes) in temp tag
	var loginTime = Math.round( currentClock / 1000 / 60 );
	pChar.SetTempTag( "loginTime", loginTime );

	// Attach OnFacetChange to characters logging into the shard
	if( !pChar.HasScriptTrigger( 2508 ))
	{
		pChar.AddScriptTrigger( 2508 );
	}

	if( youngPlayerSystem && pChar.account.isYoung )
	{
		// Attach "Young" player script, if the account is young and does not have script
		if( !pChar.HasScriptTrigger( 8001 ))
		{
			pChar.AddScriptTrigger( 8001 );
		}

		// Check if "Young" player still meets requirement for being considered young
		TriggerEvent( 8001, "CheckYoungStatus", socket, pChar, true );
	}
	else if( !youngPlayerSystem )
	{
		// Remove young player script if system is inactive
		pChar.RemoveScriptTrigger( 8001 );
	}

	if( coreShardEra >= EraStringToNum( "aos" ) && ( !pChar.npc && !pChar.HasScriptTrigger( 7001 )))// Attach the special moves Book
	{
		pChar.AddScriptTrigger( 7001 );
	}

    else if( coreShardEra < EraStringToNum( "aos" ) && pChar.HasScriptTrigger( 7001 ))
    {
        TriggerEvent( 2206, "ClearSpecialMove", pChar, 0 );
        pChar.RemoveScriptTrigger( 7001 );
    }

	// Re-adds Buff for disguise kit if player still has time left.
	var disguiseKitTime = pChar.GetJSTimer( 1, 5023 );
	if( disguiseKitTime > 0 )
	{
		var currentTime = GetCurrentClock();
		var timeLeft = Math.round(( disguiseKitTime - currentTime ) / 1000 );
		TriggerEvent( 2204, "RemoveBuff", pChar, 1033 );
		TriggerEvent( 2204, "AddBuff", pChar, 1033, 1075821, 1075820, timeLeft, "" );
	}

	// Attach OnQuest Toggle
	if( questSystemEnabled && !pChar.HasScriptTrigger( 5805 ) )
	{
		pChar.AddScriptTrigger( 5805 );
	}

	// Repair and validate active quests on login
	if( questSystemEnabled )
	{
		TriggerEvent( 5800, "ValidateTimedQuestsOnLogin", pChar );
		TriggerEvent( 5800, "RestoreQuestPlayerTriggersOnLogin", pChar );
		TriggerEvent( 5800, "QueueClassicQuestRegionCheck", pChar );
		TriggerEvent( 5800, "ValidateEscortQuestsOnLogin", pChar );
		TriggerEvent( 5800, "ValidateGuidedWalkQuestsOnLogin", pChar );
		TriggerEvent( 5800, "ValidateRaceQuestsOnLogin", pChar );
	}

	if( questSystemEnabled && loginQuestEnabled )
	{
		// Show the login quest gump
		TriggerEvent( 5813, "LoginQuest", pChar );
	}

	// Notify players of available veteran rewards on login.
	TriggerEvent( 7602, "HandleVetRewardLogin", socket, pChar );
	TriggerEvent( 7701, "NotifyLaunchGift", pChar );
	TriggerEvent( 7704, "HandleAnniversaryLogin", pChar );
	TriggerEvent( 8036, "ShowTownNewsGreeting", pChar );
	TriggerEvent( 8035, "PrunePublicPostWarnings", pChar );
	TriggerEvent( 8022, "Humility_OnLogin", pChar );
	TriggerEvent( 8030, "ClearProtection", pChar );
	TriggerEvent( 8031, "ClearHonor", pChar, true );
	if( TriggerEvent( 8020, "Virtue_Enabled", 0 ) )
	{
		if( !pChar.HasScriptTrigger( 8024 )) pChar.AddScriptTrigger( 8024 );
	}
	else if( pChar.HasScriptTrigger( 8024 )) pChar.RemoveScriptTrigger( 8024 );
	if( TriggerEvent( 8020, "Virtue_Enabled", 1 )) TriggerEvent( 8025, "Sacrifice_CheckAtrophy", pChar );
	if( TriggerEvent( 8020, "Virtue_Enabled", 2 )) TriggerEvent( 8026, "Compassion_CheckAtrophy", pChar );
	TriggerEvent( 8020, "Virtue_WeeklyDecay", pChar, 4, 250 );
	TriggerEvent( 8020, "Virtue_WeeklyDecay", pChar, 6, 950 );
	if( TriggerEvent( 8020, "Virtue_Enabled", 5 ) && !pChar.HasScriptTrigger( 8031 )) pChar.AddScriptTrigger( 8031 );
	if( coreShardEra >= EraStringToNum( "aos" ) && ValidateObject( pChar.multi ))
		TriggerEvent( 15010, "NotifyStoredVendors", pChar, pChar.multi );
}

/** @type { ( sockPlayer: Socket, pPlayer: Character ) => boolean } */
function onLogout( pSock, pChar )
{
	TriggerEvent( 821, "CancelTracking", pChar.serial );
	TriggerEvent( 7510, "GuildLogout", pChar );
	TriggerEvent( 7511, "FactionLogout", pChar );
	TriggerEvent( 656, "ClearPolymorphMenu", pChar );
	TriggerEvent( 8022, "Humility_OnLogin", pChar );
	TriggerEvent( 8030, "ClearProtection", pChar );
	TriggerEvent( 8031, "ClearHonor", pChar, true );
	var minSinceLogin = Math.round( GetCurrentClock() / 1000 / 60 ) - parseInt( pChar.GetTempTag( "loginTime" ));
	pChar.playTime += minSinceLogin;
	pChar.account.totalPlayTime += minSinceLogin;

	//Used to remove the candy timer in items/candy.js
	pChar.KillJSTimer( 0, 5601 );
	pChar.SetTempTag( "toothach", null );
	pChar.SetTempTag( "Acidity", null );

	//Treasure Hunting Kill Event.
	var dirtItem = CalcItemFromSer( parseInt( pChar.GetTempTag( "dirtMadeSer" )));
	if( ValidateObject( dirtItem ))
	{
		TriggerEvent( 5405, "KillTreasureEvent", dirtItem, pChar );
		return;
	}
}

/** @type { ( thingCreated: BaseObject, thingType: 0 | 1 ) => void } */
function onCreatePlayer( pChar )
{
	const coreShardEra = EraStringToNum( GetServerSetting( "CoreShardEra" ));
	const youngPlayerSystem = GetServerSetting( "YoungPlayerSystem" );

	// If player character is created on a Young account, give them Young-specific items
	if( youngPlayerSystem && pChar.account.isYoung )
	{
		// Attach "Young" player script, if the account is young and does not have script
		if( !pChar.HasScriptTrigger( 8001 ))
		{
			pChar.AddScriptTrigger( 8001 );
		}

		TriggerEvent( 8001, "GiveYoungPlayerItems", pChar.socket, pChar );
	}

	//Attach the special moves Book
	if( coreShardEra >= EraStringToNum( "aos" ) && ( !pChar.npc && !pChar.HasScriptTrigger( 7001 )))
	{
		pChar.AddScriptTrigger( 7001 );
	}
}

// Generic global-script function to look up data in /shared/jsWorldData/ folder
function CheckCustomGlobalData( fileName, dataToCheck )
{
	var rValue = false;
	var mFile = new UOXCFile();

	mFile.Open( fileName, "r", "jsWorldData" );
	if( mFile && mFile.Length() >= 0 )
	{
		// Read until we reach end of the file
		while( !mFile.EOF() )
		{
			// Read a line of text from the file
			var line = mFile.ReadUntil( "\n" );
			if( line.length <= 1 || line == "" )
				continue;

			var splitString = line.split( "=" );
			if( splitString[0] && splitString[0].toLowerCase() == dataToCheck.toLowerCase() )
			{
				if( splitString[1] )
				{
					// Return value
					rValue = splitString[1];
				}
			}
		}

		// Close file and free up memory allocated by file object
		mFile.Close();

		// Free memory allocated by file object
		mFile.Free();
	}

	return rValue;
}

// Fetch corpsedecaytimer from uox.ini
const corpseDecayTimer = GetServerSetting( "CORPSEDECAYTIMER" );
const playerCorpseIDs = [ 0x0190, 0x0191, 0x025D, 0x025E, 0x029A, 0x029B ];
// Handle turning player corpses into bones
/** @type { ( decaying: Item ) => boolean } */
function onDecay( iDecaying )
{
	// If not a corpse, or if corpse has no owner (i.e. NPC corpse), allow code to decay item like normal
	if( !iDecaying.corpse || !ValidateObject( iDecaying.owner ))
		return true;

	if( iDecaying.id == 0x2006 && ( playerCorpseIDs.indexOf( iDecaying.amount ) > -1 || TriggerEvent( 8039, "IsPlayableBody", iDecaying.amount ) == true )) // character IDs are stored on corpses in amount property!
	{
		// We have a player corpse on our hands! Turn it into bones, and reset decay timer
		iDecaying.decaytime = corpseDecayTimer;

		// Add appropriate bones based on the direction the corpse lies in
		switch( iDecaying.dir )
		{
			case 4: 	// North, on back
			case 128: 	// North, on belly
				iDecaying.id = 0x0ecd;
				break;
			case 5: 	// North-East, on back
			case 129: 	// North-East, on belly
				iDecaying.id = 0x0ecf;
				break;
			case 6: 	// East, on back
			case 130: 	// East, on belly
				iDecaying.id = 0x0ecb;
				break;
			case 7: 	// South-East, on back
			case 131: 	// South-East, on belly
				iDecaying.id = 0x0ece;
				break;
			case 8: 	// South, on back
			case 132: 	// South, on belly
				iDecaying.id = 0x0eca;
				break;
			case 1: 	// South-West, on back
			case 133: 	// South-West, on belly
				iDecaying.id = 0x0ed0;
				break;
			case 2: 	// West, on back
			case 134: 	// West, on belly
				iDecaying.id = 0x0ecc;
				break;
			case 3: 	// North-West, on back
			case 135: 	// North-west on belly
				iDecaying.id = 0x0ece;
				break;
			default:
				break;
		}
		return false;
	}
	return true;
}

// Override the hard-coded help menu and display a JS based one
/** @type { ( mChar: Character ) => boolean } */
function onHelpButton( pChar )
{
	TriggerEvent( 2, "DisplayHelpMenu", pChar );
	return false;
}

function onStoreButton( pChar )
{
	TriggerEvent( 7711, "OpenStore", pChar );
	return false;
}

// Override hard-coded snooping request and go with scripted one
/** @type { ( snooped: Character, pack: Item, snooper: Character ) => boolean } */
function onSnoopAttempt( snoopTarget, targCont, pUser )
{
	return TriggerEvent( 4055, "SnoopAttempt", snoopTarget, targCont, pUser );
}

// Look for Gem of Salvation in player's backpack to give them chance to resurrect
/** @type { ( pDead: Character, iCorpse: Item ) => boolean } */
function onDeath( pDead, iCorpse )
{
	if( ValidateObject(pDead) )
	{
		pDead.SetTempTag("SpiritualityPool",null);
		pDead.SetTempTag("SpiritualityReduction",null);
		if(!pDead.npc)
		{
			TriggerEvent( 821, "CancelTracking", pDead.serial );
			TriggerEvent( 7511, "ReleaseCarriedSigil", pDead );
			TriggerEvent( 656, "ClearPolymorphMenu", pDead );
			TriggerEvent(8025,"Sacrifice_RecordCorpse",pDead,iCorpse);
			TriggerEvent(8031,"ClearHonor",pDead,true);
		}
	}
	if( !ValidateObject( pDead ) || pDead.npc || !pDead.online )
		return false;

	return TriggerEvent( 5045, "onDeath", pDead, iCorpse );
}

// Triggers based on bandage macro in client
/** @type { ( mSock: Socket, targChar: Character, bandageItem: Item ) => boolean } */
function onUseBandageMacro( pSock, targChar, bandageItem )
{
	if( pSock != null && ValidateObject( targChar ) && ValidateObject( bandageItem ) && bandageItem.amount >= 1 )
	{
		var pUser = pSock.currentChar;
		if( ValidateObject( pUser ))
		{
			TriggerEvent( 4000, "onUseCheckedTriggered", pUser, targChar, bandageItem );
		}
	}
	return true;
}

function onVirtueGumpPress( pUser, tChar, buttonID )
{
	if( !TriggerEvent( 8020, "Virtue_SystemEnabled" ) || !ValidateObject( pUser ) || !ValidateObject( tChar ) || tChar.npc ) return false;
	if( tChar.serial != pUser.serial && ( !pUser.InRange( tChar, 18 ) || !pUser.CanSee( tChar ))) return false;
	TriggerEvent( 8021, "VirtueGump", pUser, tChar );
	return true;
}

/** @type { ( mChar: Character ) => boolean } */
function onQuestGump( pUser ) 
{
	if( questSystemEnabled )
	{
		if( ValidateObject( pUser ) && !pUser.dead )
		{
			TriggerEvent( 5803, "QuestMenu", pUser );
		}
		else
		{
			pUser.SysMessage( "Something is wrong, pUser is not valid or is dead." );
		}
	}
}

// Fetch and return paperdoll profile data from specified character
/** @type { ( socket: Socket, profileOwnerChar: Character ) => string } */
function onProfileRequest( socket, profileOwnerChar )
{
	let profileText = "";

	// Create a new file object
	var mFile = new UOXCFile();
	var fileName = "profile_" + ( profileOwnerChar.serial ).toString() + ".jsdata";

	// Open file for reading in "/shared/profiles/" subfolder
	mFile.Open( fileName, "r", "profiles" );
	if( mFile && mFile.Length() >= 0 )
	{
		// Read until we reach the end of the file
		while( !mFile.EOF() )
		{
			// Read a line of text from the file
			var line = mFile.ReadUntil( "\n" );
			profileText += line + "\n";
		}

		mFile.Close();
		mFile.Free();
	}

	profileText = profileText.trim();
	if( profileText == "" )
	{
		return "[empty profile]";
	}

	return profileText;
}

// Update paperdoll profile data for current character
/** @type { ( socket: Socket, updatedProfileText: string ) => boolean } */
function onProfileUpdate( socket, updatedProfileText )
{
	var mFile = new UOXCFile();
	var fileName = "profile_" + ( socket.currentChar.serial ).toString() + ".jsdata";

	mFile.Open( fileName, "w", "profiles" ); // Open file for (over)writing
	if( mFile != null )
	{
		if( updatedProfileText.trim() === "" )
		{
			socket.SysMessage( "Profile cleared." );
		}
		else
		{
			mFile.Write( updatedProfileText );
			socket.SysMessage( "Profile updated." );
		}

		mFile.Close();
		mFile.Free();
		return true;
	}

	return false;
}

// Assemble all scripted self entries into one standard context packet.
// Native entries (paperdoll, backpack, insurance, etc.) remain intact.
function onContextMenuRequest( socket, targObj )
{
    if( !socket || !ValidateObject( socket.currentChar ) || targObj != socket.currentChar )
        return true;
    const entries = [];
    if( EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "aos" ) &&
        TriggerEvent( 15010, "StoredVendorMenuAvailable", socket, targObj ))
        entries.push( 0x6204, 6204 );
    const titleCliloc = TriggerEvent( 7508, "ChampionTitleContextCliloc", socket.currentChar );
    if( titleCliloc == 6210 ) entries.push( 0x6222, 6210 );
    else if( titleCliloc == 6229 ) entries.push( 0x6223, 6229 );
    return entries.length == 0 || !socket.SendSelfContextMenuEntry( ...entries );
}

function onContextMenuSelect( socket, targObj, popupEntry )
{
    if( popupEntry == 0x6222 || popupEntry == 0x6223 )
    {
        TriggerEvent( 7508, "ChampionTitleContextSelect", socket, targObj, popupEntry );
        return false;
    }
    if( popupEntry == 0x6220 || popupEntry == 0x6221 )
    {
        TriggerEvent( 8003, "InsuranceContextMenu", socket, targObj, popupEntry );
        return false;
    }
    if( EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "aos" ) &&
        TriggerEvent( 15010, "SelectGetVendorMenu", socket, targObj, popupEntry ))
        return false;
    return true;
}

// Native message-board escorts, independent of the scripted quest system.
function onEscortComplete( player, escort, newHaven )
{
	TriggerEvent( 8026, "Compassion_AwardEscort", player, !!escort.GetTag( "CompassionPrisoner" ), newHaven || !!escort.GetTag( "CompassionNoGain" ));
}

function onDamageApplied( attacker, victim, amount )
{
	TriggerEvent( 8031, "RecordDamage", attacker, victim, amount );
	if( victim.GetTag("championSpawnID") ) TriggerEvent(7501,"RecordChampionDamage",attacker,victim,amount);
	if( victim.GetTag("HarrowerController") ) TriggerEvent(7506,"RecordEncounterDamage",attacker,victim,amount);
	if( victim.GetTag("DungeonEncounterController") ) TriggerEvent(7514,"RecordDungeonDamage",attacker,victim,amount);
}
function onHealApplied( healer, patient, amount )
{
	TriggerEvent( 8032, "AwardHealing", healer, patient, amount );
}
function onKill( attacker, victim )
{
	TriggerEvent( 7510, "GuildKill", attacker, victim );
	TriggerEvent( 7511, "FactionKill", attacker, victim );
	TriggerEvent( 8031, "FinishHonor", victim );
	TriggerEvent( 8030, "AwardJustice", attacker, victim );
	return true;
}

function onGuildButton( pChar )
{
	TriggerEvent( 7510, "OpenGuildMenu", pChar );
	return true;
}

function onTalk( pChar, speech, speechType )
{
	return TriggerEvent( 7510, "GuildSpeech", pChar, speech, speechType );
}

// Called only after a successful world-save commit on the running game shard.
function onWorldSave()
{
	TriggerEvent( 7511, "FactionWorldSave" );
	if(TriggerEvent(8020,"Virtue_Enabled",7))
		TriggerEvent(8033,"RefreshHonestyWorld");
}
