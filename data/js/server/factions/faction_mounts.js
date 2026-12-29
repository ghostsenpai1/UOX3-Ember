// Faction breeders and purchased warhorses. Allegiance is saved on the NPC itself.
const factionMountScript = 7513;
const factionMountConfig =
{
	silverPrice: 500,
	goldPrice: 3000,
	minimumRank: 2,
	controlSlots: 1,
	checkInterval: 15000,
	purchaseRange: 3,
	sections: [ "faction_warhorse_1", "faction_warhorse_2", "faction_warhorse_3", "faction_warhorse_4" ]
};

const factionMountMenus = new Map();

function ClearFactionMountMenu( pUser )
{
	factionMountMenus.delete( pUser.serial );
}

function ClearFactionMountMenus()
{
	factionMountMenus.clear();
}

function GetFactionMountData( pMount )
{
	return TriggerEvent( 7511, "ReadFactionData", pMount );
}

function IsEligibleFactionRider( pUser, factionID )
{
	return ValidateObject( pUser ) && pUser.isChar && !pUser.npc && !pUser.dead &&
		factionID > 0 && TriggerEvent( 7511, "GetPlayerFaction", pUser ) === factionID &&
		!TriggerEvent( 7511, "ReadFactionData", pUser ).leaveAt &&
		TriggerEvent( 7511, "GetFactionRank", pUser ) >= factionMountConfig.minimumRank;
}

function CanUseFactionBreeder( pUser, pBreeder )
{
	if( !ValidateObject( pBreeder ) || !pBreeder.npc || pBreeder.dead ||
		pBreeder.sectionID !== "faction_horse_breeder" || !IsEligibleFactionRider( pUser, pBreeder.factionID ) ||
		!TriggerEvent( 7511, "InFactionWorld", pUser ) || !pUser.InRange( pBreeder, factionMountConfig.purchaseRange ) ||
		pUser.worldnumber !== pBreeder.worldnumber || pUser.instanceID !== pBreeder.instanceID ) return false;
	const breederData = GetFactionMountData( pBreeder );
	if( breederData.role !== "vendor" || breederData.kind !== "faction_horse_breeder" ) return false;
	const iTownStone = TriggerEvent( 7511, "FindTownStone", breederData.town );
	if( !ValidateObject( iTownStone )) return false;
	const townData = TriggerEvent( 7511, "ReadFactionData", iTownStone );
	return townData.owner === pBreeder.factionID && ( townData.employees || [] ).some( employee => employee.serial === pBreeder.serial && employee.role === "vendor" );
}

function DisplayFactionBreederMenu( pUser, pBreeder )
{
	if( !pUser.socket || !CanUseFactionBreeder( pUser, pBreeder ))
	{
		pUser.SysMessage( "Only eligible faction members of rank " + factionMountConfig.minimumRank + " or higher may purchase a warhorse here." );
		return;
	}
	const mountGump = new Gump;
	mountGump.AddPage( 0 );
	mountGump.AddBackground( 0, 0, 420, 210, 5054 );
	mountGump.AddText( 22, 16, 0x0481, "Faction horse breeder" );
	mountGump.AddText( 22, 50, 0, TriggerEvent( 7511, "GetFactionName", pBreeder.factionID ) + " warhorse" );
	mountGump.AddText( 22, 78, 0, "Price: " + factionMountConfig.silverPrice + " silver and " + factionMountConfig.goldPrice + " gold" );
	mountGump.AddText( 22, 106, 0, "Follower slots: " + factionMountConfig.controlSlots );
	mountGump.AddButton( 22, 152, 4005, 4007, 1, 0, 1 );
	mountGump.AddText( 56, 152, 0, "Purchase" );
	mountGump.AddButton( 220, 152, 4005, 4007, 1, 0, 2 );
	mountGump.AddText( 254, 152, 0, "Cancel" );
	factionMountMenus.set( pUser.serial, { breeder: pBreeder.serial, expires: Date.now() + 60000 });
	mountGump.Send( pUser.socket );
	mountGump.Free();
}

