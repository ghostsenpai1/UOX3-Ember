/// <reference path="../../definitions.d.ts" />
// Classic faction warfare. All rules and persistent faction records are managed here.
// factionID and factionData are saved object properties supplied by the engine.

const factionScript = 7511;
const factionConfig =
{
	leaveDelay: 3 * 24 * 60 * 60 * 1000,
	killCooldown: 3 * 60 * 60 * 1000,
	silverPerPoint: 40,
	monsterSilver: 10,
	stealingRequired: 800,
	carryDuration: 60 * 60 * 1000,
	classicCorruptionDuration: 24 * 60 * 60 * 1000,
	modernCorruptionDuration: 10 * 60 * 60 * 1000,
	townProtection: 3 * 24 * 60 * 60 * 1000,
	electionDuration: 7 * 24 * 60 * 60 * 1000,
	campaignDuration: 24 * 60 * 60 * 1000,
	votingDuration: 24 * 60 * 60 * 1000,
	candidateRank: 6,
	rankThresholds: [ 0, 2, 5, 10, 20, 35, 55, 80, 120, 200 ],
	tickInterval: 30000,
	townIncome: 10000,
	maxTownTreasury: 100000000,
	taxDelay: 12 * 60 * 60 * 1000,
	maxGuards: 6,
	maxVendors: 6,
	guardHirePrice: 5000,
	guardUpkeep: 1000,
	vendorHirePrice: 3000,
	vendorUpkeep: 500,
	imbueDuration: 21 * 24 * 60 * 60 * 1000,
	skillLossPercent: 33,
	skillLossDuration: 20 * 60,
	trapPrice: 500,
	trapDuration: 24 * 60 * 60 * 1000,
	trapArmingDelay: 5000,
	maxTraps: 10
};

const factionDefinitions =
[
	{ id: 1, name: "True Britannians", hue: 0x0003, secondaryHue: 0x0481, monster: "silverserpent" },
	{ id: 2, name: "Council of Mages", hue: 0x0055, secondaryHue: 0x0481, monster: "wisp" },
	{ id: 3, name: "Minax", hue: 0x0021, secondaryHue: 0x0026, monster: "ogrelord" },
	{ id: 4, name: "Shadowlords", hue: 0x0455, secondaryHue: 0x0481, monster: "daemon" }
];

const factionTowns = [ "Britain", "Magincia", "Minoc", "Moonglow", "Skara Brae", "Trinsic", "Vesper", "Yew" ];
let factionStones = new Map();
let townStones = new Map();
let factionStonesLoaded = false;
let factionMenus = new Map();
let factionCleanupCompleted = false;
let factionCleanupObjects = null;

// A disabled or era-incompatible system resets faction membership on world load.
// Guild membership, guild diplomacy, and treasury balances are retained.
function FactionsEnabled()
{
	if( !GetServerSetting( "FactionSystemEnabled" ))
	{
		return false;
	}
	const shardEra = EraStringToNum( GetServerSetting( "CoreShardEra" ));
	return GetServerSetting( "FactionAllowAllEras" ) || ( shardEra >= EraStringToNum( "uor" ) && shardEra < EraStringToNum( "tol" ));
}

function GetSigilCorruptionDuration()
{
	return EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "se" ) ? factionConfig.modernCorruptionDuration : factionConfig.classicCorruptionDuration;
}

function GetFactionDefinition( factionID )
{
	return factionDefinitions.find( faction => faction.id === factionID ) || null;
}

function GetFactionName( factionID )
{
	const faction = GetFactionDefinition( factionID );
	return faction ? faction.name : "Unclaimed";
}

function IsFactionPlayer( pUser )
{
	return ValidateObject( pUser ) && pUser.isChar && !pUser.npc;
}

function InFactionWorld( pUser )
{
	return IsFactionPlayer( pUser ) && pUser.worldnumber === 0 && pUser.instanceID === 0;
}

function ReadFactionData( object )
{
	if( !ValidateObject( object ) || !object.factionData )
	{
		return {};
	}
	try
	{
		const factionData = JSON.parse( decodeURIComponent( object.factionData ));
		return factionData && typeof factionData === "object" && !Array.isArray( factionData ) ? factionData : {};
	}
	catch( error )
	{
		Console.Log( "Faction data could not be read for serial " + object.serial + ": " + error );
		return {};
	}
}

function SaveFactionData( object, factionData )
{
	object.factionData = encodeURIComponent( JSON.stringify( factionData ));
}

function GetPlayerFaction( pUser )
{
	if( !FactionsEnabled() || !IsFactionPlayer( pUser ) || !GetFactionDefinition( pUser.factionID ))
	{
		return 0;
	}
	const memberData = ReadFactionData( pUser );
	return memberData.leaveAt && memberData.leaveAt <= Date.now() ? 0 : pUser.factionID;
}

function IsFactionActor( pChar )
{
	return ValidateObject( pChar ) && pChar.isChar && pChar.worldnumber === 0 && pChar.instanceID === 0 &&
		( !pChar.npc || ( ReadFactionData( pChar ).role === "guard" && pChar.factionID > 0 ));
}

function onFactionEnemy( pSource, pTarget )
{
	if( !FactionsEnabled() || !IsFactionActor( pSource ) || !IsFactionActor( pTarget ))
	{
		return false;
	}
	const sourceFaction = pSource.npc ? pSource.factionID : GetPlayerFaction( pSource );
	const targetFaction = pTarget.npc ? pTarget.factionID : GetPlayerFaction( pTarget );
	return sourceFaction !== 0 && targetFaction !== 0 && sourceFaction !== targetFaction;
}

// Read-only public standings; never expose member serials or treasury data.
function GetWebsiteFactionStandings()
{
	if( !FactionsEnabled() ) return { enabled: false, factions: [], towns: [] };
	const towns = factionTowns.map( ( name, index ) => {
		const stone = FindTownStone( index + 1 );
		const placed = ValidateObject( stone );
		const owner = placed ? Number( ReadFactionData( stone ).owner ) || 0 : 0;
		return { name, owner, faction: placed ? GetFactionName( owner ) : "Not placed" };
	});
	const guilds = GetGuilds();
	const factions = factionDefinitions.map( definition => {
		const stone = FindFactionStone( definition.id );
		const members = new Set( ReadFactionData( stone ).members || [] );
		let memberCount = 0, points = 0;
		for( const serial of members )
		{
			const member = CalcCharFromSer( Number( serial ));
			if( GetPlayerFaction( member ) !== definition.id ) continue;
			++memberCount;
			points += Number( ReadFactionData( member ).points ) || 0;
		}
		return { name: definition.name, members: memberCount, points,
			guilds: guilds.filter( guild => GetGuildFactionID( guild ) === definition.id ).length,
			towns: towns.filter( town => town.owner === definition.id ).length };
	});
	return { enabled: true, factions, towns: towns.map( town => ({ name: town.name, faction: town.faction })) };
}

function GetFactionRank( pUser )
{
	const killPoints = Number( ReadFactionData( pUser ).points ) || 0;
	let factionRank = 1;
	for( let rankIndex = 1; rankIndex < factionConfig.rankThresholds.length; ++rankIndex )
	{
		if( killPoints >= factionConfig.rankThresholds[rankIndex] )
		{
			factionRank = rankIndex + 1;
		}
	}
	return factionRank;
}

function onTooltip( object, pSocket )
{
	if( !FactionsEnabled() || !ValidateObject( object )) return "";
	if( IsFactionPlayer( object ) && !object.isDisguised && !object.isIncognito )
	{
		const factionID = GetPlayerFaction( object );
		if( factionID )
		{
			const merchantTitle = TriggerEvent( 7512, "GetFactionMerchantTitle", object );
			return GetFactionName( factionID ) + " - Rank " + GetFactionRank( object ) + ( merchantTitle ? " - " + merchantTitle : "" );
		}
	}
	else if( object.isChar && object.npc && object.factionID && ReadFactionData( object ).role )
	{
		const npcData = ReadFactionData( object );
		return GetFactionName( object.factionID ) + " - " + ( npcData.role === "warhorse" ? "Warhorse" : factionTowns[npcData.town - 1] || "Faction personnel" );
	}
	else if( object.isItem && ReadFactionData( object ).role === "equipment" )
	{
		const equipmentData = ReadFactionData( object );
		return GetFactionName( equipmentData.faction ) + " equipment - " + Math.max( 0, Math.ceil(( equipmentData.expires - Date.now() ) / factionDay )) + " day(s) remaining";
	}
	else if( object.isItem && object.sectionID === "faction_sigil" )
	{
		const iTownStone = CalcItemFromSer( object.more );
		if( ValidateObject( iTownStone )) return "Faction objective: " + ReadFactionData( iTownStone ).phase;
	}
	return "";
}

// World registration uses named item definitions and the existing serial lookup API.
function RegisterFactionStone( iStone )
{
	if( !ValidateObject( iStone ) || iStone.worldnumber !== 0 || iStone.instanceID !== 0 )
	{
		return;
	}
	if( iStone.sectionID === "faction_stone" && GetFactionDefinition( iStone.more ))
	{
		if( !factionStones.has( iStone.more )) factionStones.set( iStone.more, iStone.serial );
	}
	else if( iStone.sectionID === "faction_town_stone" && iStone.more >= 1 && iStone.more <= factionTowns.length )
	{
		if( !townStones.has( iStone.more )) townStones.set( iStone.more, iStone.serial );
	}
}

function onIterate( object )
{
	if( factionCleanupObjects && ValidateObject( object ))
	{
		const objectData = ReadFactionData( object );
		if( object.isChar && ( object.factionID || object.factionSkillLossUntil || object.factionSkillLossPercent || objectData.carriedTown || objectData.leaveAt || objectData.points || objectData.merchantTitle || objectData.role === "guard" || objectData.role === "vendor" || objectData.role === "warhorse" )) factionCleanupObjects.characters.push( object.serial );
		else if( object.isItem && ( objectData.role === "equipment" || objectData.role === "trap" )) factionCleanupObjects.items.push( object.serial );
	}
	if( ValidateObject( object ) && object.isItem )
	{
		RegisterFactionStone( object );
	}
	return false;
}

function LoadFactionStones()
{
	if( !factionStonesLoaded )
	{
		factionStones.clear();
		townStones.clear();
		IterateOver( "ITEM" );
		factionStonesLoaded = true;
	}
}

function FindFactionStone( factionID )
{
	LoadFactionStones();
	return factionStones.has( factionID ) ? CalcItemFromSer( factionStones.get( factionID )) : null;
}

function FindTownStone( townID )
{
	LoadFactionStones();
	return townStones.has( townID ) ? CalcItemFromSer( townStones.get( townID )) : null;
}

function IsNearFactionStone( pUser, iStone )
{
	return InFactionWorld( pUser ) && !pUser.dead && ValidateObject( iStone ) && iStone.worldnumber === 0 && iStone.instanceID === 0 &&
		pUser.InRange( iStone, 2 ) && pUser.CanSee( iStone );
}

