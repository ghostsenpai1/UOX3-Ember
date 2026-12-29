/// <reference path="../../definitions.d.ts" />
// @ts-check

const VirtueName = { Sacrifice: 1 };
const VirtueLevel = { None: 0, Seeker: 1, Follower: 2, Knight: 3 };

const Sacrifice_GainDelayMs = 24 * 60 * 60 * 1000;      // 1 day
const Sacrifice_LossDelayMs = 7 * Sacrifice_GainDelayMs; // 7 days
const Sacrifice_LossAmount  = 500;                      // Atrophy amount when decay kicks in

/** @type { ( pUser: Character ) => void } */
function Sacrifice_OnVirtueUsed( pUser )
{
	if( !ValidateObject( pUser ) || !TriggerEvent( 8020, "Virtue_Enabled", 1 ))
		return;

	var pSocket = pUser.socket;
	if( pSocket == null )
		return;

	if( pUser.dead ) { Sacrifice_Resurrect( pUser ); return; }

	// visible: 0 = visible, 1 = hidden, 2 = magically invisible, 3 = GM only
	if( pUser.visible !== 0 )
	{
		pSocket.SysMessage( GetDictionaryEntry( 30122, pSocket.language )); // You cannot do that while hidden.
		return;
	}

	Sacrifice_StartTarget( pUser );
}

/** @type { ( pUser: Character ) => void } */
function Sacrifice_Resurrect( pUser, confirmed )
{
	if( !ValidateObject( pUser ) || !TriggerEvent( 8020, "Virtue_Enabled", 1 ))
		return;

	var pSocket = pUser.socket;
	if( pSocket == null)
		return;

	if( !pUser.dead )
		return;

	// Criminals cannot use this ability
	if( pUser.criminal )
	{
		pSocket.SysMessage( GetDictionaryEntry( 30123, pSocket.language )); // You cannot use this ability while flagged as a criminal.
		return;
	}

	Sacrifice_CheckAtrophy( pUser );

	// Must be at least Seeker of Sacrifice
	var level = TriggerEvent( 8020, "Virtue_GetLevel", pUser, VirtueName.Sacrifice );
	if( level < VirtueLevel.Seeker )
	{
		pSocket.SysMessage( GetDictionaryEntry( 30124, pSocket.language )); // You cannot use this ability.
		return;
	}

	// Check available resurrects (0..3)
	var data = Sacrifice_ReadData( pUser );
	if( data.resCount <= 0 )
	{
		pSocket.SysMessage( GetDictionaryEntry( 30125, pSocket.language )); // You do not have any resurrections left.
		return;
	}

	if( !confirmed )
	{
		pUser.SetTempTag("SacrificeConfirm",String(Date.now()+60000));
		const g=new Gump(); g.AddPage(0); g.AddBackground(0,0,310,130,5054);
		g.AddText(15,15,0,"Use a Sacrifice resurrection?");
		g.AddButton(20,65,4005,4007,1,0,1); g.AddText(55,65,0,"Resurrect");
		g.AddButton(150,65,4005,4007,1,0,0); g.AddText(185,65,0,"Cancel");
		g.Send(pSocket); g.Free(); return;
	}
	pUser.Resurrect();
	if( pUser.dead ) return;
	Sacrifice_RecoverCorpse(pUser);

	data.resCount -= 1;
	if( data.resCount < 0 )
		data.resCount = 0;

	Sacrifice_WriteData( pUser, data.lastGain, data.resCount, data.lastLoss );

	pSocket.SysMessage( GetDictionaryEntry( 30126, pSocket.language )); // You use the power of Sacrifice to return to life.
}