function onGumpPress( pSocket, buttonID, gumpData )
{
	const pUser = pSocket.currentChar;
	if( !ValidateObject( pUser )) return;
	const menuContext = factionMountMenus.get( pUser.serial );
	factionMountMenus.delete( pUser.serial );
	if( !menuContext || buttonID !== 1 || menuContext.expires <= Date.now() ) return;
	const pBreeder = CalcCharFromSer( menuContext.breeder );
	if( !CanUseFactionBreeder( pUser, pBreeder )) return;
	PurchaseFactionWarhorse( pUser, pBreeder );
}

function PurchaseFactionWarhorse( pUser, pBreeder )
{
	if( !CanUseFactionBreeder( pUser, pBreeder ) || !ValidateObject( pUser.pack )) return;
	const maxControlSlots = GetServerSetting( "MaxControlSlots" );
	const maxFollowers = GetServerSetting( "MaxFollowers" );
	if( ( maxControlSlots > 0 && pUser.controlSlotsUsed + factionMountConfig.controlSlots > maxControlSlots ) ||
		( maxFollowers > 0 && pUser.petCount >= maxFollowers ))
	{
		pUser.SysMessage( "You cannot control another follower." );
		return;
	}
	if( pUser.ResourceCount( 0x0EF2, 0x0482 ) < factionMountConfig.silverPrice ||
		pUser.ResourceCount( 0x0EED, 0 ) < factionMountConfig.goldPrice )
	{
		pUser.SysMessage( "You do not have enough silver and gold in your backpack." );
		return;
	}
	const npcSection = factionMountConfig.sections[pBreeder.factionID - 1];
	if( !npcSection ) return;
	const pMount = SpawnNPC( npcSection, pUser.x, pUser.y, pUser.z, pUser.worldnumber, pUser.instanceID, false );
	if( !ValidateObject( pMount )) return;
	const silverPaid = pUser.UseResource( factionMountConfig.silverPrice, 0x0EF2, 0x0482 );
	const goldPaid = silverPaid === factionMountConfig.silverPrice ? pUser.UseResource( factionMountConfig.goldPrice, 0x0EED, 0 ) : 0;
	if( silverPaid !== factionMountConfig.silverPrice || goldPaid !== factionMountConfig.goldPrice )
	{
		if( silverPaid > 0 ) CreateDFNItem( pUser.socket, pUser, "faction_silver", silverPaid, "ITEM", true );
		if( goldPaid > 0 ) CreateDFNItem( pUser.socket, pUser, "0x0EED", goldPaid, "ITEM", true );
		pMount.Delete();
		return;
	}
	pMount.factionID = pBreeder.factionID;
	pMount.controlSlots = factionMountConfig.controlSlots;
	pMount.owner = pUser;
	pMount.tamed = true;
	pMount.loyalty = 100;
	pUser.controlSlotsUsed += pMount.controlSlots;
	pUser.AddFollower( pMount );
	pMount.Follow( pUser );
	TriggerEvent( 7511, "SaveFactionData", pMount, { role: "warhorse", owner: pUser.serial });
	pMount.StartTimer( factionMountConfig.checkInterval, 1, factionMountScript );
	pMount.Refresh();
	pUser.SysMessage( "Your faction warhorse is ready." );
}

function onCharDoubleClick( pUser, pTarget )
{
	if( !ValidateObject( pTarget ) || !ValidateObject( pUser )) return false;
	if( pTarget.sectionID === "faction_horse_breeder" )
	{
		DisplayFactionBreederMenu( pUser, pTarget );
		return false;
	}
	const mountData = GetFactionMountData( pTarget );
	if( mountData.role !== "warhorse" ) return true;
	if( !TriggerEvent( 7511, "FactionsEnabled" ))
	{
		ConvertFactionWarhorse( pTarget );
		return true;
	}
	if( !IsEligibleFactionRider( pUser, pTarget.factionID ) || !ValidateObject( pTarget.owner ) ||
		pTarget.owner.serial !== pUser.serial )
	{
		pUser.SysMessage( "You may only ride your own faction warhorse while you meet its faction and rank requirements." );
		return false;
	}
	return true;
}

