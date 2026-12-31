/// <reference path="../definitions.d.ts" />
// @ts-check
// Champion Spawn System
// v61 - Updated 7th Feb, 2026

// Champion spawn difficulty scaling
var spawnEditorTooltipClilocID = 1042971; // Cliloc ID to use for tooltips. 1042971 should work with clients from ~v3.0.x to modern day
const rankBreaks = [1, 2, 3]; // Level Rank mapping breakpoints
const maxKillsByRank = [256, 128, 64, 32]; // Max kills per rank
const radiusMods = [1.0, 0.75, 0.5, 0.25]; // Radius scaling per rank
const baseSpawnRadius = 30; // Max radius at rank 0

//Gold shower settings
const waveInterval = 30000;
const progressInterval = 600000;
const restartInterval = 1800000;
const autoRestart = true;
const populationMods = [1, 0.75, 0.5, 0.25];
const maxSpawnPopulation = 256;
const championGoldPiles = 50; // Number of gold piles to spawn
const championGoldPilesRange  = 25; // Range around the altar to spawn gold piles
const championIDToName = {
	1: "Abyss",
	2: "Arachnid",
	3: "Cold",
	4: "Forest",
	5: "Unholy",
	6: "Vermin",
	7: "Habitat"
};

const championNameToID = {
	"Abyss": 1,
	"Arachnid": 2,
	"Cold": 3,
	"Forest": 4,
	"Unholy": 5,
	"Vermin": 6,
	"Habitat": 7
};

/** @type { ( thingCreated: BaseObject, thingType: 0 | 1 ) => void } */
function onCreateDFN( objMade, objType )
{
	objMade.StartTimer( 5000, 13, 7500 );
}

/** @type { ( user: Character, iUsing: Item ) => boolean } */
function onUseChecked( pUser, altar )
{
	if( !ValidateObject( altar ) || !ValidateObject( pUser ) || !pUser.isGM )
		return false;

	var pSocket = pUser.socket;
	if( pSocket == null)
		return false;

	pSocket.tempObj = altar;

	ChampionMenu( pSocket, altar )
	return false;
}

/** @type { ( altar: Item, stage: number ) => void } */
function StartChampionWave( altar, stage )
{
	if( !altar.GetTag("spawnActive") || altar.GetTag("ChampionBossActive") || altar.GetTag("ChampionBossPending") || !ChampionTypeAvailable(altar) ) return;
	let spawnCount = MaintainChampionRoster(altar);
	let rankData = GetSpawnRankData( stage );
	let radius = rankData.spawnRadius;
	let maxSpawn = Math.max(1, Math.floor(Math.min(maxSpawnPopulation, Number(altar.morex)||30) * populationMods[rankData.rank]));

	if( spawnCount >= maxSpawn )
		return;

	let spawnAmount = maxSpawn - spawnCount;
	let triesPerSpawn = 100; // How many times to retry finding valid ground

	for( let i = 0; i < spawnAmount; ++i )
	{
		var validSpotFound = false;
		var x = 0, y = 0, z = 0;

		var worldNum = altar.worldnumber;
		var instanceId = altar.instanceID;

		for( var t = 0; t < triesPerSpawn && !validSpotFound; ++t )
		{
			x = altar.x + RandomNumber( -radius, radius );
			y = altar.y + RandomNumber( -radius, radius );
			if( !IsValidMapLocation(x,y,worldNum) ) continue;
			z = PickSurfaceZForGold(altar,x,y);
			if(z===null || Math.abs(z-altar.z)>25) continue;

			if( CheckStaticFlag( x, y, z, worldNum, 7 ))      // TF_WET
				continue;

			if( CheckStaticFlag( x, y, z, worldNum, 20 ))     // TF_MAP (your "staticStand")
				continue;

			if( DoesMapBlock( x, y, z, worldNum, true, false, false, false ))
				continue;

			var mapTileID = GetTileIDAtMapCoord( x, y, worldNum );
			if(( mapTileID >= 0x024a && mapTileID <= 0x026d ) || mapTileID == 0x0244 )
				continue;

			if( DoesStaticBlock( x, y, z, worldNum, false ))
				continue;

			if( DoesDynamicBlock( x, y, z, worldNum, instanceId, true, false, true, false ))
				continue;

			// If we got here, nothing blocked the spot
			validSpotFound = true;
		}

		if( !validSpotFound )
		{
			continue;
		}

		let champID = parseInt( altar.GetTag( "championType" )) || 0;
		if( !champID )
			return;

		let spawnData = TriggerEvent( 7503, "ChampionSpawnData", champID );
		if( !spawnData )
			return;

		let npcList = spawnData.levels[stage - 1];
		if(!npcList || !npcList.length) return;
		let chosenType = npcList[RandomNumber( 0, npcList.length - 1 )];

		let npc = SpawnNPC( chosenType, x, y, z, altar.worldnumber, altar.instanceID, false );

		if( ValidateObject( npc ))
		{
			npc.SetTag( "championSpawnID", altar.serial.toString() );
			npc.SetTag("championRank",stage);
			npc.AddScriptTrigger( 7501 );
			TrackChampionNpc(altar,npc);
			npc.Wander( x, y, 10 );
		}
	}
}

/** @type { ( src: Item | Character, trg: Character, sock: Socket | null ) => boolean } */
function ChampionSpawnNpc(altar,spawn,socket)
{
	return ValidateObject(spawn) && spawn.npc && !spawn.dead && String(spawn.GetTag("championSpawnID"))===String(altar.serial);
}