function SetupFactionStone( pUser, cmdString )
{
	if( !IsFactionPlayer( pUser ) || pUser.commandlevel < 8 || !InFactionWorld( pUser ))
	{
		return;
	}
	const commandArguments = String( cmdString || "" ).trim().toLowerCase().split( /\s+/ );
	const stoneType = commandArguments[0];
	if( stoneType === "auto" )
	{
		if( !FactionsEnabled() )
		{
			pUser.SysMessage( "Enable factions for this shard and era first." );
			return;
		}
		EnsureFactionWorld( true );
		pUser.SysMessage( "Faction world placement finished. Check the server log for skipped locations." );
		return;
	}
	const stoneID = Number( commandArguments[1] );
	if( !Number.isInteger( stoneID ) || ( stoneType !== "stronghold" && stoneType !== "town" ) ||
		( stoneType === "stronghold" && !GetFactionDefinition( stoneID )) || ( stoneType === "town" && ( stoneID < 1 || stoneID > factionTowns.length )))
	{
		pUser.SysMessage( "Usage: factionsetup auto, factionsetup stronghold 1-4 or factionsetup town 1-8. Stand at the desired location in Felucca." );
		return;
	}
	factionStonesLoaded = false;
	const existingStone = stoneType === "stronghold" ? FindFactionStone( stoneID ) : FindTownStone( stoneID );
	if( ValidateObject( existingStone ))
	{
		pUser.SysMessage( "That stone already exists. Move it using GM tools rather than creating a duplicate." );
		return;
	}
	const iStone = CreateDFNItem( pUser.socket, pUser, stoneType === "stronghold" ? "faction_stone" : "faction_town_stone", 1, "ITEM", false );
	if( !ValidateObject( iStone ))
	{
		pUser.SysMessage( "The faction DFN could not be created." );
		return;
	}
	iStone.sectionID = stoneType === "stronghold" ? "faction_stone" : "faction_town_stone";
	iStone.more = stoneID;
	iStone.SetLocation( pUser.x, pUser.y, pUser.z, 0, 0 );
	if( stoneType === "stronghold" )
	{
		iStone.name = GetFactionName( stoneID ) + " Stronghold Stone";
		iStone.colour = GetFactionDefinition( stoneID ).hue;
		SaveFactionData( iStone, { members: [], commander: 0, election: EmptyElection() });
	}
	else
	{
		iStone.name = factionTowns[stoneID - 1] + " Town Stone";
		SaveFactionData( iStone, { owner: 0, phase: "home", faction: 0, carrier: 0, sigil: 0, deadline: 0, protectionUntil: 0, sheriff: 0, minister: 0 });
		EnsureTownSigil( iStone );
	}
	RegisterFactionStone( iStone );
	StartFactionStoneTimer( iStone );
	iStone.Refresh();
	pUser.SysMessage( iStone.name + " placed." );
}

function StartFactionStoneTimer( iStone )
{
	if( ValidateObject( iStone ) && !iStone.GetJSTimer( 1, factionScript ))
	{
		iStone.StartTimer( factionConfig.tickInterval, 1, factionScript );
	}
}

function onStart( iStone )
{
	if( ValidateObject( iStone ) && iStone.isItem )
	{
		const itemData = ReadFactionData( iStone );
		if( itemData.role === "equipment" || itemData.role === "trap" )
		{
			iStone.StartTimer( 1000, 2, factionScript );
			return;
		}
	}
	if( ValidateObject( iStone ) && iStone.isItem && ( iStone.sectionID === "faction_stone" || iStone.sectionID === "faction_town_stone" ))
	{
		StartFactionStoneTimer( iStone );
	}
}

function onTimer( iStone, timerID )
{
	if( !ValidateObject( iStone )) return;
	if( timerID === 3 && iStone.isChar )
	{
		if( !FactionsEnabled() || iStone.factionSkillLossUntil <= Math.floor( Date.now() / 1000 ))
		{
			iStone.factionSkillLossUntil = 0;
			iStone.factionSkillLossPercent = 0;
			if( iStone.socket ) iStone.SysMessage( "Your faction skill loss has worn off." );
		}
		else iStone.StartTimer( Math.max( 1000, iStone.factionSkillLossUntil * 1000 - Date.now() ), 3, factionScript );
		return;
	}
	if( timerID === 2 && iStone.isItem )
	{
		const itemData = ReadFactionData( iStone );
		if( itemData.role === "equipment" )
		{
			if( !FactionsEnabled() || itemData.expires <= Date.now() )
			{
				EndFactionImbuing( iStone, itemData );
				return;
			}
			const pWearer = iStone.container;
			if( ValidateObject( pWearer ) && pWearer.isChar && GetPlayerFaction( pWearer ) !== itemData.faction && ValidateObject( pWearer.pack )) iStone.container = pWearer.pack;
		}
		else if( itemData.role === "trap" )
		{
			if( !FactionsEnabled() || itemData.expires <= Date.now() || ( itemData.town && ReadFactionData( FindTownStone( itemData.town )).owner !== itemData.faction ))
			{
				iStone.Delete();
				return;
			}
		}
		else return;
		iStone.StartTimer( factionConfig.tickInterval, 2, factionScript );
		return;
	}
	if( timerID !== 1 ) return;
	if( FactionsEnabled() )
	{
		factionCleanupCompleted = false;
		if( iStone.sectionID === "faction_town_stone" )
		{
			TickTownSigil( iStone );
			TickTownEconomy( iStone );
		}
		else if( iStone.sectionID === "faction_stone" )
		{
			FinalizeGuildFactionLeaves( iStone.more );
			UpdateFactionElection( iStone );
		}
	}
	else PurgeDisabledFactions();
	iStone.StartTimer( factionConfig.tickInterval, 1, factionScript );
}

function onScriptLoad()
{
	if( FactionsEnabled() )
	{
		if( GetServerSetting( "FactionAutoPlace" )) EnsureFactionWorld( false );
		FinalizeGuildFactionLeaves( 0 );
	}
	else PurgeDisabledFactions();
}

function FactionWorldSave()
{
	if( !FactionsEnabled() )
	{
		PurgeDisabledFactions();
		return;
	}
	factionCleanupCompleted = false;
	FinalizeGuildFactionLeaves( 0 );
	factionStonesLoaded = false;
	LoadFactionStones();
	for( let stoneSerial of factionStones.values() ) StartFactionStoneTimer( CalcItemFromSer( stoneSerial ));
	for( let stoneSerial of townStones.values() ) StartFactionStoneTimer( CalcItemFromSer( stoneSerial ));
}

// Membership and progression.
function CleanFactionMembers( iStone, factionData )
{
	factionData.members = ( factionData.members || [] ).filter( memberSerial => GetPlayerFaction( CalcCharFromSer( memberSerial )) === iStone.more );
	if( factionData.commander && factionData.members.indexOf( factionData.commander ) === -1 ) factionData.commander = 0;
}

function ClearPlayerFaction( pUser, resetOnly )
{
	if( !IsFactionPlayer( pUser )) return;
	const factionID = pUser.factionID;
	const memberData = ReadFactionData( pUser );
	if( !factionID && !memberData.carriedTown && !memberData.leaveAt && !memberData.points && !memberData.merchantTitle && !pUser.factionSkillLossUntil && !pUser.factionSkillLossPercent ) return;
	ReleaseCarriedSigil( pUser );
	pUser.factionID = 0;
	TriggerEvent( 7512, "ClearFactionCraftMenu", pUser );
	TriggerEvent( 7513, "ClearFactionMountMenu", pUser );
	TriggerEvent( 7513, "CheckFactionRider", pUser );
	if( pUser.factionSkillLossUntil ) pUser.factionSkillLossUntil = 0;
	if( pUser.factionSkillLossPercent ) pUser.factionSkillLossPercent = 0;
	SaveFactionData( pUser, {} );
	if( !resetOnly )
	{
		const iStone = FindFactionStone( factionID );
		if( ValidateObject( iStone ))
		{
			const factionData = ReadFactionData( iStone );
			CleanFactionMembers( iStone, factionData );
			SaveFactionData( iStone, factionData );
		}
	}
	pUser.Refresh();
	if( pUser.socket ) pUser.SysMessage( resetOnly ? "Factions have been disabled. Your faction membership has ended." : "You have left your faction." );
}

function CompleteFactionLeave( pUser )
{
	if( !IsFactionPlayer( pUser ) || !pUser.factionID ) return;
	const memberData = ReadFactionData( pUser );
	if( !memberData.leaveAt || memberData.leaveAt > Date.now() ) return;
	ClearPlayerFaction( pUser, false );
}

// Guild affiliations are persisted in the guild's existing scriptData property.
function ReadGuildFactionState( myGuild )
{
	if( !myGuild || !myGuild.scriptData ) return { factionID: 0, leaveAt: 0 };
	try
	{
		const guildData = JSON.parse( decodeURIComponent( myGuild.scriptData ));
		return { factionID: GetFactionDefinition( Number( guildData.factionID )) ? Number( guildData.factionID ) : 0, leaveAt: Number( guildData.factionLeaveAt ) || 0 };
	}
	catch( error )
	{
		return { factionID: 0, leaveAt: 0 };
	}
}

function GetGuildFactionID( myGuild )
{
	return FactionsEnabled() ? ReadGuildFactionState( myGuild ).factionID : 0;
}

function GetGuildFactionLabel( myGuild )
{
	if( !FactionsEnabled() ) return "";
	const guildFaction = ReadGuildFactionState( myGuild );
	return guildFaction.factionID ? GetFactionName( guildFaction.factionID ) + ( guildFaction.leaveAt ? " (resigning)" : "" ) : "None";
}

function IsFactionGuildMember( pUser, myGuild )
{
	return IsFactionPlayer( pUser ) && myGuild && pUser.guild && pUser.guild.id === myGuild.id && myGuild.members.includes( pUser.serial );
}

function IsFactionGuildmaster( pUser, myGuild )
{
	return IsFactionGuildMember( pUser, myGuild ) && ValidateObject( myGuild.master ) && myGuild.master.serial === pUser.serial;
}

function CanEnrollFactionPlayer( pUser, factionID )
{
	if( !FactionsEnabled() || !IsFactionPlayer( pUser ) || !GetFactionDefinition( factionID )) return false;
	if( GetServerSetting( "YoungPlayerSystem" ) && pUser.account && pUser.account.isYoung ) return false;
	CompleteFactionLeave( pUser );
	if( ReadFactionData( pUser ).leaveAt || ( pUser.factionID && pUser.factionID !== factionID )) return false;
	// Preserve Ember's account rule: characters sharing an account cannot serve rival factions.
	for( let faction of factionDefinitions )
	{
		if( faction.id === factionID ) continue;
		const iOtherStone = FindFactionStone( faction.id );
		if( !ValidateObject( iOtherStone )) continue;
		for( let memberSerial of ReadFactionData( iOtherStone ).members || [] )
		{
			const pMember = CalcCharFromSer( memberSerial );
			if( IsFactionPlayer( pMember ) && pMember.accountNum === pUser.accountNum && GetPlayerFaction( pMember ) === faction.id ) return false;
		}
	}
	return true;
}

function EnrollFactionPlayer( pUser, iStone )
{
	if( !ValidateObject( iStone ) || iStone.sectionID !== "faction_stone" || !CanEnrollFactionPlayer( pUser, iStone.more )) return false;
	const factionData = ReadFactionData( iStone );
	CleanFactionMembers( iStone, factionData );
	if( pUser.factionID !== iStone.more )
	{
		pUser.factionID = iStone.more;
		SaveFactionData( pUser, { points: 0, leaveAt: 0, carriedTown: 0, killCooldowns: {} });
		if( pUser.socket ) pUser.SysMessage( "You have joined " + GetFactionName( iStone.more ) + "." );
		pUser.Refresh();
	}
	if( !factionData.members.includes( pUser.serial )) factionData.members.push( pUser.serial );
	SaveFactionData( iStone, factionData );
	return true;
}

function CanJoinFactionGuild( pUser, myGuild )
{
	if( !FactionsEnabled() || !myGuild ) return true;
	CompleteFactionLeave( pUser );
	const guildFaction = ReadGuildFactionState( myGuild );
	if( guildFaction.factionID )
		return !guildFaction.leaveAt && ValidateObject( FindFactionStone( guildFaction.factionID )) && CanEnrollFactionPlayer( pUser, guildFaction.factionID );
	// Factioned players may found their own guild, but cannot join an unaffiliated one.
	return IsFactionPlayer( pUser ) && !GetPlayerFaction( pUser ) && !ReadFactionData( pUser ).leaveAt;
}

