// Faction crafting and merchant titles.
// Prices, qualifications and vendor proximity are shard-configurable here.
const factionCraftConfig =
{
	weaponPrice: 1000,
	metalArmorPrice: 1000,
	rangedWeaponPrice: 1000,
	leatherArmorPrice: 750,
	clothingPrice: 200,
	merchantSkill: 900,
	vendorRange: 12,
	promptDuration: 2 * 60 * 1000,
	maxPending: 20,
	requireExceptional: false
};

const factionMerchantTitles =
[
	{ name: "Scribe", skill: 23 },
	{ name: "Carpenter", skill: 11 },
	{ name: "Tinker", skill: 37 },
	{ name: "Blacksmith", skill: 7 },
	{ name: "Bowyer", skill: 8 },
	{ name: "Tailor", skill: 34 }
];

const factionCraftQueues = new Map();
const factionCraftMenus = new Map();

function FactionCraftMember( pUser )
{
	return ValidateObject( pUser ) && pUser.isChar && !pUser.npc && !pUser.dead &&
		TriggerEvent( 7511, "GetPlayerFaction", pUser ) && !TriggerEvent( 7511, "ReadFactionData", pUser ).leaveAt;
}

function GetFactionMerchantTitle( pUser )
{
	if( !ValidateObject( pUser ) || !TriggerEvent( 7511, "GetPlayerFaction", pUser )) return "";
	const memberData = TriggerEvent( 7511, "ReadFactionData", pUser );
	const merchantTitle = factionMerchantTitles.find( title => title.name === memberData.merchantTitle );
	return merchantTitle && pUser.baseskills[merchantTitle.skill] >= factionCraftConfig.merchantSkill ? merchantTitle.name : "";
}

function ClearFactionCraftMenu( pUser )
{
	factionCraftQueues.delete( pUser.serial );
	factionCraftMenus.delete( pUser.serial );
}

function ClearFactionCraftMenus()
{
	factionCraftQueues.clear();
	factionCraftMenus.clear();
}

function CreateFactionCraftGump( title, height )
{
	const craftGump = new Gump;
	craftGump.AddPage( 0 );
	craftGump.AddBackground( 0, 0, 420, height, 5054 );
	craftGump.AddText( 22, 16, 0x0481, title );
	return craftGump;
}

function AddFactionCraftButton( craftGump, xPos, yPos, buttonID, label )
{
	craftGump.AddButton( xPos, yPos, 4005, 4007, 1, 0, buttonID );
	craftGump.AddText( xPos + 34, yPos, 0, label );
}

function DisplayFactionMerchantTitles( pUser )
{
	if( !FactionCraftMember( pUser ) || !pUser.socket ) return;
	if( factionCraftMenus.has( pUser.serial ))
	{
		pUser.SysMessage( "Please finish your current faction crafting menu first." );
		return;
	}
	const craftGump = CreateFactionCraftGump( "Faction merchant titles", 310 );
	craftGump.AddText( 22, 48, 0, "Current title: " + ( GetFactionMerchantTitle( pUser ) || "None" ));
	craftGump.AddText( 22, 74, 0, "Requires " + ( factionCraftConfig.merchantSkill / 10 ).toFixed( 1 ) + " base skill." );
	for( let index = 0; index < factionMerchantTitles.length; ++index )
	{
		const merchantTitle = factionMerchantTitles[index];
		const yPos = 106 + index * 26;
		if( pUser.baseskills[merchantTitle.skill] >= factionCraftConfig.merchantSkill )
			AddFactionCraftButton( craftGump, 22, yPos, 10 + index, merchantTitle.name );
		else craftGump.AddText( 56, yPos, 0, merchantTitle.name + " (not qualified)" );
	}
	AddFactionCraftButton( craftGump, 22, 270, 20, "Remove merchant title" );
	factionCraftMenus.set( pUser.serial, { page: "merchant" });
	craftGump.Send( pUser.socket );
	craftGump.Free();
}