/** @type { ( altar: Item ) => void } */
function SummonBoss( altar )
{
	if( !ValidateObject( altar ) || !altar.GetTag("spawnActive") || altar.GetTag("ChampionBossActive") )
		return;

	let champID = parseInt( altar.GetTag( "championType" ));
	if( !champID )
		return;

	let spawnData = TriggerEvent( 7503, "ChampionSpawnData", champID );
	if( !spawnData || !spawnData.boss )
	{
		Console.Log( "ChampionSpawnData missing/invalid for champID " + champID );
		return;
	}
	let bossID = spawnData.boss;

	// Spawn boss in the center of the platform
	let x = altar.x;
	let y = altar.y;
	let z = altar.z;
	let worldNum = altar.worldnumber;
	let instID = altar.instanceID;

	let boss = SpawnNPC( bossID, x, y, z, worldNum, instID, false );

	if( !ValidateObject( boss ))
	{
		Console.Log( "Failed to summon the Champion Boss: " + bossID );
		return;
	}

	altar.SetTag("ChampionBossActive",1);
	altar.SetTag("ChampionBossSerial",String(boss.serial));
	altar.SetTag("ChampionBossPending",null);
	boss.SetTag( "championBoss", true ); // mark it
	boss.SetTag( "championSpawnID", altar.serial.toString() );
	boss.AddScriptTrigger( 7501 );
	TrackChampionNpc(altar,boss);
	boss.TextMessage( "You dare challenge me?!" );
	
	// Optional: Spawn Mini-Boss if defined
	if( spawnData.hasOwnProperty( "miniBoss" ))
	{
		let miniID = spawnData.miniBoss;
		let mx = x + 2;
		let my = y + 2;
		let mz = z;

		let mini = SpawnNPC( miniID, mx, my, mz, worldNum, instID, false );
		if( ValidateObject( mini ))
		{
			mini.SetTag( "championMiniBoss", true);
			mini.SetTag( "championSpawnID", altar.serial.toString());
			mini.AddScriptTrigger( 7501 );
			TrackChampionNpc(altar,mini);
			mini.TextMessage( "You face me as well!" );
		}
		else
		{
			Console.Log( "Mini-boss failed to appear: " + miniID );
		}
	}
}

/** @type { ( altar: Item ) => number } */
function CheckForNearbyPlayers( altar )
{
	return AreaCharacterFunction( "IsPlayerNearby", altar, 20, null );
}

/** @type { ( src: Item | Character, trg: Character, sock: Socket | null ) => boolean } */
function IsPlayerNearby( src, player, sock )
{
	if( !ValidateObject( player ))
		return false;

	// Skip if it's an item, NPC, or non-character object
	if( player.isItem || ( player.isChar && player.npc ))
		return false;

	// Must be a real player (not dead, not GM/Counselor, and online)
	if( player.online && !player.dead && !player.isGM && !player.isCounselor )
		return true;
}

/** @type { ( tObject: BaseObject, timerId: number ) => void } */
function onTimer(altar,timerID)
{
	if(!ValidateObject(altar)) return;
	switch(timerID)
	{
		case 1:
			if(!altar.GetTag("spawnActive")) return;
			if(!ChampionTypeAvailable(altar)) { StopChampion(altar); return; }
			MaintainChampionRoster(altar);
			if(altar.GetTag("ChampionBossActive"))
			{
				const boss=CalcCharFromSer(Number(altar.GetTag("ChampionBossSerial"))||0);
				if(!ChampionSpawnNpc(altar,boss,null))
				{
					altar.SetTag("ChampionBossActive",null);
					altar.SetTag("ChampionBossPending",1);
				}
			}
			if(altar.GetTag("ChampionBossPending")) { ClearChampionRoster(altar); SummonBoss(altar); }
			else if(!altar.GetTag("ChampionBossActive")) StartChampionWave(altar,Number(altar.GetTag("spawnStage"))||1);
			altar.StartTimer(waveInterval,1,7500);
			break;
		case 2:
			if(altar.GetTag("ChampionCleanupPending")) { altar.SetTag("ChampionCleanupPending",null); ClearChampionRoster(altar); }
			if(altar.GetTag("ChampionGoldPending"))
			{
				altar.SetTag("ChampionGoldPending",null);
				ClearChampionRoster(altar);
				ChampionGoldExplosion(altar);
			}
			break;
		case 10:
			if(!altar.GetTag("spawnActive")) return;
			DecayChampionProgressIfEmpty(altar);
			altar.StartTimer(Math.max(1000,Number(altar.GetTag("ChampionExpireAt"))-Date.now()||progressInterval),10,7500);
			break;
		case 12:
			if(!altar.GetTag("spawnActive") && !altar.GetTag("ChampionDisabled") && Number(altar.GetTag("ChampionRestartAt"))>0)
			{
				const remaining=Number(altar.GetTag("ChampionRestartAt"))-Date.now();
				if(remaining>0) altar.StartTimer(remaining,12,7500);
				else StartChampion(altar);
			}
			break;
		case 13:
			if(altar.GetTag("championType") || altar.GetTag("ChampionDisabled")) return;
			const locations=[[5178,708,5],[5557,824,6],[5259,803,3],[5814,1350,1],[5190,1605,2],[5559,3757,4],[7042,1889,7]];
			const match=locations.find(row=>row[0]===altar.x && row[1]===altar.y);
			if(match) { altar.SetTag("championType",match[2]); StartChampion(altar); }
			break;
	}
}