function EnrollGuildRecruit( pUser, myGuild )
{
	if( !FactionsEnabled() ) return true;
	if( !IsFactionGuildMember( pUser, myGuild ) || !CanJoinFactionGuild( pUser, myGuild )) return false;
	const factionID = GetGuildFactionID( myGuild );
	return !factionID || EnrollFactionPlayer( pUser, FindFactionStone( factionID ));
}

function CanFoundFactionGuild( pUser )
{
	if( !FactionsEnabled() ) return true;
	CompleteFactionLeave( pUser );
	return !ReadFactionData( pUser ).leaveAt;
}

function EnrollCreatedFactionGuild( pUser, myGuild )
{
	if( !FactionsEnabled() || !IsFactionGuildmaster( pUser, myGuild )) return;
	const factionID = GetPlayerFaction( pUser );
	if( factionID ) TriggerEvent( 7510, "SetGuildFactionState", myGuild, factionID, 0 );
}

function CanGuildJoinFaction( pUser, myGuild, factionID )
{
	if( !IsFactionGuildmaster( pUser, myGuild ) || myGuild.type !== 0 || ReadGuildFactionState( myGuild ).factionID || !CanEnrollFactionPlayer( pUser, factionID )) return false;
	if( !TriggerEvent( 7510, "CanGuildChangeFaction", myGuild, factionID )) return false;
	return true;
}

function JoinGuildFaction( pUser, iStone )
{
	const myGuild = pUser.guild;
	if( !FactionsEnabled() || !IsNearFactionStone( pUser, iStone ) || !CanGuildJoinFaction( pUser, myGuild, iStone.more ))
	{
		pUser.SysMessage( "Your guild cannot enlist. Only an eligible leader of a standard guild with compatible diplomacy may do so." );
		return;
	}
	// The confirmation explicitly warns the guildmaster that ineligible members will be removed.
	const members = myGuild.members.slice();
	const wasFactioned = pUser.factionID === iStone.more;
	if( !EnrollFactionPlayer( pUser, iStone )) return;
	if( TriggerEvent( 7510, "SetGuildFactionState", myGuild, iStone.more, 0 ) !== true )
	{
		if( !wasFactioned ) ClearPlayerFaction( pUser, false );
		pUser.SysMessage( "The guild faction record could not be saved." );
		return;
	}
	for( let memberSerial of members )
	{
		if( memberSerial === pUser.serial ) continue;
		const pMember = CalcCharFromSer( memberSerial );
		if( !IsFactionGuildMember( pMember, myGuild )) continue;
		if( !EnrollFactionPlayer( pMember, iStone ))
		{
			TriggerEvent( 7510, "RemoveGuildMember", myGuild, pMember );
			if( pMember.socket ) pMember.SysMessage( "You were removed from your guild because you were not eligible to join its faction." );
		}
	}
	TriggerEvent( 7510, "SendGuildMessage", myGuild, "Your guild has enlisted in " + GetFactionName( iStone.more ) + "." );
}

function JoinFaction( pUser, iStone )
{
	if( !FactionsEnabled() || !IsNearFactionStone( pUser, iStone ) || iStone.sectionID !== "faction_stone" ) return;
	if( pUser.guild )
	{
		if( !CanGuildJoinFaction( pUser, pUser.guild, iStone.more ))
		{
			pUser.SysMessage( "Only an eligible guild leader can enlist a standard guild with compatible diplomacy." );
			return;
		}
		const factionGump = CreateFactionGump( "Enlist guild in " + GetFactionName( iStone.more ), 195 );
		factionGump.AddText( 22, 52, 0, "Eligible members will join this faction." );
		factionGump.AddText( 22, 80, 0, "Ineligible members will be removed from your guild." );
		AddFactionButton( factionGump, 22, 130, 15, "Confirm guild enlistment" );
		AddFactionButton( factionGump, 300, 130, 16, "Cancel" );
		SendFactionGump( pUser, factionGump, { page: "guildenlist", stone: iStone.serial, guildID: pUser.guild.id, guildKey: TriggerEvent( 7510, "GetGuildKey", pUser.guild ) });
		return;
	}
	if( !EnrollFactionPlayer( pUser, iStone )) pUser.SysMessage( "You are not eligible to enlist in this faction." );
}

function GuildFactionLeaveRequest( pUser, myGuild )
{
	if( !FactionsEnabled() || !IsFactionGuildmaster( pUser, myGuild )) return false;
	const guildFaction = ReadGuildFactionState( myGuild );
	if( !guildFaction.factionID ) return false;
	if( guildFaction.leaveAt && guildFaction.leaveAt <= Date.now() )
	{
		FinalizeGuildFactionLeave( myGuild );
		return false;
	}
	const leaveAt = guildFaction.leaveAt ? 0 : Date.now() + factionConfig.leaveDelay;
	if( TriggerEvent( 7510, "SetGuildFactionState", myGuild, guildFaction.factionID, leaveAt ) !== true ) return false;
	for( let memberSerial of myGuild.members.slice() )
	{
		const pMember = CalcCharFromSer( memberSerial );
		if( !IsFactionGuildMember( pMember, myGuild ) || pMember.factionID !== guildFaction.factionID ) continue;
		if( leaveAt ) ReleaseCarriedSigil( pMember );
		const memberData = ReadFactionData( pMember );
		memberData.leaveAt = leaveAt;
		SaveFactionData( pMember, memberData );
	}
	TriggerEvent( 7510, "SendGuildMessage", myGuild, leaveAt ? "Your guild is resigning from its faction. The waiting period has begun." : "Your guild's faction resignation has been cancelled." );
	return true;
}

function FinalizeGuildFactionLeave( myGuild )
{
	const guildFaction = ReadGuildFactionState( myGuild );
	if( !guildFaction.factionID || !guildFaction.leaveAt || guildFaction.leaveAt > Date.now() ) return;
	TriggerEvent( 7510, "EndFactionGuildAlliances", myGuild );
	if( TriggerEvent( 7510, "SetGuildFactionState", myGuild, 0, 0 ) !== true ) return;
	for( let memberSerial of myGuild.members.slice() )
	{
		const pMember = CalcCharFromSer( memberSerial );
		if( IsFactionGuildMember( pMember, myGuild ) && pMember.factionID === guildFaction.factionID ) ClearPlayerFaction( pMember, false );
	}
	TriggerEvent( 7510, "SendGuildMessage", myGuild, "Your guild has left its faction." );
}

function FinalizeGuildFactionLeaves( factionID )
{
	for( let myGuild of GetGuilds() )
	{
		const guildFaction = ReadGuildFactionState( myGuild );
		if( guildFaction.factionID && ( !factionID || guildFaction.factionID === factionID )) FinalizeGuildFactionLeave( myGuild );
	}
}

function FactionGuildTick( myGuild )
{
	if( !FactionsEnabled() )
	{
		PurgeDisabledFactions();
		return;
	}
	factionCleanupCompleted = false;
	FinalizeGuildFactionLeave( myGuild );
}

function CanFactionGuildAlliance( sourceGuild, targetGuild )
{
	if( !FactionsEnabled() ) return true;
	const sourceFaction = ReadGuildFactionState( sourceGuild );
	const targetFaction = ReadGuildFactionState( targetGuild );
	return !sourceFaction.leaveAt && !targetFaction.leaveAt && sourceFaction.factionID === targetFaction.factionID;
}

function FactionLogin( pUser )
{
	if( !IsFactionPlayer( pUser )) return;
	if( !FactionsEnabled() )
	{
		PurgeDisabledFactions();
		ClearPlayerFaction( pUser, true );
		return;
	}
	factionCleanupCompleted = false;
	// A sigil is never carried over logout or a server restart.
	ReleaseCarriedSigil( pUser );
	if( pUser.guild ) FinalizeGuildFactionLeave( pUser.guild );
	CompleteFactionLeave( pUser );
	const myGuild = pUser.guild;
	if( IsFactionGuildMember( pUser, myGuild ))
	{
		const guildFaction = ReadGuildFactionState( myGuild );
		if( guildFaction.factionID && !guildFaction.leaveAt && pUser.factionID !== guildFaction.factionID && ValidateObject( FindFactionStone( guildFaction.factionID )))
		{
			if( !EnrollGuildRecruit( pUser, myGuild )) TriggerEvent( 7510, "RemoveGuildMember", myGuild, pUser );
		}
	}
	TriggerEvent( 7513, "CheckFactionRider", pUser );
	if( pUser.factionSkillLossUntil )
	{
		if( !FactionsEnabled() || pUser.factionSkillLossUntil <= Math.floor( Date.now() / 1000 ))
		{
			pUser.factionSkillLossUntil = 0;
			pUser.factionSkillLossPercent = 0;
		}
		else pUser.StartTimer( Math.max( 1000, pUser.factionSkillLossUntil * 1000 - Date.now() ), 3, factionScript );
	}
}

function FactionLogout( pUser )
{
	if( !IsFactionPlayer( pUser )) return;
	ReleaseCarriedSigil( pUser );
	factionMenus.delete( pUser.serial );
	TriggerEvent( 7512, "ClearFactionCraftMenu", pUser );
	TriggerEvent( 7513, "ClearFactionMountMenu", pUser );
}

function FactionLeaveRequest( pUser )
{
	if( !FactionsEnabled() ) return;
	const myGuild = pUser.guild;
	if( IsFactionGuildMember( pUser, myGuild ) && GetGuildFactionID( myGuild ))
	{
		if( IsFactionGuildmaster( pUser, myGuild )) GuildFactionLeaveRequest( pUser, myGuild );
		else pUser.SysMessage( "Your guild is enlisted in a faction. Leave the guild first, or have the guildmaster resign the guild." );
		return;
	}
	const memberData = ReadFactionData( pUser );
	if( !GetPlayerFaction( pUser )) return;
	if( memberData.leaveAt )
	{
		memberData.leaveAt = 0;
		pUser.SysMessage( "Your faction resignation has been cancelled." );
	}
	else
	{
		ReleaseCarriedSigil( pUser );
		memberData.carriedTown = 0;
		memberData.leaveAt = Date.now() + factionConfig.leaveDelay;
		pUser.SysMessage( "Your resignation is pending. You remain a faction member until the waiting period ends." );
	}
	SaveFactionData( pUser, memberData );
}

function FactionKill( pAttacker, pVictim )
{
	if( !FactionsEnabled() || !ValidateObject( pAttacker ) || !ValidateObject( pVictim )) return;
	const pKiller = pAttacker.npc ? pAttacker.owner : pAttacker;
	if( IsFactionPlayer( pVictim ) && ( onFactionEnemy( pAttacker, pVictim ) || onFactionEnemy( pKiller, pVictim ))) ApplyFactionSkillLoss( pVictim );
	if( !InFactionWorld( pKiller ) || !GetPlayerFaction( pKiller )) return;
	if( pVictim.npc )
	{
		const faction = GetFactionDefinition( GetPlayerFaction( pKiller ));
		const creatureSection = String( pVictim.sectionID || "" ).toLowerCase().replace( /_(lbr|aos|se|ml|sa|hs|uor|t2a|uo|td)$/, "" );
		if( pVictim.worldnumber === 0 && pVictim.instanceID === 0 && !pVictim.tamed && !ValidateObject( pVictim.owner ) &&
			creatureSection === faction.monster && ValidateObject( pKiller.pack ))
		{
			CreateDFNItem( pKiller.socket, pKiller, "faction_silver", factionConfig.monsterSilver, "ITEM", true );
		}
		return;
	}
	if( !onFactionEnemy( pKiller, pVictim ) || pKiller.accountNum === pVictim.accountNum ) return;
	const killerData = ReadFactionData( pKiller );
	const victimData = ReadFactionData( pVictim );
	const currentTime = Date.now();
	const cooldowns = victimData.killCooldowns || {};
	for( let accountID of Object.keys( cooldowns ))
	{
		if( cooldowns[accountID] <= currentTime ) delete cooldowns[accountID];
	}
	if( cooldowns[pKiller.accountNum] > currentTime ) return;
	cooldowns[pKiller.accountNum] = currentTime + factionConfig.killCooldown;
	victimData.killCooldowns = cooldowns;
	const killPoints = Math.max( 1, Math.min( 10, Math.floor( ( Number( victimData.points ) || 0 ) / 10 )));
	victimData.points = Math.max( 0, ( Number( victimData.points ) || 0 ) - killPoints );
	killerData.points = Math.min( 1000000, ( Number( killerData.points ) || 0 ) + killPoints );
	SaveFactionData( pKiller, killerData );
	SaveFactionData( pVictim, victimData );
	if( ValidateObject( pKiller.pack ))
	{
		CreateDFNItem( pKiller.socket, pKiller, "faction_silver", killPoints * factionConfig.silverPerPoint, "ITEM", true );
	}
	if( pKiller.socket ) pKiller.SysMessage( "You earned " + killPoints + " faction kill point(s)." );
}