function CheckFactionRider( pUser )
{
	if( !ValidateObject( pUser ) || !pUser.isonhorse ) return;
	const iMount = pUser.FindItemLayer( 25 );
	if( !ValidateObject( iMount )) return;
	const pMount = CalcCharFromSer( iMount.morex );
	if( !ValidateObject( pMount ) || GetFactionMountData( pMount ).role !== "warhorse" ) return;
	if( !IsEligibleFactionRider( pUser, pMount.factionID ) || !ValidateObject( pMount.owner ) || pMount.owner.serial !== pUser.serial )
	{
		pUser.Dismount();
		if( pUser.socket ) pUser.SysMessage( "You no longer meet the requirements to ride this faction warhorse." );
	}
}

function ConvertFactionWarhorse( pMount )
{
	if( !ValidateObject( pMount ) || GetFactionMountData( pMount ).role !== "warhorse" ) return;
	if( pMount.mounted && ValidateObject( pMount.owner ))
	{
		const pRider = pMount.owner;
		const iMount = pRider.FindItemLayer( 25 );
		if( ValidateObject( iMount ) && iMount.morex === pMount.serial ) pRider.Dismount();
	}
	// A purchased pet remains owned and stabled as before, but loses faction bonuses.
	pMount.factionID = 0;
	TriggerEvent( 7511, "SaveFactionData", pMount, {} );
	pMount.sectionID = "horse";
	pMount.id = 0x00E4;
	pMount.orgID = 0x00E4;
	pMount.colour = 0;
	pMount.orgSkin = 0;
	pMount.strength = Math.min( pMount.strength, 98 );
	pMount.dexterity = Math.min( pMount.dexterity, 75 );
	pMount.intelligence = Math.min( pMount.intelligence, 10 );
	pMount.maxhp = Math.min( pMount.maxhp, 98 );
	pMount.health = Math.min( pMount.health, pMount.maxhp );
	pMount.maxstamina = Math.min( pMount.maxstamina, 75 );
	pMount.stamina = Math.min( pMount.stamina, pMount.maxstamina );
	pMount.maxmana = Math.min( pMount.maxmana, 10 );
	pMount.mana = Math.min( pMount.mana, pMount.maxmana );
	pMount.lodamage = 3;
	pMount.hidamage = 4;
	pMount.Resist( 1, 9 );
	pMount.skillToPeace = 265;
	pMount.skillToProv = 265;
	if( /^(a )?war ?horse$/i.test( pMount.name )) pMount.name = "a horse";
	pMount.RemoveScriptTrigger( factionMountScript );
	pMount.Refresh();
}

function onStart( pMount )
{
	if( !ValidateObject( pMount ) || !pMount.isChar || GetFactionMountData( pMount ).role !== "warhorse" ) return;
	if( !TriggerEvent( 7511, "FactionsEnabled" )) ConvertFactionWarhorse( pMount );
	else pMount.StartTimer( factionMountConfig.checkInterval, 1, factionMountScript );
}

function onTimer( pMount, timerID )
{
	if( timerID !== 1 || !ValidateObject( pMount ) || GetFactionMountData( pMount ).role !== "warhorse" ) return;
	if( !TriggerEvent( 7511, "FactionsEnabled" ))
	{
		ConvertFactionWarhorse( pMount );
		return;
	}
	if( pMount.mounted && ValidateObject( pMount.owner )) CheckFactionRider( pMount.owner );
	pMount.StartTimer( factionMountConfig.checkInterval, 1, factionMountScript );
}