/** @type { ( altar: Item ) => void } */
function DecayChampionProgressIfEmpty(altar)
{
	if(!ValidateObject(altar) || !altar.GetTag("spawnActive")) return;
	const deadline=Number(altar.GetTag("ChampionExpireAt"))||0;
	if(deadline>Date.now()) return;
	altar.SetTag("ChampionExpireAt",String(Date.now()+progressInterval));
	if(altar.GetTag("ChampionBossActive") || altar.GetTag("ChampionBossPending")) return;
	let red=Math.max(0,Math.min(16,Number(altar.GetTag("redSkullCount"))||0));
	const stage=StageForSkulls(red);
	const kills=Number(altar.GetTag("killCount"))||0;
	// Partial effort protects the current level; otherwise lose one completed level.
	if(kills<GetSpawnRankData(stage).maxKills/5 && red>0) red--;
	altar.SetTag("redSkullCount",red);
	altar.SetTag("spawnStage",StageForSkulls(red));
	altar.SetTag("killCount",0);
	PlaceRedSkulls(altar,red);
	PlaceWhiteSkulls(altar,0,StageForSkulls(red));
}

/** @type { ( level: number ) => number } */
function RankForLevel( level )
{
	for( var i = 0; i < rankBreaks.length; ++i )
	{
		if( level <= rankBreaks[i] )
			return i;
	}
	return rankBreaks.length;
}

/** @type { ( level: number ) => { rank: number, maxKills: number, spawnRadius: number } } */
function GetSpawnRankData( level )
{
	var ranks = RankForLevel( level );
	return {
		rank: ranks,
		maxKills: maxKillsByRank[ranks],
		spawnRadius: Math.floor( baseSpawnRadius * radiusMods[ranks] )
	};
}

/** @type { ( src: Item | Character, trg: Character, sock: Socket | null ) => boolean } */
function RemoveSpawn( srcChar, trgChar, pSock )
{
	if( pSock == null )
		return false;

	var altar = pSock.tempObj;
	if( trgChar.GetTag( "championSpawnID" ) == altar.serial )
	{
		trgChar.Delete();
	}
	return true;
}

/** @type { ( altar: Item, index: number ) => { x: number, y: number, z: number } } */
function GetRedSkullPosition( altar, index )
{
	const positions = [[-2, -2], [-1, -2], [0, -2], [1, -2], [2, -2], [2, -1], [2, 0], [2, 1],
		[2, 2], [1, 2], [0, 2], [-1, 2], [-2, 2], [-2, 1], [-2, 0], [-2, -1]];
	let offset = positions[index] || [0, 0];
	let z = altar.z;
	return { x: altar.x + offset[0], y: altar.y + offset[1], z: z - 10 };
}

/** @type { ( altar: Item, index: number ) => { x: number, y: number, z: number } } */
function GetWhiteSkullPosition( altar, index )
{
	const offsets = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
	let offset = offsets[index % offsets.length];
	let z = altar.z;
	return { x: altar.x + offset[0], y: altar.y + offset[1], z: z + 5 };
}

/** @type { ( src: Item | Character, item: Item, sock: Socket | null ) => boolean } */
function RemoveRedSkullsFunc( src, item )
{
	if( item.GetTag( "redSkull" ) == true && SkullBelongsTo(src,item) )
	{
		item.Delete();
		return true;
	}
	return false;
}

/** @type { ( srcAltar: Item ) => number } */
function RemoveRedSkulls( srcAltar )
{
	return AreaItemFunction( "RemoveRedSkullsFunc", srcAltar, 10, null );
}

/** @type { ( src: Item | Character, item: Item, sock: Socket | null ) => boolean } */
function RemoveWhiteSkullsFunc( src, item, pSock )
{
	if( item.GetTag( "whiteSkull" ) == true && SkullBelongsTo(src,item) )
	{
		item.Delete();
		return true;
	}
	return false;
}

/** @type { ( srcAltar: Item ) => number } */
function RemoveWhiteSkulls( srcAltar )
{
	return AreaItemFunction( "RemoveWhiteSkullsFunc", srcAltar, 10, null );
}

/** @type { ( altar: Item, stage: number ) => void } */
function PlaceRedSkulls( altar, stage )
{
	RemoveRedSkulls( altar );
	for (let i = 0; i < Math.min(16,stage); ++i )
	{
		let pos = GetRedSkullPosition( altar, i );
		let skull =  CreateDFNItem( null, null, "0x1854", 1, "ITEM", false, 0x26, altar.worldnumber, altar.instanceID );
		if(!ValidateObject(skull)) continue;
		skull.x = pos.x;
		skull.y = pos.y;
		skull.z = pos.z;
		skull.movable = 2;
		skull.dir = 2;
		skull.decayable = false;
		skull.SetTag( "redSkull", true );
		skull.SetTag("ChampionSkullAltar",String(altar.serial));
	}
	altar.Refresh();
}