// Town sigils. The town stone owns the state and the physical sigil serial.
function EnsureTownSigil( iTownStone )
{
	const townData = ReadFactionData( iTownStone );
	let iSigil = townData.sigil ? CalcItemFromSer( townData.sigil ) : null;
	if( !ValidateObject( iSigil ))
	{
		ClearSigilCarrier( townData );
		iSigil = CreateDFNItem( null, null, "faction_sigil", 1, "ITEM", false );
		if( !ValidateObject( iSigil )) return null;
		iSigil.sectionID = "faction_sigil";
		iSigil.name = factionTowns[iTownStone.more - 1] + " Sigil";
		iSigil.more = iTownStone.serial;
		townData.sigil = iSigil.serial;
		townData.phase = "home";
		townData.faction = 0;
		townData.carrier = 0;
		townData.deadline = 0;
		SaveFactionData( iTownStone, townData );
		PlaceSigilAtStone( iSigil, iTownStone );
	}
	return iSigil;
}

function PlaceSigilAtStone( iSigil, iStone )
{
	iSigil.container = null;
	iSigil.SetLocation( iStone.x, iStone.y, iStone.z + 5, 0, 0 );
	iSigil.Refresh();
}

function ClearSigilCarrier( townData )
{
	if( !townData.carrier ) return;
	const pCarrier = CalcCharFromSer( townData.carrier );
	if( IsFactionPlayer( pCarrier ))
	{
		const memberData = ReadFactionData( pCarrier );
		if( memberData.carriedTown === townData.sigil )
		{
			memberData.carriedTown = 0;
			SaveFactionData( pCarrier, memberData );
		}
	}
	townData.carrier = 0;
}

function ReturnTownSigil( iTownStone )
{
	const townData = ReadFactionData( iTownStone );
	ClearSigilCarrier( townData );
	townData.phase = "home";
	townData.faction = 0;
	townData.deadline = 0;
	SaveFactionData( iTownStone, townData );
	const iSigil = EnsureTownSigil( iTownStone );
	if( ValidateObject( iSigil ))
	{
		iSigil.name = factionTowns[iTownStone.more - 1] + " Sigil";
		PlaceSigilAtStone( iSigil, iTownStone );
	}
}

function ReleaseCarriedSigil( pUser )
{
	if( !IsFactionPlayer( pUser )) return;
	const memberData = ReadFactionData( pUser );
	if( !memberData.carriedTown ) return;
	const iSigil = CalcItemFromSer( memberData.carriedTown );
	if( ValidateObject( iSigil ) && iSigil.sectionID === "faction_sigil" )
	{
		const iTownStone = CalcItemFromSer( iSigil.more );
		if( ValidateObject( iTownStone ) && ReadFactionData( iTownStone ).carrier === pUser.serial ) ReturnTownSigil( iTownStone );
	}
	memberData.carriedTown = 0;
	SaveFactionData( pUser, memberData );
}

function IsCarryingFactionSigil( pUser )
{
	if( !FactionsEnabled() || !IsFactionPlayer( pUser )) return false;
	const memberData = ReadFactionData( pUser );
	if( !memberData.carriedTown ) return false;
	const iSigil = CalcItemFromSer( memberData.carriedTown );
	return ValidateObject( iSigil ) && iSigil.sectionID === "faction_sigil" && ValidateObject( pUser.pack ) && iSigil.container === pUser.pack;
}

function onFactionTravel( pUser )
{
	if( IsCarryingFactionSigil( pUser ))
	{
		if( pUser.socket ) pUser.SysMessage( "You cannot travel by gate while carrying a town sigil." );
		return false;
	}
	return true;
}

function TickTownSigil( iTownStone )
{
	const iSigil = EnsureTownSigil( iTownStone );
	if( !ValidateObject( iSigil )) return;
	const townData = ReadFactionData( iTownStone );
	const currentTime = Date.now();
	if( townData.phase === "home" )
	{
		if( ValidateObject( iSigil.container ) || iSigil.worldnumber !== 0 || iSigil.instanceID !== 0 || !iSigil.InRange( iTownStone, 2 ))
		{
			ReturnTownSigil( iTownStone );
		}
	}
	else if( townData.phase === "carried" || townData.phase === "returning" )
	{
		const pCarrier = CalcCharFromSer( townData.carrier );
		if( !InFactionWorld( pCarrier ) || !pCarrier.online || pCarrier.dead || GetPlayerFaction( pCarrier ) !== townData.faction ||
			!ValidateObject( pCarrier.pack ) || iSigil.container !== pCarrier.pack || currentTime >= townData.deadline ||
			pCarrier.isIncognito || pCarrier.isDisguised || pCarrier.isPolymorphed )
		{
			ReturnTownSigil( iTownStone );
		}
	}
	else if( townData.phase === "corrupting" || townData.phase === "corrupted" )
	{
		const iStronghold = FindFactionStone( townData.faction );
		if( !ValidateObject( iStronghold ) || ValidateObject( iSigil.container ) || !iSigil.InRange( iStronghold, 2 ))
		{
			ReturnTownSigil( iTownStone );
		}
		else if( townData.phase === "corrupting" && currentTime >= townData.deadline )
		{
			townData.phase = "corrupted";
			townData.deadline = 0;
			SaveFactionData( iTownStone, townData );
			iSigil.name = factionTowns[iTownStone.more - 1] + " Corrupted Sigil";
			iSigil.Refresh();
		}
	}
}

function StealFactionSigil( pThief, iSigil )
{
	if( !FactionsEnabled() || !InFactionWorld( pThief ) || pThief.dead || !ValidateObject( iSigil ) || iSigil.sectionID !== "faction_sigil" ) return false;
	const factionID = GetPlayerFaction( pThief );
	const memberData = ReadFactionData( pThief );
	const iTownStone = CalcItemFromSer( iSigil.more );
	if( !ValidateObject( iTownStone ) || !ValidateObject( pThief.pack )) return false;
	TickTownSigil( iTownStone );
	const townData = ReadFactionData( iTownStone );
	if( !factionID || memberData.leaveAt || memberData.carriedTown || pThief.skills.stealing < factionConfig.stealingRequired || pThief.isCasting || pThief.frozen ||
		( pThief.region && pThief.region.isSafeZone ) || iSigil.worldnumber !== 0 || iSigil.instanceID !== 0 ||
		pThief.isIncognito || pThief.isPolymorphed || pThief.isDisguised || !pThief.InRange( iSigil, 1 ) || !pThief.CanSee( iSigil ) ||
		ValidateObject( iSigil.container ) || townData.sigil !== iSigil.serial )
	{
		pThief.SysMessage( "You cannot steal this faction sigil." );
		return false;
	}
	if( townData.phase === "home" && ( townData.owner === factionID || townData.protectionUntil > Date.now() ))
	{
		pThief.SysMessage( "This town's sigil is currently protected or belongs to your faction." );
		return false;
	}
	if( townData.phase !== "home" && townData.phase !== "corrupting" && townData.phase !== "corrupted" ) return false;
	if( townData.phase !== "home" && townData.faction === factionID )
	{
		pThief.SysMessage( "Use your stronghold stone to retrieve a completed sigil." );
		return false;
	}
	return CarryTownSigil( pThief, iTownStone, iSigil, false );
}

function CarryTownSigil( pUser, iTownStone, iSigil, corrupted )
{
	const townData = ReadFactionData( iTownStone );
	const memberData = ReadFactionData( pUser );
	iSigil.container = pUser.pack;
	if( iSigil.container !== pUser.pack ) return false;
	memberData.carriedTown = iSigil.serial;
	SaveFactionData( pUser, memberData );
	townData.carrier = pUser.serial;
	townData.faction = GetPlayerFaction( pUser );
	townData.phase = corrupted ? "returning" : "carried";
	townData.deadline = Date.now() + factionConfig.carryDuration;
	SaveFactionData( iTownStone, townData );
	pUser.SysMessage( "You are carrying a town sigil. Deliver it before the transport timer expires." );
	return true;
}

function DeliverFactionSigil( pUser, iStone )
{
	if( !IsNearFactionStone( pUser, iStone ) || !IsCarryingFactionSigil( pUser )) return;
	const iSigil = CalcItemFromSer( ReadFactionData( pUser ).carriedTown );
	const iTownStone = CalcItemFromSer( iSigil.more );
	if( !ValidateObject( iTownStone )) return;
	const townData = ReadFactionData( iTownStone );
	if( townData.carrier !== pUser.serial || townData.faction !== GetPlayerFaction( pUser ) || townData.deadline <= Date.now() ) return;
	if( iStone.sectionID === "faction_stone" && iStone.more === pUser.factionID && townData.phase === "carried" )
	{
		ClearSigilCarrier( townData );
		townData.phase = "corrupting";
		townData.deadline = Date.now() + GetSigilCorruptionDuration();
		SaveFactionData( iTownStone, townData );
		PlaceSigilAtStone( iSigil, iStone );
		pUser.SysMessage( "Sigil secured. Defend it until corruption is complete." );
	}
	else if( iStone.serial === iTownStone.serial && townData.phase === "returning" )
	{
		RemoveTownEmployees( iTownStone, townData );
		townData.owner = pUser.factionID;
		townData.tax = 0;
		townData.lastTaxChange = 0;
		townData.nextIncome = Date.now() + factionDay;
		townData.protectionUntil = Date.now() + factionConfig.townProtection;
		townData.sheriff = 0;
		townData.minister = 0;
		SaveFactionData( iTownStone, townData );
		ReturnTownSigil( iTownStone );
		iSigil.name = factionTowns[iTownStone.more - 1] + " Sigil";
		iTownStone.colour = GetFactionDefinition( pUser.factionID ).hue;
		iTownStone.Refresh();
		pUser.SysMessage( "Your faction now controls " + factionTowns[iTownStone.more - 1] + "." );
	}
}

function RetrieveCorruptedSigil( pUser, iStronghold, townID )
{
	if( !IsNearFactionStone( pUser, iStronghold ) || GetPlayerFaction( pUser ) !== iStronghold.more ||
		ReadFactionData( pUser ).carriedTown || ReadFactionData( pUser ).leaveAt || !ValidateObject( pUser.pack ) ||
		pUser.isCasting || pUser.frozen || pUser.isDisguised || pUser.isIncognito || pUser.isPolymorphed ) return;
	const iTownStone = FindTownStone( townID );
	if( !ValidateObject( iTownStone )) return;
	TickTownSigil( iTownStone );
	const townData = ReadFactionData( iTownStone );
	if( townData.phase !== "corrupted" || townData.faction !== pUser.factionID ) return;
	const iSigil = CalcItemFromSer( townData.sigil );
	if( ValidateObject( iSigil ) && iSigil.InRange( iStronghold, 2 )) CarryTownSigil( pUser, iTownStone, iSigil, true );
}