function GetFactionCraftProfile( iEquipment, craftEntryID )
{
	if( !ValidateObject( iEquipment ) || !iEquipment.isItem || iEquipment.layer <= 0 || iEquipment.layer > 24 || iEquipment.layer === 21 ||
		iEquipment.isNewbie || iEquipment.amount !== 1 || TriggerEvent( 7511, "ReadFactionData", iEquipment ).role ||
		( factionCraftConfig.requireExceptional && iEquipment.rank !== 10 )) return null;
	const recipe = CreateEntries[craftEntryID];
	if( !recipe || !recipe.skills.length ) return null;
	const skill = recipe.skills[0][0];
	const isWeapon = iEquipment.layer <= 2 && iEquipment.hidamage > 0;
	if( isWeapon && ( skill === 7 || skill === 11 )) return { price: factionCraftConfig.weaponPrice, vendor: "FindFactionSmith", name: "blacksmith" };
	if( isWeapon && skill === 8 ) return { price: factionCraftConfig.rangedWeaponPrice, vendor: "FindFactionBowyer", name: "bowyer" };
	if( !isWeapon && ( skill === 7 || ( skill === 11 && iEquipment.layer === 2 )) && iEquipment.maxhp > 0 && iEquipment.def > 0 )
		return { price: factionCraftConfig.metalArmorPrice, vendor: "FindFactionSmith", name: "blacksmith" };
	if( !isWeapon && skill === 34 )
	{
		const leatherArmor = iEquipment.def > 0 && TriggerEvent( 4041, "IsLeatherRecipe", recipe );
		return { price: leatherArmor ? factionCraftConfig.leatherArmorPrice : factionCraftConfig.clothingPrice, vendor: "FindFactionTailor", name: "tailor" };
	}
	return null;
}

function IsFactionCraftVendor( pUser, pVendor, sectionPattern )
{
	if( !ValidateObject( pVendor ) || !pVendor.npc || !pVendor.isShop || pVendor.dead ||
		pVendor.worldnumber !== pUser.worldnumber || pVendor.instanceID !== pUser.instanceID ||
		!pVendor.region || !pUser.region || pVendor.region.id !== pUser.region.id ||
		!sectionPattern.test( String( pVendor.sectionID || "" ).toLowerCase() )) return false;
	return !pVendor.factionID || pVendor.factionID === pUser.factionID;
}

function FindFactionSmith( pUser, pVendor )
{
	return IsFactionCraftVendor( pUser, pVendor, /blacksmith|weaponsmith|armorer/ );
}

function FindFactionBowyer( pUser, pVendor )
{
	return IsFactionCraftVendor( pUser, pVendor, /bowyer|fletcher/ );
}

function FindFactionTailor( pUser, pVendor )
{
	return IsFactionCraftVendor( pUser, pVendor, /tailor/ );
}

function CanImbueFactionCraft( pUser, iEquipment, craftEntryID )
{
	if( !FactionCraftMember( pUser ) || !TriggerEvent( 7511, "InFactionWorld", pUser ) ||
		!ValidateObject( iEquipment ) || !TriggerEvent( 7511, "IsInFactionBackpack", pUser, iEquipment ) || !pUser.region ) return null;
	const profile = GetFactionCraftProfile( iEquipment, craftEntryID );
	if( !profile || pUser.ResourceCount( 0x0EF2, 0x0482 ) < profile.price ) return null;
	for( let townID = 1; townID <= 8; ++townID )
	{
		const iTownStone = TriggerEvent( 7511, "FindTownStone", townID );
		if( !ValidateObject( iTownStone ) || !iTownStone.region || iTownStone.region.id !== pUser.region.id ||
			!pUser.InRange( iTownStone, 120 ) || TriggerEvent( 7511, "ReadFactionData", iTownStone ).owner !== pUser.factionID ) continue;
		return AreaCharacterFunction( profile.vendor, pUser, factionCraftConfig.vendorRange ) > 0 ? profile : null;
	}
	return null;
}