/** @type { ( altar: Item, killCount: number, stage: number ) => void } */
function PlaceWhiteSkulls( altar, killCount, stage )
{
	RemoveWhiteSkulls( altar );
	let data = GetSpawnRankData( stage );
	let threshold = data.maxKills;
	let percent = Math.floor(( killCount / threshold ) * 100 );
	let skullCount = Math.min( 4, Math.floor( percent / 20 ));

	altar.SetTag("whiteSkullCount",skullCount);
	for (let i = 0; i < skullCount; ++i )
	{
		let pos = GetWhiteSkullPosition( altar, i );
		let skull = CreateDFNItem( null, null, "0x1854", 1, "ITEM", false, 0, altar.worldnumber, altar.instanceID );
		if(!ValidateObject(skull)) continue;
		skull.x = pos.x;
		skull.y = pos.y;
		skull.z = pos.z + 3;
		skull.movable = 2;
		skull.dir = 1;
		skull.decayable = false;
		skull.SetTag( "whiteSkull", true );
		skull.SetTag("ChampionSkullAltar",String(altar.serial));
		altar.SetTag( "whiteSkullCount", skullCount );
	}
	altar.Refresh();
}

/** @type { ( altar: Item ) => void } */
function DelayedGoldExplosion( altar )
{
	if( !ValidateObject( altar ))
		return;

	altar.SetTag("ChampionGoldPending",1);
	altar.StartTimer( 1000, 2, 7500 ); //1 second delay, timerID 2
}

/** @type { ( altar: Item ) => void } */
function ChampionGoldExplosion( altar )
{
	if( !ValidateObject( altar ))
		return;

	var minAmount = Math.max(0, Math.min(65535,Number(altar.morey)||0));
	var maxAmount = Math.max(minAmount, Math.min(65535,Number(altar.morez)||0));
	if(!maxAmount) return;

	var world    = altar.worldnumber;
	var instance = altar.instanceID;

	var centerX = altar.x;
	var centerY = altar.y;

	for( var i = 0; i < championGoldPiles; ++i )
	{
		var x = centerX + RandomNumber( -championGoldPilesRange, championGoldPilesRange );
		var y = centerY + RandomNumber( -championGoldPilesRange, championGoldPilesRange );

		if(!IsValidMapLocation(x,y,world)) continue;
		var z = PickSurfaceZForGold( altar, x, y );
		if( z === null )
			continue;

		var amount = RandomNumber( minAmount, maxAmount );
		if(!amount) continue;
		var gold = CreateDFNItem( null, null, "0x0eed", amount, "ITEM", false, 0, world, instance );
		if( !ValidateObject( gold ))
			continue;

		gold.x = x;
		gold.y = y;
		gold.z = z;

		// Effects (unchanged)
		var fx = RandomNumber( 0, 2 );
		switch( fx )
		{
			case 0:
				DoStaticEffect( x, y, z, 0x3709, 0x3, 0x10, false );
				altar.SoundEffect( 0x208, true );
				break;
			case 1:
				DoStaticEffect( x, y, z, 0x3709, 0x3, 0x10, false );
				altar.SoundEffect( 0x307, true );
				break;
			case 2:
				DoStaticEffect( x, y, z, 0x36FE, 0x3, 0x10, false );
				break;
		}
	}
}

/** @type { ( altar: Item, x: number, y: number ) => (number | null) } */
function PickSurfaceZForGold( altar, x, y )
{
	var world    = altar.worldnumber;
	var instance = altar.instanceID;

	// Candidate Zs (try altar level first)
	var zA = altar.z;
	var zM = GetMapElevation( x, y, world );

	function IsValidZ( z )
	{
		// Reject water / weird map-flagged tiles early (your existing rules)
		if( CheckStaticFlag( x, y, z, world, 7 ))   // TF_WET
			return false;
		if( CheckStaticFlag( x, y, z, world, 20 ))  // TF_MAP (as you used it)
			return false;

		// Hard blocks
		if( DoesMapBlock( x, y, z, world, true, false, true, false ))
			return false;
		if( DoesStaticBlock( x, y, z, world, false ))
			return false;
		if( DoesDynamicBlock( x, y, z, world, instance, true, false, true, false ))
			return false;

		return true;
	}

	// TF_SURFACE = 9
	function HasSurfaceAtZ( z )
	{
		// Statics that are standable (floors, platforms)
		if( CheckStaticFlag( x, y, z, world, 9 ))
			return true;

		// Dynamics/multis that are standable (house floors, dungeon add-ons, etc.)
		if( CheckDynamicFlag( x, y, z, world, instance, 9 ))
			return true;

		return false;
	}

	// 1) Prefer altar level IF there is a standable surface there and it is valid
	if( HasSurfaceAtZ( zA ) && IsValidZ( zA ))
		return zA;

	// 2) If altar level does not have a surface at exact z, try a small Z window around it.
	for( var dz = -2; dz <= 2; ++dz )
	{
		var zTry = zA + dz;
		if( HasSurfaceAtZ( zTry ) && IsValidZ( zTry ))
			return zTry;
	}

	// 3) Fall back to terrain Z (map elevation) if valid
	if( IsValidZ( zM ))
		return zM;

	return null;
}