function onPickup( iPickedUp, pGrabber )
{
	// Physical sigils and stones are moved only by validated faction actions.
	return ![ "faction_stone", "faction_town_stone", "faction_sigil", "faction_trap" ].includes( iPickedUp.sectionID );
}

// Weekly commander elections. State is stored on each stronghold stone.
function EmptyElection()
{
	return { endsAt: Date.now() + factionConfig.electionDuration, candidates: [], votes: {} };
}

function ElectionPhase( election )
{
	const remainingTime = election.endsAt - Date.now();
	if( remainingTime <= factionConfig.votingDuration ) return "Voting";
	if( remainingTime <= factionConfig.votingDuration + factionConfig.campaignDuration ) return "Campaigning";
	return "Pending";
}

function UpdateFactionElection( iStone )
{
	const factionData = ReadFactionData( iStone );
	CleanFactionMembers( iStone, factionData );
	if( !factionData.election ) factionData.election = EmptyElection();
	const election = factionData.election;
	if( Date.now() >= election.endsAt )
	{
		let winnerSerial = 0;
		let highestVotes = 0;
		for( let candidateSerial of election.candidates )
		{
			if( factionData.members.indexOf( candidateSerial ) === -1 ) continue;
			let totalVotes = 0;
			for( let voterSerial of Object.keys( election.votes ))
			{
				if( factionData.members.indexOf( Number( voterSerial )) !== -1 && election.votes[voterSerial] === candidateSerial ) ++totalVotes;
			}
			if( totalVotes > highestVotes || ( totalVotes === highestVotes && totalVotes > 0 && candidateSerial === factionData.commander ))
			{
				highestVotes = totalVotes;
				winnerSerial = candidateSerial;
			}
		}
		if( winnerSerial ) factionData.commander = winnerSerial;
		factionData.election = EmptyElection();
	}
	SaveFactionData( iStone, factionData );
	return factionData;
}

function RegisterFactionCandidate( pUser, iStone )
{
	const factionData = UpdateFactionElection( iStone );
	const election = factionData.election;
	if( ElectionPhase( election ) !== "Campaigning" || election.candidates.length >= 10 || election.candidates.indexOf( pUser.serial ) !== -1 ||
		( GetFactionRank( pUser ) < factionConfig.candidateRank && factionData.commander !== pUser.serial )) return;
	election.candidates.push( pUser.serial );
	SaveFactionData( iStone, factionData );
}

function VoteForFactionCommander( pUser, iStone, candidateSerial )
{
	const factionData = UpdateFactionElection( iStone );
	const election = factionData.election;
	if( ElectionPhase( election ) !== "Voting" || election.votes[pUser.serial] || election.candidates.indexOf( candidateSerial ) === -1 ||
		factionData.members.indexOf( candidateSerial ) === -1 ) return;
	election.votes[pUser.serial] = candidateSerial;
	SaveFactionData( iStone, factionData );
	pUser.SysMessage( "Your faction election vote has been recorded." );
}

// Original UOX3-style faction gumps. Replies are validated against their live stone.
function CreateFactionGump( title, height )
{
	const factionGump = new Gump;
	factionGump.AddPage( 0 );
	factionGump.AddBackground( 0, 0, 520, height, 5054 );
	factionGump.AddText( 22, 16, 0x0481, title );
	return factionGump;
}

function AddFactionButton( factionGump, xPos, yPos, buttonID, label )
{
	factionGump.AddButton( xPos, yPos, 4005, 4007, 1, 0, buttonID );
	factionGump.AddText( xPos + 34, yPos, 0, label );
}

function SendFactionGump( pUser, factionGump, menuContext )
{
	factionMenus.set( pUser.serial, menuContext );
	factionGump.Send( pUser.socket );
	factionGump.Free();
}

function DisplayFactionMenu( pUser )
{
	if( !IsFactionPlayer( pUser ) || !pUser.socket || pUser.dead ) return;
	if( !FactionsEnabled() )
	{
		pUser.SysMessage( "Factions are disabled on this shard or in this era." );
		return;
	}
	CompleteFactionLeave( pUser );
	const factionGump = CreateFactionGump( "Faction Overview", 400 );
	const factionID = GetPlayerFaction( pUser );
	const memberData = ReadFactionData( pUser );
	factionGump.AddText( 22, 50, 0, factionID ? "Faction: " + GetFactionName( factionID ) : "You have not joined a faction." );
	if( factionID )
	{
		factionGump.AddText( 22, 78, 0, "Rank: " + GetFactionRank( pUser ) + "    Kill points: " + ( Number( memberData.points ) || 0 ));
		const myGuild = pUser.guild;
		if( IsFactionGuildMember( pUser, myGuild ) && GetGuildFactionID( myGuild ))
		{
			if( IsFactionGuildmaster( pUser, myGuild )) AddFactionButton( factionGump, 22, 110, 1, ReadGuildFactionState( myGuild ).leaveAt ? "Cancel guild resignation" : "Resign guild from faction" );
			else factionGump.AddText( 22, 110, 0, "Enlisted through your guild." );
		}
		else AddFactionButton( factionGump, 22, 110, 1, memberData.leaveAt ? "Cancel resignation" : "Resign from faction" );
	}
	else
	{
		factionGump.AddText( 22, 78, 0, "Visit a faction stronghold stone in Felucca to enlist." );
	}
	if( factionID ) AddFactionButton( factionGump, 260, 110, 3, "Merchant titles" );
	factionGump.AddText( 22, 154, 0x0481, "Town control" );
	for( let townIndex = 0; townIndex < factionTowns.length; ++townIndex )
	{
		const iTownStone = FindTownStone( townIndex + 1 );
		const townData = ReadFactionData( iTownStone );
		factionGump.AddText( 22, 182 + townIndex * 24, 0, factionTowns[townIndex] + ": " + ( ValidateObject( iTownStone ) ? GetFactionName( townData.owner ) : "Not placed" ));
	}
	SendFactionGump( pUser, factionGump, { page: "overview" });
}

function DisplayStrongholdMenu( pUser, iStone )
{
	const factionGump = CreateFactionGump( iStone.name, 520 );
	const factionID = GetPlayerFaction( pUser );
	const factionData = UpdateFactionElection( iStone );
	const pCommander = factionData.commander ? CalcCharFromSer( factionData.commander ) : null;
	factionGump.AddText( 22, 50, 0, "Members: " + factionData.members.length );
	factionGump.AddText( 260, 50, 0, "Guilds: " + GetGuilds().filter( listedGuild => GetGuildFactionID( listedGuild ) === iStone.more ).length );
	factionGump.AddText( 22, 75, 0, "Commander: " + ( IsFactionPlayer( pCommander ) ? pCommander.name : "None" ));
	const myGuild = pUser.guild;
	if( factionID === 0 && myGuild && !GetGuildFactionID( myGuild ))
	{
		if( IsFactionGuildmaster( pUser, myGuild )) AddFactionButton( factionGump, 22, 110, 10, "Enlist guild in this faction" );
		else factionGump.AddText( 22, 110, 0, "Your guildmaster must enlist the guild." );
	}
	else if( factionID === 0 )
	{
		if( !myGuild ) AddFactionButton( factionGump, 22, 110, 10, "Join this faction" );
	}
	else if( factionID === iStone.more )
	{
		AddFactionButton( factionGump, 22, 110, 11, "Commander election" );
		if( IsCarryingFactionSigil( pUser )) AddFactionButton( factionGump, 22, 145, 12, "Deposit carried sigil" );
		let yPos = 190;
		for( let townIndex = 0; townIndex < factionTowns.length; ++townIndex )
		{
			const iTownStone = FindTownStone( townIndex + 1 );
			const townData = ReadFactionData( iTownStone );
			if( townData.faction !== factionID ) continue;
			if( townData.phase === "corrupted" ) AddFactionButton( factionGump, 22, yPos, 100 + townIndex, "Retrieve " + factionTowns[townIndex] + " sigil" );
			else if( townData.phase === "corrupting" ) factionGump.AddText( 22, yPos, 0, factionTowns[townIndex] + ": corruption in progress" );
			else continue;
			yPos += 26;
		}
	}
	if( factionID === iStone.more )
	{
		factionGump.AddText( 260, 75, 0, "Treasury: " + ( factionData.treasury || 0 ) + " silver" );
		AddFactionButton( factionGump, 22, 420, 13, "Merchant titles" );
		AddFactionButton( factionGump, 260, 420, 14, "Place faction trap" );
		if( myGuild && !GetGuildFactionID( myGuild ) && IsFactionGuildmaster( pUser, myGuild )) AddFactionButton( factionGump, 22, 450, 10, "Enlist guild in this faction" );
	}
	AddFactionButton( factionGump, 22, 480, 2, "Faction overview" );
	SendFactionGump( pUser, factionGump, { page: "stronghold", stone: iStone.serial });
}

function DisplayElectionMenu( pUser, iStone )
{
	const factionData = UpdateFactionElection( iStone );
	const election = factionData.election;
	const factionGump = CreateFactionGump( "Commander Election", 420 );
	const phase = ElectionPhase( election );
	factionGump.AddText( 22, 50, 0, "Election stage: " + phase );
	if( phase === "Campaigning" ) AddFactionButton( factionGump, 22, 83, 20, "Register as a candidate" );
	for( let candidateIndex = 0; candidateIndex < election.candidates.length; ++candidateIndex )
	{
		const pCandidate = CalcCharFromSer( election.candidates[candidateIndex] );
		if( !IsFactionPlayer( pCandidate ) || GetPlayerFaction( pCandidate ) !== iStone.more ) continue;
		if( phase === "Voting" && !election.votes[pUser.serial] ) AddFactionButton( factionGump, 22, 115 + candidateIndex * 25, 200 + candidateIndex, "Vote for " + pCandidate.name );
		else factionGump.AddText( 22, 115 + candidateIndex * 25, 0, pCandidate.name );
	}
	AddFactionButton( factionGump, 22, 380, 21, "Back" );
	SendFactionGump( pUser, factionGump, { page: "election", stone: iStone.serial, candidates: election.candidates.slice(), endsAt: election.endsAt });
}