/** @type { ( pUser: Character ) => void } */
function Sacrifice_StartTarget( pUser )
{
	if( !ValidateObject( pUser ) || !TriggerEvent( 8020, "Virtue_Enabled", 1 ))
		return;

	var pSocket = pUser.socket;
	if( pSocket == null )
		return;

	var level = TriggerEvent( 8020, "Virtue_GetLevel", pUser, VirtueName.Sacrifice );
	if( level >= VirtueLevel.Knight )
	{
		pSocket.SysMessage( GetDictionaryEntry( 30127, pSocket.language )); // You have already attained the highest path in this virtue.
		return;
	}

	// Too little fame
	if( pUser.fame < 2500 )
	{
		pSocket.SysMessage( GetDictionaryEntry( 30128, pSocket.language )); // You do not have enough fame to sacrifice.
		return;
	}

	// Gain delay: approximately one day between sacrifices
	var now  = Date.now();
	var data = Sacrifice_ReadData( pUser );
	var lastGain = data.lastGain;

	if( lastGain && now < ( lastGain + Sacrifice_GainDelayMs ))
	{
		pSocket.SysMessage( GetDictionaryEntry( 30129, pSocket.language )); // You must wait approximately one day before sacrificing again.
		return;
	}

	var msg = GetDictionaryEntry( 30130, pSocket.language ); // Target the creature you wish to set free so that you may sacrifice your fame.
	pSocket.CustomTarget( 1, msg );
}

var Sacrifice_ValidSectionMap = {
	"lich": 1,
	"succubus": 1,
	"daemon": 1,
	"evilmage": 1,
	"enslavedgargoyle": 1,
	"gargoyleenforcer": 1
	// add more here as needed
};

/** @type { ( targ: Character ) => boolean } */
function Sacrifice_ValidateCreature( targ )
{
	if( !ValidateObject( targ ) || !targ.isChar )
		return false;

	if( !targ.npc || targ.dead || targ.tamed || targ.isDispellable || targ.vulnerable == false )
		return false;

	var sec = targ.sectionID;
	if( !sec )
		return false;

	sec = sec.toLowerCase().replace( /_(lbr|aos|se|ml|sa|hs|tol)$/, "" );

	// Look up in the whitelist map
	return Sacrifice_ValidSectionMap[sec] === 1;
}

/** @type { ( pUser: Character, targ: Character ) => void } */
function Sacrifice_HandleTarget( pUser, targ )
{
	if( !ValidateObject( pUser ) || !ValidateObject( targ ) || !TriggerEvent( 8020, "Virtue_Enabled", 1 ) || !pUser.InRange( targ, 12 ) || !pUser.CanSee( targ ) || pUser.worldnumber != targ.worldnumber || pUser.instanceID != targ.instanceID )
		return;

	var pSocket = pUser.socket;
	if( pSocket == null )
		return;

	// Alive check
	if( pUser.dead )
		return;

	// Hidden check
	if( pUser.visible !== 0 )
	{
		pSocket.SysMessage( GetDictionaryEntry( 30122, pSocket.language )); // You cannot do that while hidden.
		return;
	}

	// Already at highest path?
	var level = TriggerEvent( 8020, "Virtue_GetLevel", pUser, VirtueName.Sacrifice );
	if( level >= VirtueLevel.Knight )
	{
		pSocket.SysMessage( GetDictionaryEntry( 30127, pSocket.language )); //You have already attained the highest path in this virtue.
		return;
	}

	// Fame check
	if( pUser.fame < 2500 )
	{
		pSocket.SysMessage( GetDictionaryEntry( 30128, pSocket.language )); // You do not have enough fame to sacrifice.
		return;
	}

	// Gain delay check
	var now  = Date.now();
	var data = Sacrifice_ReadData( pUser );
	var lastGain = data.lastGain;
	var resCount = data.resCount;

	if( lastGain && now < ( lastGain + Sacrifice_GainDelayMs ))
	{
		pSocket.SysMessage( GetDictionaryEntry( 30129, pSocket.language )); // You must wait approximately one day before sacrificing again.
		return;
	}

	// Validate appropriate creature
	if( !Sacrifice_ValidateCreature( targ ))
	{
		pSocket.SysMessage( GetDictionaryEntry( 30131, pSocket.language )); // You cannot sacrifice your fame for that creature.
		return;
	}

	// Target must be mostly undamaged: hits >= 90% of max
	var hpPercent = 0;
	if( targ.maxhp > 0 )
		hpPercent = ( targ.health * 100 ) / targ.maxhp;

	if( hpPercent < 90 )
	{
		pSocket.SysMessage( GetDictionaryEntry( 30132, pSocket.language )); // You cannot sacrifice for this monster because it is too damaged.
		return;
	}

	// All checks passed: compute virtue gain based on fame
	var toGain;
	if( pUser.fame < 5000 )
		toGain = 500;
	else if( pUser.fame < 10000 )
		toGain = 1000;
	else
		toGain = 2000;

	// Sacrifice all fame
	pUser.fame = 0;

	// Flavor messages
	targ.TextMessage( "I have seen the error of my ways!" );
	pSocket.SysMessage( GetDictionaryEntry( 30133, pSocket.language )); // You have set the creature free.

	// Remove the creature
	targ.Delete();

	// Record last gain time
	data.lastGain = now;

	// Award Sacrifice virtue
	var result = TriggerEvent( 8020, "Virtue_Award", pUser, VirtueName.Sacrifice, toGain );

	if( result && result.success )
	{
		if( result.gainedPath )
		{
			pSocket.SysMessage( GetDictionaryEntry( 30134, pSocket.language )); // You have gained a path in Sacrifice!

			if( resCount < 3 )
				resCount += 1;
		}
		else
		{
			pSocket.SysMessage( GetDictionaryEntry( 30135, pSocket.language )); // You have gained in Sacrifice.
		}
	}

	// Save updated data
	data.resCount = resCount;
	Sacrifice_WriteData( pUser, data.lastGain, data.resCount, data.lastLoss );

	// Same message as OSI after a successful sacrifice
	pSocket.SysMessage( GetDictionaryEntry( 30129, pSocket.language )); // You must wait approximately one day before sacrificing again.
}