/** @type { ( socket: Socket, altar: Item ) => void } */
function ChampionMenu( socket, altar )
{
	if( socket == null )
	{
		return;
	}

	var champaltar = new Gump;
	champaltar.AddPage( 0 );

	// Main Background and Header
	champaltar.AddBackground( 0, 0, 360, 295, 5054 );
	champaltar.AddCheckerTrans( 0, 0, 360, 295 );
	champaltar.AddHTMLGump(15, 7, 320, 60, 0, 0, "<CENTER><BIG><BASEFONT color=#EECD8B>Champion Spawn Menu v61</BASEFONT></BIG></CENTER>" );// Champion Spawn Menu
	champaltar.AddButton( 320, 1, 4017, 4018, 1, 0, 0 ); // Close Menu Button
	champaltar.AddPicture( 50, 10, 7956 ); // Image of a "spawn rune"

	// Champion altar Name Name
	champaltar.AddHTMLGump( 20, 35, 140, 22, false, false, "<basefont color=#ffffff>" + GetDictionaryEntry( 9801, socket.language ) + ":</basefont >" );// Spawner Name
	champaltar.AddBackground( 115, 30, 235, 28, 5120 ); // Spawner Name Background

	// Champion Type
	champaltar.AddHTMLGump( 20, 68, 140, 22, false, false, "<basefont color=#ffffff>Champion Type:</basefont>" );
	var championTypes = [];
	for( var id in championIDToName )
	{
		if( championIDToName.hasOwnProperty( id ))
		{
			championTypes.push( championIDToName[id] );
		}
	}
	let currentID = parseInt( altar.GetTag( "championType" ));

	let champY = 100;
	const columnsPerRow = 3;

	champaltar.AddGroup( 2 ); // Radio group 2 (avoid clashing)
	for( let i = 0; i < championTypes.length; ++i )
	{
		let name = championTypes[i];
		let id = championNameToID[name];
		let label = "<basefont color=#00ff00><big>" + name + "</big></basefont>";
		let isSelected = ( currentID == id ) ? 1 : 0;

		let x = 20 + ( i % columnsPerRow ) * 100;
		let y = champY + Math.floor( i / columnsPerRow ) * 30;

		champaltar.AddHTMLGump( x + 35, y, 100, 22, false, false, label );
		champaltar.AddRadio( x, y, 2472, 2153, isSelected, id );
	}
	champaltar.EndGroup();

	// Amount
	champaltar.AddHTMLGump( 35, 205, 120, 22, false, false, "<basefont color=#ffffff>" + GetDictionaryEntry( 9811, socket.language ) + ":</basefont>" );// Amount
	champaltar.AddToolTip( spawnEditorTooltipClilocID, socket, GetDictionaryEntry( 9812, socket.language ));// Maximum amount to respawn
	champaltar.AddBackground( 30, 230, 50, 28, 5120 );

	// Min / Max Time
	champaltar.AddHTMLGump( 105, 205, 140, 22, false, false, "<basefont color=#ffffff>Min Gold:</basefont>" );
	champaltar.AddToolTip( spawnEditorTooltipClilocID, socket, GetDictionaryEntry( 9814, socket.language ));// Minimum Gold Shower to Spawn
	champaltar.AddHTMLGump( 180, 205, 140, 22, false, false, "<basefont color=#ffffff>Max Gold:</basefont>" );
	champaltar.AddToolTip( spawnEditorTooltipClilocID, socket, GetDictionaryEntry( 9816, socket.language ));// Maximum Gold Shower to Spawn
	champaltar.AddBackground( 105, 230, 50, 28, 5120 );
	champaltar.AddBackground( 185, 230, 50, 28, 5120 );

	// Apply Changes!
	champaltar.AddButton( 300, 230, 2122, 2124, 1, 0, 1 );
	// Enable  and Disable Champion Spawn
	if( altar.GetTag( "spawnActive" ) == 1 || altar.GetTag("ChampionRestartAt") )
	{
		champaltar.AddButton( 230, 265, 4005, 4007, 1, 0, 3 );
		champaltar.AddHTMLGump( 265, 267, 140, 22, false, false, "<basefont color=#ffffff>Disable Champion</basefont>" );
	}
	else
	{
		champaltar.AddButton( 230, 265, 4005, 4007, 1, 0, 2 );
		champaltar.AddHTMLGump( 265, 267, 140, 22, false, false, "<basefont color=#ffffff>Enable Champion</basefont>" );
	}

	// Text Entry fields
	champaltar.AddTextEntryLimited( 125, 35, 200, 25, 1153, 0, 14, altar.name, 30 );
	champaltar.AddTextEntryLimited( 45, 235, 115, 20, 1153, 0, 15, altar.morex, 3 );
	champaltar.AddTextEntryLimited( 115, 235, 40, 20, 1153, 0, 16, altar.morey, 5 );
	champaltar.AddTextEntryLimited( 195, 235, 40, 20, 1153, 0, 17, altar.morez, 5 );

	champaltar.Send( socket );
	champaltar.Free();
}