function DisplayTownMenu( pUser, iTownStone )
{
	TickTownSigil( iTownStone );
	const townData = ReadFactionData( iTownStone );
	const factionGump = CreateFactionGump( iTownStone.name, 650 );
	factionGump.AddText( 22, 50, 0, "Controlling faction: " + GetFactionName( townData.owner ));
	factionGump.AddText( 22, 82, 0, "Sigil status: " + townData.phase );
	const pSheriff = townData.sheriff ? CalcCharFromSer( townData.sheriff ) : null;
	const pMinister = townData.minister ? CalcCharFromSer( townData.minister ) : null;
	factionGump.AddText( 22, 112, 0, "Sheriff: " + ( IsFactionPlayer( pSheriff ) ? pSheriff.name : "None" ));
	factionGump.AddText( 22, 138, 0, "Finance minister: " + ( IsFactionPlayer( pMinister ) ? pMinister.name : "None" ));
	if( IsCarryingFactionSigil( pUser )) AddFactionButton( factionGump, 22, 168, 30, "Return corrupted sigil" );
	const iStronghold = FindFactionStone( townData.owner );
	if( ValidateObject( iStronghold ) && townData.owner === GetPlayerFaction( pUser ) && ReadFactionData( iStronghold ).commander === pUser.serial )
	{
		AddFactionButton( factionGump, 22, 202, 31, "Appoint sheriff" );
		AddFactionButton( factionGump, 22, 236, 32, "Appoint finance minister" );
	}
	if( townData.owner && townData.owner === GetPlayerFaction( pUser ))
	{
		factionGump.AddText( 22, 272, 0, "Treasury: " + ( townData.treasury || 0 ) + " silver   Tax: " + ( townData.tax || 0 ) + "%" );
		if( HasTownOffice( pUser, townData, "minister" ))
		{
			AddFactionButton( factionGump, 22, 302, 33, "Lower tax" );
			AddFactionButton( factionGump, 260, 302, 34, "Raise tax" );
			AddFactionButton( factionGump, 22, 334, 35, "Hire blacksmith" );
			AddFactionButton( factionGump, 260, 334, 36, "Hire mage" );
			AddFactionButton( factionGump, 22, 366, 37, "Dismiss vendor" );
			AddFactionButton( factionGump, 260, 366, 42, "Send 1000 silver to faction" );
			AddFactionButton( factionGump, 22, 478, 43, "Request 1000 faction silver" );
			AddFactionButton( factionGump, 260, 478, 44, "Hire horse breeder" );
			AddFactionButton( factionGump, 22, 510, 45, "Hire tailor" );
			AddFactionButton( factionGump, 260, 510, 46, "Hire bowyer" );
		}
		if( HasTownOffice( pUser, townData, "sheriff" ))
		{
			AddFactionButton( factionGump, 22, 398, 38, "Hire guard" );
			AddFactionButton( factionGump, 260, 398, 39, "Dismiss guard" );
			AddFactionButton( factionGump, 260, 446, 41, "Place town trap" );
		}
		AddFactionButton( factionGump, 22, 446, 40, "Donate 1000 silver" );
		const employees = townData.employees || [];
		factionGump.AddText( 22, 560, 0, "Guards: " + employees.filter( employee => employee.role === "guard" ).length + "/" + factionConfig.maxGuards + "    Vendors: " + employees.filter( employee => employee.role === "vendor" ).length + "/" + factionConfig.maxVendors );
	}
	SendFactionGump( pUser, factionGump, { page: "town", stone: iTownStone.serial });
}

function onUseChecked( pUser, iUsed )
{
	if( ![ "faction_stone", "faction_town_stone", "faction_sigil", "faction_trap" ].includes( iUsed.sectionID )) return true;
	if( !IsNearFactionStone( pUser, iUsed ) || !FactionsEnabled() ) return false;
	if( iUsed.sectionID === "faction_stone" ) DisplayStrongholdMenu( pUser, iUsed );
	else if( iUsed.sectionID === "faction_town_stone" ) DisplayTownMenu( pUser, iUsed );
	else if( iUsed.sectionID === "faction_sigil" ) pUser.SysMessage( "Use the Stealing skill to take an enemy sigil." );
	return false;
}

function onGumpPress( pSocket, buttonID, gumpData )
{
	const pUser = pSocket.currentChar;
	if( !IsFactionPlayer( pUser ) || pUser.dead || !FactionsEnabled() ) return;
	const menuContext = factionMenus.get( pUser.serial );
	factionMenus.delete( pUser.serial );
	if( !menuContext || !buttonID ) return;
	if( menuContext.page === "guildleave" )
	{
		if( buttonID === 17 && pUser.guild && pUser.guild.id === menuContext.guildID && TriggerEvent( 7510, "GetGuildKey", pUser.guild ) === menuContext.guildKey && IsFactionGuildmaster( pUser, pUser.guild )) GuildFactionLeaveRequest( pUser, pUser.guild );
		DisplayFactionMenu( pUser );
		return;
	}
	if( menuContext.page === "overview" )
	{
		if( buttonID === 1 && IsFactionGuildmaster( pUser, pUser.guild ) && GetGuildFactionID( pUser.guild ))
		{
			const factionGump = CreateFactionGump( "Confirm guild faction resignation", 185 );
			const guildFaction = ReadGuildFactionState( pUser.guild );
			factionGump.AddText( 22, 55, 0, guildFaction.leaveAt ? "Cancel your guild’s faction resignation?" : "Resign your entire guild from its faction?" );
			AddFactionButton( factionGump, 22, 110, 17, "Confirm" );
			AddFactionButton( factionGump, 260, 110, 18, "Cancel" );
			SendFactionGump( pUser, factionGump, { page: "guildleave", guildID: pUser.guild.id, guildKey: TriggerEvent( 7510, "GetGuildKey", pUser.guild ) });
			return;
		}
		if( buttonID === 3 )
		{
			TriggerEvent( 7512, "DisplayFactionMerchantTitles", pUser );
			return;
		}
		if( buttonID === 1 ) FactionLeaveRequest( pUser );
		DisplayFactionMenu( pUser );
		return;
	}
	const iStone = CalcItemFromSer( menuContext.stone );
	if( !IsNearFactionStone( pUser, iStone )) return;
	if( buttonID === 2 )
	{
		DisplayFactionMenu( pUser );
		return;
	}
	if( menuContext.page === "guildenlist" )
	{
		if( iStone.sectionID !== "faction_stone" || !pUser.guild || pUser.guild.id !== menuContext.guildID || TriggerEvent( 7510, "GetGuildKey", pUser.guild ) !== menuContext.guildKey ) return;
		if( buttonID === 15 ) JoinGuildFaction( pUser, iStone );
		DisplayStrongholdMenu( pUser, iStone );
		return;
	}
	if( menuContext.page === "traps" )
	{
		if( !CanPlaceFactionTrap( pUser, iStone ) || buttonID < 300 || buttonID >= 300 + factionTrapTypes.length ) return;
		factionMenus.set( pUser.serial, { page: "trap", stone: iStone.serial, trapType: buttonID - 300 });
		pSocket.CustomTarget( 0, "Select a nearby ground tile for the trap." );
		return;
	}
	if( menuContext.page === "stronghold" && iStone.sectionID === "faction_stone" )
	{
		if( buttonID === 10 )
		{
			JoinFaction( pUser, iStone );
			if( factionMenus.has( pUser.serial )) return;
		}
		else if( GetPlayerFaction( pUser ) === iStone.more )
		{
			if( buttonID === 11 )
			{
				DisplayElectionMenu( pUser, iStone );
				return;
			}
			if( buttonID === 13 )
			{
				TriggerEvent( 7512, "DisplayFactionMerchantTitles", pUser );
				return;
			}
			if( buttonID === 14 )
			{
				DisplayTrapMenu( pUser, iStone );
				return;
			}
			if( buttonID === 12 ) DeliverFactionSigil( pUser, iStone );
			else if( buttonID >= 100 && buttonID < 100 + factionTowns.length ) RetrieveCorruptedSigil( pUser, iStone, buttonID - 99 );
		}
		DisplayStrongholdMenu( pUser, iStone );
	}
	else if( menuContext.page === "election" && iStone.sectionID === "faction_stone" && GetPlayerFaction( pUser ) === iStone.more )
	{
		if( buttonID === 21 )
		{
			DisplayStrongholdMenu( pUser, iStone );
			return;
		}
		if( ReadFactionData( pUser ).leaveAt ) return;
		if( buttonID === 20 ) RegisterFactionCandidate( pUser, iStone );
		else if( buttonID >= 200 && buttonID < 200 + menuContext.candidates.length && ReadFactionData( iStone ).election.endsAt === menuContext.endsAt )
			VoteForFactionCommander( pUser, iStone, menuContext.candidates[buttonID - 200] );
		DisplayElectionMenu( pUser, iStone );
	}
	else if( menuContext.page === "town" && iStone.sectionID === "faction_town_stone" )
	{
		if( buttonID === 41 && HasTownOffice( pUser, ReadFactionData( iStone ), "sheriff" ))
		{
			DisplayTrapMenu( pUser, iStone );
			return;
		}
		if(( buttonID >= 33 && buttonID <= 40 ) || ( buttonID >= 42 && buttonID <= 46 )) HandleTownAction( pUser, iStone, buttonID );
		else if( buttonID === 30 ) DeliverFactionSigil( pUser, iStone );
		else if( buttonID === 31 || buttonID === 32 )
		{
			const townData = ReadFactionData( iStone );
			const iStronghold = FindFactionStone( townData.owner );
			if( townData.owner === GetPlayerFaction( pUser ) && ValidateObject( iStronghold ) && ReadFactionData( iStronghold ).commander === pUser.serial )
			{
				factionMenus.set( pUser.serial, { page: "appointment", stone: iStone.serial, office: buttonID === 31 ? "sheriff" : "minister" });
				pSocket.CustomTarget( 0, "Select a member of your faction to appoint." );
				return;
			}
		}
		DisplayTownMenu( pUser, iStone );
	}
}

function onCallback0( pSocket, pTarget )
{
	const pUser = pSocket.currentChar;
	if( !IsFactionPlayer( pUser ) || pSocket.GetByte( 11 ) === 255 ) return;
	const menuContext = factionMenus.get( pUser.serial );
	factionMenus.delete( pUser.serial );
	if( !FactionsEnabled() || !menuContext ) return;
	if( menuContext.page === "trap" )
	{
		const iStronghold = CalcItemFromSer( menuContext.stone );
		if( !IsNearFactionStone( pUser, iStronghold )) return;
		if( iStronghold.sectionID === "faction_town_stone" )
		{
			if( menuContext.page !== "trap" || !HasTownOffice( pUser, ReadFactionData( iStronghold ), "sheriff" )) return;
			const iFactionStone = FindFactionStone( GetPlayerFaction( pUser ));
			if( ValidateObject( iFactionStone )) PlaceFactionTrap( pUser, iFactionStone, pSocket, pTarget, menuContext.trapType, iStronghold.more );
			return;
		}
		if( iStronghold.sectionID !== "faction_stone" || GetPlayerFaction( pUser ) !== iStronghold.more ) return;
		PlaceFactionTrap( pUser, iStronghold, pSocket, pTarget, menuContext.trapType, 0 );
		return;
	}
	if( menuContext.page !== "appointment" || !IsFactionPlayer( pTarget )) return;
	const iStone = CalcItemFromSer( menuContext.stone );
	if( !IsNearFactionStone( pUser, iStone )) return;
	const townData = ReadFactionData( iStone );
	const iStronghold = FindFactionStone( townData.owner );
	if( !townData.owner || GetPlayerFaction( pUser ) !== townData.owner || GetPlayerFaction( pTarget ) !== townData.owner ||
		!ValidateObject( iStronghold ) || ReadFactionData( iStronghold ).commander !== pUser.serial ) return;
	townData[menuContext.office] = pTarget.serial;
	SaveFactionData( iStone, townData );
	DisplayTownMenu( pUser, iStone );
}

// Town economics, equipment, traps and world placement.
const factionDay = 24 * 60 * 60 * 1000;
const factionTrapTypes =
[
	{ name: "Spike trap", damageMin: 25, damageMax: 45, damageType: 0 },
	{ name: "Explosion trap", damageMin: 30, damageMax: 50, damageType: 4 },
	{ name: "Poison trap", damageMin: 8, damageMax: 15, damageType: 0, poison: 2 }
];
const factionStrongholdLocations =
[
	[ 1401, 1625, 28 ], // Britain castle
	[ 4442, 1122, 5 ], // Moonglow
	[ 1172, 2593, 0 ], // Southwestern Felucca
	[ 969, 768, 0 ] // Northern Felucca
];
const factionTownLocations =
[
	[ 1475, 1645, 20 ], [ 3728, 2160, 0 ], [ 2505, 560, 0 ], [ 4469, 1176, 8 ],
	[ 601, 2171, 0 ], [ 1819, 2825, 0 ], [ 2896, 673, 0 ], [ 660, 816, 0 ]
];