function QueueFactionCraftPrompt( pUser, iEquipment, craftEntryID )
{
	if( !CanImbueFactionCraft( pUser, iEquipment, craftEntryID )) return;
	let craftQueue = factionCraftQueues.get( pUser.serial );
	if( !craftQueue )
	{
		craftQueue = [];
		factionCraftQueues.set( pUser.serial, craftQueue );
	}
	if( craftQueue.length >= factionCraftConfig.maxPending || craftQueue.some( entry => entry.serial === iEquipment.serial )) return;
	craftQueue.push( { serial: iEquipment.serial, craftEntryID: craftEntryID, expires: Date.now() + factionCraftConfig.promptDuration });
	ShowNextFactionCraftPrompt( pUser );
}

function ShowNextFactionCraftPrompt( pUser )
{
	if( !ValidateObject( pUser ) || !pUser.socket || factionCraftMenus.has( pUser.serial ) ||
		TriggerEvent( 4041, "HasPendingMakerPrompt", pUser )) return;
	const craftQueue = factionCraftQueues.get( pUser.serial );
	if( !craftQueue ) return;
	while( craftQueue.length )
	{
		const entry = craftQueue[0];
		const iEquipment = CalcItemFromSer( entry.serial );
		const profile = entry.expires > Date.now() ? CanImbueFactionCraft( pUser, iEquipment, entry.craftEntryID ) : null;
		if( !profile )
		{
			craftQueue.shift();
			continue;
		}
		const definition = TriggerEvent( 7511, "GetFactionDefinition", pUser.factionID );
		const craftGump = CreateFactionCraftGump( "Faction equipment imbuing", 220 );
		craftGump.AddText( 22, 48, 0, iEquipment.name );
		craftGump.AddText( 22, 76, 0, "Imbue for " + profile.price + " faction silver?" );
		craftGump.AddButton( 22, 108, 4005, 4007, 1, 0, 1 );
		craftGump.AddText( 56, 108, definition.hue, "Primary faction color" );
		craftGump.AddButton( 22, 138, 4005, 4007, 1, 0, 2 );
		craftGump.AddText( 56, 138, definition.secondaryHue, "Secondary faction color" );
		AddFactionCraftButton( craftGump, 22, 168, 3, "Do not imbue" );
		factionCraftMenus.set( pUser.serial, { page: "imbue", entry: entry, faction: pUser.factionID });
		craftGump.Send( pUser.socket );
		craftGump.Free();
		return;
	}
	factionCraftQueues.delete( pUser.serial );
}

function onGumpPress( pSocket, buttonID, gumpData )
{
	const pUser = pSocket.currentChar;
	if( !ValidateObject( pUser )) return;
	const menuContext = factionCraftMenus.get( pUser.serial );
	factionCraftMenus.delete( pUser.serial );
	if( !menuContext ) return;
	if( menuContext.page === "merchant" )
	{
		if( FactionCraftMember( pUser ))
		{
			const memberData = TriggerEvent( 7511, "ReadFactionData", pUser );
			const merchantTitle = factionMerchantTitles[buttonID - 10];
			if( buttonID === 20 || ( merchantTitle && pUser.baseskills[merchantTitle.skill] >= factionCraftConfig.merchantSkill ))
			{
				if( buttonID === 20 ) delete memberData.merchantTitle;
				else memberData.merchantTitle = merchantTitle.name;
				TriggerEvent( 7511, "SaveFactionData", pUser, memberData );
				pUser.Refresh();
			}
		}
	}
	else if( menuContext.page === "imbue" )
	{
		const craftQueue = factionCraftQueues.get( pUser.serial );
		if( craftQueue && craftQueue[0] === menuContext.entry ) craftQueue.shift();
		if( ( buttonID === 1 || buttonID === 2 ) && pUser.factionID === menuContext.faction && menuContext.entry.expires > Date.now() )
		{
			const iEquipment = CalcItemFromSer( menuContext.entry.serial );
			const profile = CanImbueFactionCraft( pUser, iEquipment, menuContext.entry.craftEntryID );
			if( profile )
			{
				const definition = TriggerEvent( 7511, "GetFactionDefinition", pUser.factionID );
				TriggerEvent( 7511, "ApplyFactionEquipmentImbuing", pUser, iEquipment, profile.price, buttonID === 1 ? definition.hue : definition.secondaryHue );
			}
			else pUser.SysMessage( "You no longer meet the faction imbuing requirements." );
		}
	}
	ShowNextFactionCraftPrompt( pUser );
}