/** @type { ( pUser: Character ) => void } */
function Sacrifice_CheckAtrophy( pUser )
{
	if( !ValidateObject( pUser ) || !TriggerEvent( 8020, "Virtue_Enabled", 1 ))
		return;

	var pSocket = pUser.socket;
	if( pSocket == null )
		return;

	var now  = Date.now();
	var data = Sacrifice_ReadData( pUser );

	if( !data.lastLoss ) { Sacrifice_WriteData( pUser, data.lastGain, data.resCount, now ); return; }

	// Not time to decay yet
	if( now < ( data.lastLoss + Sacrifice_LossDelayMs ))
		return;

	// Time to decay Sacrifice
	var lost = TriggerEvent( 8020, "Virtue_Atrophy", pUser, VirtueName.Sacrifice, Math.min( 22000, Sacrifice_LossAmount * Math.floor(( now - data.lastLoss ) / Sacrifice_LossDelayMs )) );
	if( lost )
	{
		pSocket.SysMessage( GetDictionaryEntry( 30136, pSocket.language )); // You have lost some Sacrifice.
	}

	// Update available resurrects to match current path (max 3)
	var level = TriggerEvent( 8020, "Virtue_GetLevel", pUser, VirtueName.Sacrifice );
	var newResCount = level;
	if( newResCount > 3 )
		newResCount = 3;
	if( newResCount < 0 )
		newResCount = 0;

	data.resCount = newResCount;
	data.lastLoss = now;

	Sacrifice_WriteData( pUser, data.lastGain, data.resCount, data.lastLoss );
}

/** @type { ( tSock: Socket, target: Character | Item | null ) => void } */
function onCallback1( socket, ourObj )
{
	if( socket == null )
		return;

	var pUser = socket.currentChar;

	// Cancelled target?
	if( socket.GetByte( 11 ) == 255 )
	{
		return;
	}

	if( !ValidateObject( ourObj ) || !ourObj.isChar )
	{
		socket.SysMessage( GetDictionaryEntry( 30137, socket.language )); // You cannot sacrifice your fame for that.
		return;
	}

	Sacrifice_HandleTarget( pUser, ourObj );
}

/** @type { ( pUser: Character ) => { lastGain: number, resCount: number, lastLoss: number } } */
function Sacrifice_ReadData( pUser )
{
	var data = { lastGain: 0, resCount: 0, lastLoss: 0 };

	if( !ValidateObject( pUser ))
		return data;

	var raw = pUser.GetTag( "SacrificeGain" );

	if( raw && raw.length > 0 )
	{
		var parts = raw.split( "," );

		if( parts.length > 0 )
		{
			var g = Number( parts[0] );
			if( !isNaN( g ) && g > 0 )
				data.lastGain = g;
		}

		if( parts.length > 1 )
		{
			var r = Number( parts[1] );
			if( !isNaN( r ) && r >= 0 )
				data.resCount = r;
		}

		if( parts.length > 2 )
		{
			var l = Number( parts[2] );
			if( !isNaN( l ) && l > 0 )
				data.lastLoss = l;
		}
	}

	// Clamp resCount 0..3
	if( data.resCount < 0 )
		data.resCount = 0;
	if( data.resCount > 3 )
		data.resCount = 3;

	return data;
}