function EnsureFactionWorld( forcePlacement )
{
	if( !FactionsEnabled() || ( !forcePlacement && !GetServerSetting( "FactionAutoPlace" ) )) return;
	factionStonesLoaded = false;
	LoadFactionStones();
	for( let locationIndex = 0; locationIndex < factionStrongholdLocations.length; ++locationIndex )
	{
		if( !ValidateObject( FindFactionStone( locationIndex + 1 ))) CreateWorldFactionStone( true, locationIndex + 1, factionStrongholdLocations[locationIndex] );
	}
	for( let locationIndex = 0; locationIndex < factionTownLocations.length; ++locationIndex )
	{
		if( !ValidateObject( FindTownStone( locationIndex + 1 ))) CreateWorldFactionStone( false, locationIndex + 1, factionTownLocations[locationIndex] );
	}
}

function CreateWorldFactionStone( isStronghold, stoneID, location )
{
	if( !IsValidMapLocation( location[0], location[1], 0 ))
	{
		Console.Log( "Faction world placement skipped invalid location: " + location.join( "," ));
		return;
	}
	const iStone = CreateDFNItem( null, null, isStronghold ? "faction_stone" : "faction_town_stone", 1, "ITEM", false );
	if( !ValidateObject( iStone )) return;
	iStone.sectionID = isStronghold ? "faction_stone" : "faction_town_stone";
	iStone.more = stoneID;
	iStone.SetLocation( location[0], location[1], location[2], 0, 0 );
	if( isStronghold )
	{
		iStone.name = GetFactionName( stoneID ) + " Stronghold Stone";
		iStone.colour = GetFactionDefinition( stoneID ).hue;
		SaveFactionData( iStone, { members: [], commander: 0, election: EmptyElection() });
	}
	else
	{
		iStone.name = factionTowns[stoneID - 1] + " Town Stone";
		SaveFactionData( iStone, { owner: 0, phase: "home", faction: 0, carrier: 0, sigil: 0, deadline: 0, protectionUntil: 0, sheriff: 0, minister: 0, treasury: 0, tax: 0, employees: [] });
		EnsureTownSigil( iStone );
	}
	RegisterFactionStone( iStone );
	StartFactionStoneTimer( iStone );
	iStone.Refresh();
}

function HasTownOffice( pUser, townData, office )
{
	if( !townData.owner || GetPlayerFaction( pUser ) !== townData.owner || ReadFactionData( pUser ).leaveAt ) return false;
	const iStronghold = FindFactionStone( townData.owner );
	return townData[office] === pUser.serial || ( ValidateObject( iStronghold ) && ReadFactionData( iStronghold ).commander === pUser.serial );
}

function RemoveTownEmployees( iTownStone, townData )
{
	const saveData = !townData;
	if( saveData ) townData = ReadFactionData( iTownStone );
	for( let employee of townData.employees || [] )
	{
		const pEmployee = CalcCharFromSer( employee.serial );
		if( ValidateObject( pEmployee ) && pEmployee.npc && ReadFactionData( pEmployee ).town === iTownStone.more ) pEmployee.Delete();
	}
	townData.employees = [];
	if( saveData ) SaveFactionData( iTownStone, townData );
}

function TickTownEconomy( iTownStone )
{
	const townData = ReadFactionData( iTownStone );
	if( !townData.owner ) return;
	const currentTime = Date.now();
	townData.treasury = Math.max( 0, Number( townData.treasury ) || 0 );
	townData.tax = Math.max( -30, Math.min( 30, Number( townData.tax ) || 0 ));
	townData.employees = ( townData.employees || [] ).filter( employee =>
	{
		const pEmployee = CalcCharFromSer( employee.serial );
		return ValidateObject( pEmployee ) && pEmployee.npc && !pEmployee.dead && pEmployee.factionID === townData.owner && ReadFactionData( pEmployee ).town === iTownStone.more;
	});
	for( let office of [ "sheriff", "minister" ] )
	{
		if( townData[office] && GetPlayerFaction( CalcCharFromSer( townData[office] )) !== townData.owner ) townData[office] = 0;
	}
	if( !townData.nextIncome ) townData.nextIncome = currentTime + factionDay;
	if( currentTime >= townData.nextIncome )
	{
		// Limit catch-up to a single settlement after lengthy downtime.
		townData.nextIncome = currentTime + factionDay;
		townData.treasury = Math.min( factionConfig.maxTownTreasury, townData.treasury + Math.floor( factionConfig.townIncome * ( 100 + townData.tax ) / 100 ));
		townData.employees = townData.employees.filter( employee =>
		{
			const upkeep = employee.role === "guard" ? factionConfig.guardUpkeep : factionConfig.vendorUpkeep;
			if( townData.treasury >= upkeep )
			{
				townData.treasury -= upkeep;
				return true;
			}
			const pEmployee = CalcCharFromSer( employee.serial );
			if( ValidateObject( pEmployee )) pEmployee.Delete();
			return false;
		});
	}
	SaveFactionData( iTownStone, townData );
}

function HandleTownAction( pUser, iTownStone, buttonID )
{
	TickTownEconomy( iTownStone );
	const townData = ReadFactionData( iTownStone );
	if( !townData.owner || GetPlayerFaction( pUser ) !== townData.owner || ReadFactionData( pUser ).leaveAt ) return;
	if( buttonID === 40 )
	{
		if( townData.treasury <= factionConfig.maxTownTreasury - 1000 && SpendFactionSilver( pUser, 1000 )) townData.treasury += 1000;
	}
	else if( buttonID === 42 || buttonID === 43 )
	{
		if( !HasTownOffice( pUser, townData, "minister" )) return;
		const iStronghold = FindFactionStone( townData.owner );
		if( !ValidateObject( iStronghold )) return;
		const factionData = ReadFactionData( iStronghold );
		factionData.treasury = Number( factionData.treasury ) || 0;
		if( buttonID === 42 && townData.treasury >= 1000 && factionData.treasury <= factionConfig.maxTownTreasury - 1000 )
		{
			townData.treasury -= 1000;
			factionData.treasury += 1000;
		}
		else if( buttonID === 43 && factionData.commander === pUser.serial && factionData.treasury >= 1000 && townData.treasury <= factionConfig.maxTownTreasury - 1000 )
		{
			factionData.treasury -= 1000;
			townData.treasury += 1000;
		}
		else
		{
			pUser.SysMessage( "The transfer is not available or requires the faction commander." );
			return;
		}
		SaveFactionData( iStronghold, factionData );
	}
	else if( buttonID === 33 || buttonID === 34 )
	{
		if( !HasTownOffice( pUser, townData, "minister" )) return;
		if( ( townData.lastTaxChange || 0 ) + factionConfig.taxDelay > Date.now() )
		{
			pUser.SysMessage( "Town taxes may only be changed every twelve hours." );
			return;
		}
		const newTax = Math.max( -30, Math.min( 30, townData.tax + ( buttonID === 33 ? -10 : 10 )));
		if( newTax === townData.tax ) return;
		townData.tax = newTax;
		townData.lastTaxChange = Date.now();
	}
	else
	{
		const isGuard = buttonID === 38 || buttonID === 39;
		if( !HasTownOffice( pUser, townData, isGuard ? "sheriff" : "minister" )) return;
		const role = isGuard ? "guard" : "vendor";
		const employees = townData.employees.filter( employee => employee.role === role );
		if( buttonID === 37 || buttonID === 39 )
		{
			if( !employees.length ) return;
			const employee = employees[employees.length - 1];
			const pEmployee = CalcCharFromSer( employee.serial );
			if( ValidateObject( pEmployee )) pEmployee.Delete();
			townData.employees = townData.employees.filter( entry => entry.serial !== employee.serial );
		}
		else
		{
			const price = isGuard ? factionConfig.guardHirePrice : factionConfig.vendorHirePrice;
			if( employees.length >= ( isGuard ? factionConfig.maxGuards : factionConfig.maxVendors ) || townData.treasury < price )
			{
				pUser.SysMessage( "The town lacks the silver or available personnel slots." );
				return;
			}
			const vendorSections = { 35: "faction_blacksmith", 36: "faction_mage", 44: "faction_horse_breeder", 45: "faction_tailor", 46: "faction_bowyer" };
			const npcSection = isGuard ? "faction_guard" : vendorSections[buttonID];
			if( !npcSection ) return;
			const pEmployee = SpawnNPC( npcSection, pUser.x, pUser.y, pUser.z, 0, 0, false );
			if( !ValidateObject( pEmployee )) return;
			pEmployee.factionID = townData.owner;
			pEmployee.wandertype = 0;
			if( isGuard )
			{
				pEmployee.aitype = 5;
				pEmployee.vulnerable = true;
			}
			if( !pEmployee.scriptTriggers.includes( factionScript )) pEmployee.AddScriptTrigger( factionScript );
			SaveFactionData( pEmployee, { role: role, town: iTownStone.more, kind: npcSection });
			townData.employees.push( { serial: pEmployee.serial, role: role });
			townData.treasury -= price;
		}
	}
	SaveFactionData( iTownStone, townData );
}

function onAICombatTarget( pGuard, pTarget )
{
	return ReadFactionData( pGuard ).role === "guard" && onFactionEnemy( pGuard, pTarget );
}

function onFactionVendorTax( pVendor )
{
	if( !FactionsEnabled() || !ValidateObject( pVendor ) || !pVendor.npc || pVendor.worldnumber !== 0 || pVendor.instanceID !== 0 ) return 0;
	const employeeData = ReadFactionData( pVendor );
	if( employeeData.role === "vendor" ) return Number( ReadFactionData( FindTownStone( employeeData.town )).tax ) || 0;
	const vendorRegion = pVendor.region;
	if( !vendorRegion ) return 0;
	for( let townIndex = 0; townIndex < factionTowns.length; ++townIndex )
	{
		const iTownStone = FindTownStone( townIndex + 1 );
		if( !ValidateObject( iTownStone ) || !iTownStone.region || vendorRegion.id !== iTownStone.region.id || !pVendor.InRange( iTownStone, 120 )) continue;
		const townData = ReadFactionData( iTownStone );
		if( townData.owner ) return Number( townData.tax ) || 0;
	}
	return 0;
}

function SpendFactionSilver( pUser, amount )
{
	if( !ValidateObject( pUser.pack ) || pUser.ResourceCount( 0x0EF2, 0x0482 ) < amount )
	{
		pUser.SysMessage( "You do not have enough faction silver." );
		return false;
	}
	return pUser.UseResource( amount, 0x0EF2, 0x0482 ) === amount;
}

function ApplyFactionSkillLoss( pVictim )
{
	pVictim.factionSkillLossPercent = factionConfig.skillLossPercent;
	pVictim.factionSkillLossUntil = Math.floor( Date.now() / 1000 ) + factionConfig.skillLossDuration;
	pVictim.StartTimer( factionConfig.skillLossDuration * 1000, 3, factionScript );
	if( pVictim.socket ) pVictim.SysMessage( "You have suffered temporary faction skill loss." );
}

function IsInFactionBackpack( pUser, iItem )
{
	if( !ValidateObject( pUser.pack )) return false;
	let iContainer = iItem.container;
	while( ValidateObject( iContainer ) && iContainer.isItem )
	{
		if( iContainer.serial === pUser.pack.serial ) return true;
		iContainer = iContainer.container;
	}
	return false;
}