/** @type { ( pSock: Socket, pButton: number, gumpData: GumpData ) => void } */
function onGumpPress( socket, pButton, gumpData )
{
	var pUser = socket.currentChar;
	var altar = socket.tempObj;
	var spawnerName = gumpData.getEdit( 0 );
	var spawnAmount = parseInt( gumpData.getEdit( 1 ));
	var minGold = parseInt( gumpData.getEdit( 2 ));
	var maxGold = parseInt( gumpData.getEdit( 3 ));
	var radiobtnGroup1 = gumpData.getButton( 0 );

	if( !ValidateObject( pUser ) || !pUser.isGM )
	{
		return;
	}

	if( !ValidateObject(altar) || !altar.HasScriptTrigger(7500) )
	{
		return;
	}

	switch( pButton )
	{
		case 0: // Close gump, no changes
			break;
		case 1:
			if(!Number.isInteger(spawnAmount)||spawnAmount<1||spawnAmount>maxSpawnPopulation||!Number.isInteger(minGold)||!Number.isInteger(maxGold)||minGold<0||maxGold<minGold||maxGold>65535)
			{ socket.SysMessage("Invalid population or gold settings."); return; }
			if( !altar.GetTag("spawnActive") && !altar.GetTag("ChampionRestartAt") && championIDToName.hasOwnProperty( radiobtnGroup1 ))
			{
				altar.SetTag( "championType", radiobtnGroup1 );
			}

			if( minGold != altar.morey )
			{
				altar.morey = minGold;
				let tmpMsg = GetDictionaryEntry( 9825, socket.language ); // Min Gold updated to %i
				altar.TextMessage( tmpMsg.replace( /%i/gi, minGold.toString()), false, 0x3b2, 0, pUser.serial );
			}
			if( maxGold != altar.morez )
			{
				altar.morez = maxGold;
				let tmpMsg = GetDictionaryEntry( 9826, socket.language ); // Max Gold updated to %i
				altar.TextMessage( tmpMsg.replace( /%i/gi, maxGold.toString()), false, 0x3b2, 0, pUser.serial );
			}
			if( spawnAmount != altar.morex )
			{
				altar.morex = spawnAmount;
				let tmpMsg = GetDictionaryEntry( 9827, socket.language ); // Amount updated to %i
				altar.TextMessage( tmpMsg.replace( /%i/gi, spawnAmount.toString()), false, 0x3b2, 0, pUser.serial );
			}

			if( spawnerName == null || spawnerName == "" )
			{
				socket.SysMessage( GetDictionaryEntry( 9270, socket.language )); // That name is too short, or no name was entered.
			}
			else if( spawnerName.length > 50 )
			{
				socket.SysMessage( GetDictionaryEntry( 9271, socket.language )); // That name is too long. Maximum 50 chars.
			}
			else if( spawnerName != altar.name )
			{
				altar.name = spawnerName;
				let tmpMsg = GetDictionaryEntry( 9829, socket.language ); // Spawner name updated to %s
				altar.TextMessage( tmpMsg.replace( /%s/gi, spawnerName ), false, 0x3b2, 0, pUser.serial );
			}

			ChampionMenu( socket, altar );
			altar.Refresh();
			break;
		case 2:
		{
			if( altar.GetTag( "spawnActive" )) 
			{
				if( socket != null )
					socket.SysMessage( "This spawn is already active!" );
				break;
			}
			let type = altar.GetTag( "championType" ) || 0;
			if( type == 0 )
			{
				if( socket != null )
					socket.SysMessage( "Please set the champion type first." );
				return;
			}
			if(!StartChampion(altar)) socket.SysMessage("This encounter is unavailable in the current era or facet.");
			ChampionMenu( socket, altar );
			altar.Refresh();
			break;
		}
		case 3:// Turn Off
		{
			StopChampion(altar);
			ChampionMenu( socket, altar );
			altar.Refresh();
			break;
		}
		default:
			break;
	}
}

/** @type { ( myObj: BaseObject, pSocket: Socket ) => string } */
function onTooltip( altar, pSocket )
{
	if( !altar )
		return "";

	let type = altar.GetTag( "championType" );
	let active = altar.GetTag("ChampionBossActive") ? "Boss" : altar.GetTag("spawnActive") ? "Waves" : altar.GetTag("ChampionRestartAt") ? "Cooldown" : altar.GetTag("ChampionDisabled") ? "Disabled" : "Dormant";
	let stage = Number(altar.GetTag("spawnStage"))||1;
	let redSkulls = Number(altar.GetTag("redSkullCount"))||0;
	let whiteSkulls = Number(altar.GetTag("whiteSkullCount"))||0;
	let kills = Number(altar.GetTag("killCount"))||0;
	let currentMobCount = Roster(altar).filter(serial=>ChampionSpawnNpc(altar,CalcCharFromSer(serial),null)).length;
	let maxSpawn = altar.morex;

	let tooltipText =
		"Max Spawn Count: " + maxSpawn + "\n" +
		"Spawn Count: " + currentMobCount + "\n" +
		"Type: " + type + "\n" +
		"Active: " + active + "\n" +
		"Stage: " + stage + "\n" +
		"Red Skulls: " + redSkulls + "\n" +
		"White Skulls: " + whiteSkulls + "\n" +
		"Kills: " + kills + "/" + GetSpawnRankData(stage).maxKills;

	return tooltipText;
}

function AdvanceChampionSkull(altar)
{
	if(!ValidateObject(altar) || !altar.GetTag("spawnActive") || altar.GetTag("ChampionBossActive") || altar.GetTag("ChampionBossPending")) return false;
	const red=Math.max(0,Math.min(16,Number(altar.GetTag("redSkullCount"))||0));
	altar.SetTag("killCount",0);
	PlaceWhiteSkulls(altar,0,StageForSkulls(red));
	altar.SetTag("ChampionExpireAt",String(Date.now()+progressInterval));
	if(red>=16)
	{
		altar.SetTag("ChampionBossPending",1);
		RemoveRedSkulls(altar);
		SummonBoss(altar);
		return true; // Retry failed boss creation on the next maintenance tick.
	}
	altar.SetTag("redSkullCount",red+1);
	altar.SetTag("spawnStage",StageForSkulls(red+1));
	PlaceRedSkulls(altar,red+1);
	return true;
}
function ValorChallenge(altar,active)
{
	if(!ValidateObject(altar) || !ChampionTypeAvailable(altar) || altar.GetTag("ChampionBossActive") || altar.GetTag("ChampionBossPending") || altar.GetTag("ValorAdvanced")) return false;
	if(!!altar.GetTag("spawnActive")!=active) return false;
	if(!active)
	{
		if(altar.GetTag("ChampionRestartAt") || altar.GetTag("ChampionDisabled")) return false;
		return StartChampion(altar);
	}
	if(!AdvanceChampionSkull(altar)) return false;
	altar.SetTag("ValorAdvanced",1);
	return true;
}

 // Shared encounter lifecycle. All callers use these functions, including GM commands.