/** @type { ( pUser: Character, lastGain: number, resCount: number, lastLoss: number ) => void } */
function Sacrifice_WriteData( pUser, lastGain, resCount, lastLoss )
{
	if( !ValidateObject( pUser ) || !TriggerEvent( 8020, "Virtue_Enabled", 1 ))
		return;

	if( lastGain < 0 )
		lastGain = 0;
	if( lastLoss < 0 )
		lastLoss = 0;

	if( resCount < 0 )
		resCount = 0;
	if( resCount > 3 )
		resCount = 3;

	var val = lastGain.toString() + "," + resCount.toString() + "," + lastLoss.toString();
	pUser.SetTag( "SacrificeGain", val );
}

// Snapshot the original contents of the latest corpse. Later additions, traded
// items and anything already removed from the body cannot be recalled.
function Sacrifice_RecordCorpse(player,corpse)
{
	if(!ValidateObject(player) || player.npc || !TriggerEvent(8020,"Virtue_Enabled",1)) return;
	player.SetTag("SacrificeCorpse",null);
	if(!ValidateObject(corpse) || !corpse.corpse) return;
	const list=[];
	for(let item=corpse.FirstItem();!corpse.FinishedItems();item=corpse.NextItem())
		if(ValidateObject(item) && item.layer!=11 && item.layer!=16 && item.movable<2)
			list.push([item.serial,item.amount,Sacrifice_SnapshotContents(item)]);
	corpse.SetTag("SacrificeItems",JSON.stringify(list));
	corpse.SetTag("SacrificeOwner",String(player.serial));
	player.SetTag("SacrificeCorpse",String(corpse.serial));
}
function Sacrifice_RecoverCorpse(player)
{
	const serial=Number(player.GetTag("SacrificeCorpse"))||0;
	player.SetTag("SacrificeCorpse",null);
	if(!serial || !ValidateObject(player.pack)) return;
	const corpse=CalcItemFromSer(serial);
	if(!ValidateObject(corpse) || !corpse.corpse || Number(corpse.GetTag("SacrificeOwner"))!=player.serial) return;
	let entries=[];
	try { entries=JSON.parse(corpse.GetTag("SacrificeItems")||"[]"); } catch(e) {}
	corpse.SetTag("SacrificeItems",null); corpse.SetTag("SacrificeOwner",null);
	for(const entry of entries)
	{
		const item=CalcItemFromSer(entry[0]);
		if(!ValidateObject(item) || !ValidateObject(item.container) || item.container.serial!=corpse.serial ||
			item.amount>entry[1] || !Sacrifice_ContentsUnchanged(item,entry[2]||[]) || item.movable>=2 || item.layer==11 || item.layer==16) continue;
		item.container=player.pack; item.PlaceInPack();
	}
}
function onGumpPress(socket,button)
{
	const p=socket.currentChar;
	if(!ValidateObject(p)) return;
	const expires=Number(p.GetTempTag("SacrificeConfirm"))||0;
	p.SetTempTag("SacrificeConfirm",null);
	if(button==1 && expires>=Date.now()) Sacrifice_Resurrect(p,true);
}

// A container can be recovered only if its contents haven't been supplemented
// with property that was not on the original corpse.
function Sacrifice_SnapshotContents(container)
{
	const list=[];
	if(container.itemsinside>0)
		for(let item=container.FirstItem();!container.FinishedItems();item=container.NextItem())
			if(ValidateObject(item)) list.push([item.serial,item.amount,Sacrifice_SnapshotContents(item)]);
	return list;
}
function Sacrifice_ContentsUnchanged(container,original)
{
	if(container.itemsinside>0)
		for(let item=container.FirstItem();!container.FinishedItems();item=container.NextItem())
		{
			if(!ValidateObject(item)) continue;
			const entry=original.find(e=>e[0]===item.serial);
			if(!entry || item.amount>entry[1] || !Sacrifice_ContentsUnchanged(item,entry[2])) return false;
		}
	return true;
}