function ApplyFactionEquipmentImbuing( pUser, iEquipment, price, hue )
{
	const factionID = GetPlayerFaction( pUser );
	if( !factionID || ReadFactionData( pUser ).leaveAt || !ValidateObject( iEquipment ) || !iEquipment.isItem ||
		!IsInFactionBackpack( pUser, iEquipment ) || iEquipment.isNewbie || ReadFactionData( iEquipment ).role ) return false;
	const definition = GetFactionDefinition( factionID );
	if( !Number.isInteger( price ) || price <= 0 || ( hue !== definition.hue && hue !== definition.secondaryHue )) return false;
	if( !SpendFactionSilver( pUser, price )) return false;
	SaveFactionData( iEquipment, { role: "equipment", faction: factionID, expires: Date.now() + factionConfig.imbueDuration, originalHue: iEquipment.colour });
	iEquipment.colour = hue;
	iEquipment.isNewbie = true;
	iEquipment.AddScriptTrigger( factionScript );
	iEquipment.StartTimer( factionConfig.tickInterval, 2, factionScript );
	iEquipment.Refresh();
	pUser.SysMessage( "Your equipment is faction imbued for " + Math.ceil( factionConfig.imbueDuration / factionDay ) + " days." );
	return true;
}

function EndFactionImbuing( iEquipment, equipmentData )
{
	iEquipment.colour = equipmentData.originalHue;
	iEquipment.isNewbie = false;
	SaveFactionData( iEquipment, {} );
	iEquipment.RemoveScriptTrigger( factionScript );
	iEquipment.Refresh();
}

function onEquipAttempt( pEquipper, iEquipment )
{
	const equipmentData = ReadFactionData( iEquipment );
	if( equipmentData.role !== "equipment" ) return true;
	if( !FactionsEnabled() || equipmentData.expires <= Date.now() )
	{
		EndFactionImbuing( iEquipment, equipmentData );
		return true;
	}
	if( GetPlayerFaction( pEquipper ) !== equipmentData.faction ) return false;
	let equippedCount = 0;
	for( let layer = 1; layer <= 24; ++layer )
	{
		const iEquipped = pEquipper.FindItemLayer( layer );
		if( ValidateObject( iEquipped ) && iEquipped.serial !== iEquipment.serial && ReadFactionData( iEquipped ).role === "equipment" ) ++equippedCount;
	}
	if( equippedCount >= Math.max( 1, Math.ceil( GetFactionRank( pEquipper ) / 2 )))
	{
		pEquipper.SysMessage( "Your faction rank does not permit another imbued item." );
		return false;
	}
	return true;
}

function CanPlaceFactionTrap( pUser, iStone )
{
	if( !FactionsEnabled() || !IsNearFactionStone( pUser, iStone ) || ReadFactionData( pUser ).leaveAt ) return false;
	if( iStone.sectionID === "faction_stone" ) return GetPlayerFaction( pUser ) === iStone.more;
	return iStone.sectionID === "faction_town_stone" && HasTownOffice( pUser, ReadFactionData( iStone ), "sheriff" );
}

function DisplayTrapMenu( pUser, iStone )
{
	if( !CanPlaceFactionTrap( pUser, iStone )) return;
	const factionGump = CreateFactionGump( "Faction Traps", 220 );
	factionGump.AddText( 22, 48, 0, "Cost: " + factionConfig.trapPrice + " silver per trap" );
	for( let trapIndex = 0; trapIndex < factionTrapTypes.length; ++trapIndex )
		AddFactionButton( factionGump, 22, 78 + trapIndex * 33, 300 + trapIndex, factionTrapTypes[trapIndex].name );
	SendFactionGump( pUser, factionGump, { page: "traps", stone: iStone.serial });
}

function PlaceFactionTrap( pUser, iStronghold, pSocket, pTarget, trapType, townID )
{
	if( !Number.isInteger( trapType ) || !factionTrapTypes[trapType] ) return;
	if( pUser.skills.tinkering < 800 || ReadFactionData( pUser ).leaveAt )
	{
		pUser.SysMessage( "You must have at least 80 Tinkering to place a faction trap." );
		return;
	}
	if( ValidateObject( pTarget )) return;
	const targetX = pSocket.GetWord( 11 );
	const targetY = pSocket.GetWord( 13 );
	const targetZ = pSocket.GetSByte( 16 );
	if( Math.abs( targetX - pUser.x ) > 2 || Math.abs( targetY - pUser.y ) > 2 || Math.abs( targetZ - pUser.z ) > 5 || !IsValidMapLocation( targetX, targetY, 0 )) return;
	const strongholdData = ReadFactionData( iStronghold );
	strongholdData.traps = ( strongholdData.traps || [] ).filter( trapSerial => ValidateObject( CalcItemFromSer( trapSerial )));
	if( strongholdData.traps.length >= factionConfig.maxTraps || !SpendFactionSilver( pUser, factionConfig.trapPrice )) return;
	const iTrap = CreateDFNItem( null, null, "faction_trap", 1, "ITEM", false );
	if( !ValidateObject( iTrap ))
	{
		CreateDFNItem( pSocket, pUser, "faction_silver", factionConfig.trapPrice, "ITEM", true );
		return;
	}
	iTrap.sectionID = "faction_trap";
	iTrap.SetLocation( targetX, targetY, targetZ, 0, 0 );
	iTrap.name = "Faction " + factionTrapTypes[trapType].name;
	SaveFactionData( iTrap, { role: "trap", trapType: trapType, town: townID, faction: GetPlayerFaction( pUser ), owner: pUser.serial, armedAt: Date.now() + factionConfig.trapArmingDelay, expires: Date.now() + factionConfig.trapDuration });
	strongholdData.traps.push( iTrap.serial );
	SaveFactionData( iStronghold, strongholdData );
	iTrap.StartTimer( factionConfig.tickInterval, 2, factionScript );
	iTrap.Refresh();
}

function onCollide( pSocket, pUser, iTrap )
{
	if( !FactionsEnabled() || !InFactionWorld( pUser ) || pUser.dead || iTrap.sectionID !== "faction_trap" ) return true;
	const trapData = ReadFactionData( iTrap );
	const factionID = GetPlayerFaction( pUser );
	if( trapData.role !== "trap" || !GetFactionDefinition( trapData.faction ) || !factionID || factionID === trapData.faction || Date.now() < trapData.armedAt || Date.now() >= trapData.expires ) return true;
	if( trapData.town && ReadFactionData( FindTownStone( trapData.town )).owner !== trapData.faction )
	{
		iTrap.Delete();
		return true;
	}
	const trapDefinition = factionTrapTypes[trapData.trapType] || factionTrapTypes[0];
	const pOwner = CalcCharFromSer( trapData.owner );
	const damage = RandomNumber( trapDefinition.damageMin, trapDefinition.damageMax );
	if( ValidateObject( pOwner ) && GetPlayerFaction( pOwner ) === trapData.faction ) pUser.Damage( damage, trapDefinition.damageType, pOwner );
	else pUser.Damage( damage, trapDefinition.damageType );
	if( trapDefinition.poison && !pUser.dead ) pUser.SetPoisoned( trapDefinition.poison, 60000, ValidateObject( pOwner ) && GetPlayerFaction( pOwner ) === trapData.faction ? pOwner : null );
	iTrap.Delete();
	return true;
}

function DisarmFactionTrap( pUser, iTrap )
{
	if( !FactionsEnabled() || !InFactionWorld( pUser ) || pUser.dead || !ValidateObject( iTrap ) || iTrap.sectionID !== "faction_trap" || !pUser.InRange( iTrap, 3 ) || !pUser.CanSee( iTrap )) return;
	if( pUser.CheckSkill( 48, 500, 1000 ))
	{
		iTrap.Delete();
		pUser.SysMessage( "You disarm the faction trap." );
	}
	else pUser.SysMessage( "You fail to disarm the faction trap." );
}

// An effective faction shutdown is a membership reset, not a guild deletion.
// Scan the saved world so offline characters and unregistered equipment are cleaned too.
function PurgeDisabledFactions()
{
	if( FactionsEnabled() || factionCleanupCompleted || factionCleanupObjects ) return;
	const cleanupObjects = { characters: [], items: [] };
	factionCleanupObjects = cleanupObjects;
	factionStonesLoaded = false;
	try
	{
		LoadFactionStones();
		IterateOver( "CHARACTER" );
	}
	finally
	{
		factionCleanupObjects = null;
	}
	// The serial snapshot is processed after iteration, never delete objects inside onIterate.
	let guildsCleared = 0;
	let guildClearFailed = false;
	for( let myGuild of GetGuilds() )
	{
		const guildFaction = ReadGuildFactionState( myGuild );
		if( guildFaction.factionID || guildFaction.leaveAt )
		{
			if( TriggerEvent( 7510, "SetGuildFactionState", myGuild, 0, 0 ) !== true )
			{
				Console.Log( "Unable to clear faction affiliation for guild " + myGuild.id );
				guildClearFailed = true;
				continue;
			}
			++guildsCleared;
			TriggerEvent( 7510, "SendGuildMessage", myGuild, "Factions are disabled. Your guild's faction affiliation has been removed." );
		}
	}
	for( let stoneSerial of townStones.values() )
	{
		const iTownStone = CalcItemFromSer( stoneSerial );
		if( !ValidateObject( iTownStone )) continue;
		const townData = ReadFactionData( iTownStone );
		RemoveTownEmployees( iTownStone, townData );
		ClearSigilCarrier( townData );
		townData.owner = 0;
		townData.phase = "home";
		townData.faction = 0;
		townData.carrier = 0;
		townData.deadline = 0;
		townData.protectionUntil = 0;
		townData.sheriff = 0;
		townData.minister = 0;
		townData.tax = 0;
		townData.lastTaxChange = 0;
		townData.nextIncome = 0;
		SaveFactionData( iTownStone, townData );
		const iSigil = CalcItemFromSer( townData.sigil || 0 );
		if( ValidateObject( iSigil ))
		{
			iSigil.name = factionTowns[iTownStone.more - 1] + " Sigil";
			PlaceSigilAtStone( iSigil, iTownStone );
		}
		iTownStone.colour = 0;
		iTownStone.Refresh();
	}
	for( let characterSerial of cleanupObjects.characters )
	{
		const pCharacter = CalcCharFromSer( characterSerial );
		if( !ValidateObject( pCharacter )) continue;
		if( IsFactionPlayer( pCharacter )) ClearPlayerFaction( pCharacter, true );
		else
		{
			const npcData = ReadFactionData( pCharacter );
			if( npcData.role === "guard" || npcData.role === "vendor" ) pCharacter.Delete();
			else if( npcData.role === "warhorse" ) TriggerEvent( 7513, "ConvertFactionWarhorse", pCharacter );
		}
	}
	for( let itemSerial of cleanupObjects.items )
	{
		const iItem = CalcItemFromSer( itemSerial );
		if( !ValidateObject( iItem )) continue;
		const itemData = ReadFactionData( iItem );
		if( itemData.role === "equipment" ) EndFactionImbuing( iItem, itemData );
		else if( itemData.role === "trap" ) iItem.Delete();
	}
	for( let stoneSerial of factionStones.values() )
	{
		const iStone = CalcItemFromSer( stoneSerial );
		if( !ValidateObject( iStone )) continue;
		const factionData = ReadFactionData( iStone );
		factionData.members = [];
		factionData.commander = 0;
		factionData.election = EmptyElection();
		factionData.traps = [];
		SaveFactionData( iStone, factionData );
	}
	factionMenus.clear();
	TriggerEvent( 7512, "ClearFactionCraftMenus" );
	TriggerEvent( 7513, "ClearFactionMountMenus" );
	factionCleanupCompleted = !guildClearFailed;
	if( guildsCleared || cleanupObjects.characters.length || cleanupObjects.items.length )
		Console.Log( "Faction shutdown: cleared " + guildsCleared + " guild affiliation(s), processed " + cleanupObjects.characters.length + " character(s) and " + cleanupObjects.items.length + " faction item(s)." );
}