function ChampionTypeAvailable(altar)
{
	return ValidateObject(altar) && TriggerEvent(7503,"ChampionTypeAvailable",Number(altar.GetTag("championType")),altar.worldnumber);
}
function StageForSkulls(red)
{
	return Math.min(4,Math.floor(Math.max(0,red-1)/4)+1);
}
function SkullBelongsTo(altar,item)
{
	const owner=item.GetTag("ChampionSkullAltar");
	// Untagged legacy skulls are adopted only in the immediate altar footprint.
	return owner ? String(owner)===String(altar.serial) : Math.abs(altar.x-item.x)<=2 && Math.abs(altar.y-item.y)<=2;
}
function Roster(altar)
{
	return String(altar.GetTag("ChampionRoster")||"").split(",").map(Number).filter(n=>n>0);
}
function TrackChampionNpc(altar,npc)
{
	const list=Roster(altar);
	if(!list.includes(npc.serial)) { list.push(npc.serial); altar.SetTag("ChampionRoster",list.join(",")||null); }
}
function MaintainChampionRoster(altar)
{
	const list=[];
	let population=0;
	for(const serial of Roster(altar))
	{
		const npc=CalcCharFromSer(serial);
		if(!ChampionSpawnNpc(altar,npc,null)) continue;
		if(ValidateObject(npc.owner))
		{
			npc.SetTag("championSpawnID",null);
			npc.RemoveScriptTrigger(7501);
			continue;
		}
		if(npc.worldnumber!==altar.worldnumber || npc.instanceID!==altar.instanceID || !npc.InRange(altar,baseSpawnRadius+15))
		{
			// Return to a valid surface near the center rather than inside the controller.
			let x=altar.x+3,y=altar.y,z=PickSurfaceZForGold(altar,x,y);
			if(z===null) { x=altar.x; y=altar.y; z=altar.z; }
			npc.SetLocation(x,y,z,altar.worldnumber,altar.instanceID);
			npc.Wander(x,y,10);
		}
		list.push(serial);
		if(!npc.GetTag("championMiniBoss") && !npc.GetTag("ChampionAuxiliary") && !npc.GetTag("championBoss")) population++;
	}
	altar.SetTag("ChampionRoster",list.join(","));
	return population;
}
function ClearChampionRoster(altar)
{
	for(const serial of Roster(altar))
	{
		const npc=CalcCharFromSer(serial);
		if(!ChampionSpawnNpc(altar,npc,null) || npc.GetTempTag("ChampionDeathHandled")) continue;
		if(ValidateObject(npc.owner)) { npc.SetTag("championSpawnID",null); npc.RemoveScriptTrigger(7501); }
		else npc.Delete();
	}
	altar.SetTag("ChampionRoster",null);
}
function CancelChampionTimers(altar)
{
	for(const id of [1,2,10,12,13]) altar.KillJSTimer(id,7500);
}
function ResetChampion(altar)
{
	CancelChampionTimers(altar);
	ClearChampionRoster(altar);
	RemoveRedSkulls(altar);
	RemoveWhiteSkulls(altar);
	for(const tag of ["spawnActive","killCount","redSkullCount","whiteSkullCount","ChampionBossActive","ChampionBossSerial","ChampionBossPending","ChampionExpireAt","ChampionRestartAt","ChampionGoldPending","ChampionCleanupPending","ChampionContribution","ValorAdvanced"])
		altar.SetTag(tag,null);
	altar.SetTag("spawnStage",1);
}
function StartChampion(altar)
{
	if(!ChampionTypeAvailable(altar) || altar.GetTag("spawnActive")) return false;
	ResetChampion(altar);
	altar.SetTag("ChampionDisabled",null);
	altar.SetTag("ChampionRotationDormant",null);
	altar.SetTag("spawnActive",1);
	altar.SetTag("ChampionExpireAt",String(Date.now()+progressInterval));
	StartChampionWave(altar,1);
	altar.StartTimer(waveInterval,1,7500);
	altar.StartTimer(progressInterval,10,7500);
	altar.Refresh();
	return true;
}
function StopChampion(altar,allowDormant)
{
	if(!ValidateObject(altar)) return false;
	const changed=!!altar.GetTag("spawnActive") || !!altar.GetTag("ChampionRestartAt") || (!allowDormant && !altar.GetTag("ChampionDisabled"));
	ResetChampion(altar);
	if(!allowDormant) altar.SetTag("ChampionDisabled",1);
	altar.Refresh();
	return changed;
}
function CompleteChampion(altar,awardGold)
{
	if(!ValidateObject(altar) || !altar.GetTag("spawnActive") || !altar.GetTag("ChampionBossActive")) return false;
	// Awarded encounters are counted once, before the active flag is cleared.
	// Per-type persistent tags survive ordinary spawn resets and rotation.
	if(awardGold && altar.instanceID === 0)
	{
		const type = Number(altar.GetTag("championType"));
		if(championIDToName[type])
		{
			const key = "WebsiteChampionVictories" + type;
			altar.SetTag(key,String(Math.max(0,Number(altar.GetTag(key))||0)+1));
			altar.SetTag("WebsiteChampionLastVictory"+type,String(Date.now()));
		}
	}
	CancelChampionTimers(altar);
	for(const tag of ["spawnActive","ChampionBossActive","ChampionBossSerial","ChampionBossPending","ChampionExpireAt","ValorAdvanced","killCount","redSkullCount","whiteSkullCount"])
		altar.SetTag(tag,null);
	RemoveRedSkulls(altar);
	RemoveWhiteSkulls(altar);
	if(awardGold) DelayedGoldExplosion(altar);
	else { altar.SetTag("ChampionCleanupPending",1); altar.StartTimer(1000,2,7500); }
	if(autoRestart && !altar.GetTag("ChampionRotationDormant"))
	{
		altar.SetTag("ChampionRestartAt",String(Date.now()+restartInterval));
		altar.StartTimer(restartInterval,12,7500);
	}
	return true;
}
// Return only encounter statistics, not altar coordinates or participating player identities.
function GetWebsiteChampionAltar(altar)
{
	if(!ValidateObject(altar) || !altar.isItem || !altar.HasScriptTrigger(7500) || altar.instanceID !== 0) return null;
	const type = Number(altar.GetTag("championType")) || 0;
	const history = [];
	for(const id of Object.keys(championIDToName))
	{
		const victories = Math.max(0,Number(altar.GetTag("WebsiteChampionVictories"+id))||0);
		if(victories && TriggerEvent(7503,"ChampionTypeAvailable",Number(id),altar.worldnumber)) history.push({ type: championIDToName[id], victories, lastVictory: Number(altar.GetTag("WebsiteChampionLastVictory"+id))||0 });
	}
	let current = null;
	if(championIDToName[type] && ChampionTypeAvailable(altar))
	{
		const status = altar.GetTag("ChampionDisabled") ? "Disabled" : altar.GetTag("ChampionBossActive") ? "Boss" :
			altar.GetTag("ChampionBossPending") ? "Boss" : altar.GetTag("spawnActive") ? "Waves" : altar.GetTag("ChampionRestartAt") ? "Cooldown" : "Dormant";
		current = { type: championIDToName[type], status };
	}
	return { current, history };
}

let recoveryPhase="", recoveredAltars=[];
function onScriptLoad()
{
	recoveredAltars=[];
	recoveryPhase="altars"; IterateOver("ITEM");
	recoveryPhase="creatures"; IterateOver("CHARACTER");
	recoveryPhase="";
	for(const altar of recoveredAltars)
	{
		if(!ChampionTypeAvailable(altar)) { StopChampion(altar); continue; }
		if(altar.GetTag("ChampionDisabled")) { StopChampion(altar); continue; }
		CancelChampionTimers(altar);
		if(altar.GetTag("spawnActive"))
		{
			const red=Math.max(0,Math.min(16,Number(altar.GetTag("redSkullCount"))||0));
			altar.SetTag("spawnStage",StageForSkulls(red));
			if(!altar.GetTag("ChampionBossActive") && !altar.GetTag("ChampionBossPending"))
			{
				PlaceRedSkulls(altar,red);
				PlaceWhiteSkulls(altar,Number(altar.GetTag("killCount"))||0,StageForSkulls(red));
			}
			const expiry=Number(altar.GetTag("ChampionExpireAt"))||Date.now()+progressInterval;
			altar.SetTag("ChampionExpireAt",String(expiry));
			altar.StartTimer(waveInterval,1,7500);
			altar.StartTimer(Math.max(1000,expiry-Date.now()),10,7500);
		}
		else
		{
			if(altar.GetTag("ChampionGoldPending") || altar.GetTag("ChampionCleanupPending")) altar.StartTimer(1000,2,7500);
			const restart=Number(altar.GetTag("ChampionRestartAt"))||0;
			if(restart) altar.StartTimer(Math.max(1000,restart-Date.now()),12,7500);
		}
	}
	recoveredAltars=[];
}
function onIterate(obj)
{
	if(!ValidateObject(obj)) return false;
	if(recoveryPhase==="altars" && obj.HasScriptTrigger(7500) && obj.GetTag("championType"))
		recoveredAltars.push(obj);
	if(recoveryPhase==="creatures" && obj.npc && obj.GetTag("championSpawnID"))
	{
		const altar=CalcItemFromSer(Number(obj.GetTag("championSpawnID")));
		if(ValidateObject(altar) && altar.HasScriptTrigger(7500))
		{
			TrackChampionNpc(altar,obj);
			if(obj.GetTag("championBoss") && !obj.dead && altar.GetTag("spawnActive"))
			{
				altar.SetTag("ChampionBossActive",1);
				altar.SetTag("ChampionBossSerial",String(obj.serial));
				altar.SetTag("ChampionBossPending",null);
			}
		}
	}
	return false;
}

function RegisterChampionHelper(parent,npc)
{
	if(!ValidateObject(parent) || !ValidateObject(npc) || !parent.GetTag("championSpawnID")) return;
	const altar=CalcItemFromSer(Number(parent.GetTag("championSpawnID")));
	if(!ValidateObject(altar) || !altar.GetTag("spawnActive")) return;
	npc.SetTag("championSpawnID",String(altar.serial));
	npc.SetTag("ChampionAuxiliary",1);
	npc.AddScriptTrigger(7501);
	TrackChampionNpc(altar,npc);
}
function onDelete(altar,objType)
{
	if(!ValidateObject(altar) || !altar.GetTag("championType")) return;
	ResetChampion(altar);
}
