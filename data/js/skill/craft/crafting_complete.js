/// <reference path="../../definitions.d.ts" />
// @ts-check
// This script triggers for items right after they've been crafted
const scriptID = 4033;

// Runic tool balance is loaded from jsdata/crafting/runic.json.
var runicHammersEnabled = false;
var runicProfiles = [];
var runicConfigAttempted = false;
function LoadRunicConfig()
{
    if (runicConfigAttempted) return;
    runicConfigAttempted = true;
    var file = new UOXCFile(), opened = false, contents = "";
    try
    {
        file.Open("runic.json","r","crafting",true);
        if (file.Length() < 0) throw new Error("File unavailable");
        opened = true;
        while (!file.EOF())
        {
            var line = file.ReadUntil("\n");
            if (line != null) contents += line;
        }
        var config = JSON.parse(contents.replace(/^\uFEFF/,"").replace(/\u00FF/g,"").replace(/\u00A0/g," ").trim());
        if (!Array.isArray(config.profiles)) throw new Error("Missing runic profiles");
        var profiles = [];
        config.profiles.forEach(function(profile)
        {
            if (!Number.isInteger(profile.id) || profile.id < 1 || profile.id > 11 || profiles[profile.id] ||
                typeof profile.section != "string" || !profile.section.length || !Number.isInteger(profile.hue) ||
                !Number.isInteger(profile.minProperties) || !Number.isInteger(profile.maxProperties) ||
                profile.minProperties < 1 || profile.maxProperties < profile.minProperties || profile.maxProperties > 5 ||
                !Number.isInteger(profile.aosMinIntensity) || !Number.isInteger(profile.aosMaxIntensity) ||
                profile.aosMinIntensity < 0 || profile.aosMaxIntensity > 100 || profile.aosMinIntensity > profile.aosMaxIntensity ||
                !Number.isInteger(profile.mlMinIntensity) || profile.mlMinIntensity < 0 || profile.mlMinIntensity > 100)
                throw new Error("Invalid runic profile");
            profiles[profile.id] = profile;
        });
        runicProfiles = profiles;
        runicHammersEnabled = config.enabled === true;
    }
    catch (error) { Console.Error("Runic crafting: jsdata/crafting/runic.json: " + error); }
    finally { if (opened) file.Close(); file.Free(); }
}

function GetRunicProfile( tool )
{
    LoadRunicConfig();
	if( !runicHammersEnabled || !ValidateObject( tool )) return 0;
	for( var i = 1; i < runicProfiles.length; ++i )
		if( runicProfiles[i] && tool.sectionID == runicProfiles[i].section ) return i;
	return 0;
}

function WearRunicTool( socket, tool )
{
	if( !ValidateObject( tool ) || tool.usesLeft <= 0 ) return;
	tool.usesLeft -= 1;
	if( tool.usesLeft == 0 && GetServerSetting( "ToolUseBreak" ))
	{
		tool.Delete();
		socket.SysMessage( GetDictionaryEntry( 10202, socket.language ));
	}
}

// Damage bonus applied to exceptional weapons
const exceptionalDamageBonusUOR = 4; // 4 flat bonus damage
const exceptionalDamageBonusAoS = 35; // 35% bonus damage (originally 20% in publish 17, modified in publish 19)

// Armor bonuses for exceptional armors
const exceptionalArmorBonusUOR = 20; // 20% bonus to AR
const exceptionalArmorBonusAoS = 15; // 15% bonus to resists

/** @type { ( mSock: Socket, objChar: Character, objItem: Item, createEntryId: number, runicProfile?: number ) => void } */
function onMakeItem( pSock, pCrafter, itemCrafted, craftEntryID, runicProfile )
{
    if (runicProfile) LoadRunicConfig();
	if( pSock == null || !ValidateObject( pCrafter ))
		return;

	if( !ValidateObject( itemCrafted ))
	{
		if( craftEntryID != 0 )
		{
			// Crafting failed - let's handle any after effects of that failure to craft!
			HandleFailedCrafting( pSock, pCrafter, craftEntryID );
		}
		return;
	}

	// Apply special effect based on item crafted
	if( ValidateObject( itemCrafted ))
	{
		var coreShardEraValue = EraStringToNum( GetServerSetting( "CoreShardEra" ));
		var aosCraft = coreShardEraValue >= EraStringToNum( "aos" );
        if( aosCraft )
        {
            TriggerEvent( 4041, "ApplyCraftMaterial", itemCrafted, craftEntryID );
            TriggerEvent( 4041, "QueueMakerPrompt", pCrafter, itemCrafted );
        }
		// Exceptional crafting tools receive twice their standard uses.
		if( aosCraft && itemCrafted.rank == 10 && itemCrafted.maxUses > 0 && itemCrafted.usesLeft > 0 &&
			( TriggerEvent( 4031, "GetCraftToolEntry", pCrafter, itemCrafted ) || itemCrafted.id == 0x0fbf || itemCrafted.id == 0x0fc0 ))
		{
			var newUses = Math.min( 65535, itemCrafted.usesLeft * 2 );
			itemCrafted.maxUses = Math.min( 65535, itemCrafted.maxUses * 2 );
			itemCrafted.usesLeft = Math.min( itemCrafted.maxUses, newUses );
		}
		// Boards sawn from advanced lumber retain the source resource's identity.
		if( itemCrafted.id == 0x1bd7 || itemCrafted.id == 0x1bda )
		{
			var woodName = TriggerEvent( 4038, "GetWoodMaterialName", itemCrafted.color );
			if( woodName )
			{
				itemCrafted.name = woodName + " board";
				itemCrafted.sectionID = woodName + "_board";
			}
		}
		var craftMapEntry = TriggerEvent( 4038, "GetCraftMapEntryByMakeID", craftEntryID );
		if( craftMapEntry && craftMapEntry.craftComplete )
		{
			if( HandleCraftCompleteType( pSock, pCrafter, itemCrafted, craftEntryID, craftMapEntry.craftComplete ))
			{
				return;
			}
		}

		// Fallback support for older entries not yet moved into JSON
		switch( craftEntryID )
		{
			case 239: // necklace
			case 240: // necklace
			case 241: // earrings
			case 242: // necklace
			case 243: // bracelet
				// Name the jewelry after the gems used to craft them
				itemCrafted.name = pCrafter.GetTempTag( "targetedSubResourceName" ) + " " + itemCrafted.name;
				ClearTagsAndScript( pCrafter );
				return;
			case 63: // Small Chest
			case 64: // Small Crate
			case 65: // Medium Crate
			case 67: // Large Crate
			case 68: // Chest
			case 70: // Armoire
			case 71: // Armoire
				// Add locks (and keys) to these containers if player has high enough Tinkering skill
				var createEntry = CreateEntries[craftEntryID];
				var skills = createEntry.skills; // list of skill requirements
				for( var i = 0; i < skills.length; i++ )
			    {
			        var skillReq = skills[i];
			        var skillNumber = skillReq[0];
					var minSkill = skillReq[1];

					if( skillNumber == 11 ) // Carpentry
					{
						// Do a random check to see if player succeeds at making a lock for the container
						if( pCrafter.skills.tinkering >= RandomNumber( minSkill / 2, 1000 ))
						{
							// Great success! Add a key to the container, set MORE values to match for both!
							var newKey = CreateDFNItem( pSock, pCrafter, "0x100E", 1, "ITEM", true );
							newKey.container = itemCrafted;
							newKey.PlaceInPack();
							newKey.name = "key for " + itemCrafted.name;

							// Set more of key AND box to match serial of box
							newKey.more = itemCrafted.serial;
							itemCrafted.more = itemCrafted.serial;
							pSock.SysMessage( GetDictionaryEntry( 12009, pSock.language )); // You added a lock and key to the container!
						}
						break;
					}
				}
				ClearTagsAndScript( pCrafter );
				return;
			case 290: // Potion: Agility
			case 291: // Potion: Greater Agility
			case 292: // Potion: Lesser Cure
			case 293: // Potion: Cure
			case 294: // Potion: Greater Cure
			case 295: // Potion: Lesser Explosion
			case 296: // Potion: Explosion
			case 297: // Potion: Greater Explosion
			case 298: // Potion: Lesser Heal
			case 299: // Potion: Heal
			case 300: // Potion: Greater heal
			case 301: // Potion: Lesser Poison
			case 302: // Potion: Poison
			case 303: // Potion: Greater Poison
			case 304: // Potion: Deadly Poison
			case 305: // Potion: Refresh
			case 306: // Potion: Total Refresh
			case 307: // Potion: Strength
			case 308: // Potion: Greater Strength
			case 309: // Potion: Nightsight
				// Players auto-identify potions they craft
				itemCrafted.name = itemCrafted.name2;
				itemCrafted.name2 = "#";
				ClearTagsAndScript( pCrafter );
				return;
			case 2000: // local map
			case 2001: // city map
			case 2002: // sea chart
				CraftedMapCoords( pSock, itemCrafted );
				ClearTagsAndScript( pCrafter );
				return;
			case 0: // Failed to craft item
			default:
				break;
		}

		// Apply bonuses to exceptional items crafted, if rank system is enabled for items (T2A and beyond)
		if( aosCraft || ( coreShardEraValue >= EraStringToNum( "t2a" ) && GetServerSetting( "RankSystem" )))
		{
			if( itemCrafted.layer > 1 && itemCrafted.hidamage <= 0 && itemCrafted.maxhp > 0 && itemCrafted.rank == 10 &&
				( itemCrafted.def > 0 || ( aosCraft && ( itemCrafted.resistHeat > 0 || itemCrafted.resistCold > 0 || itemCrafted.resistPoison > 0 || itemCrafted.resistLightning > 0 ))) &&
				( coreShardEraValue < EraStringToNum( "ml" ) || itemCrafted.layer != 2 ) )
			{
				// Apply bonuses to exceptionally crafted Armor
				ApplyExceptionalArmorBonuses( pCrafter, itemCrafted, coreShardEraValue );
			}
			else if( itemCrafted.layer <= 2 && itemCrafted.hidamage > 0 && itemCrafted.rank == 10 )
			{
				// Apply bonuses to exceptionally crafted Weapons
				ApplyExceptionalWeaponBonuses( pCrafter, itemCrafted, coreShardEraValue );
			}
		}

		// The native crafting timer carries the selected tool profile until completion.
		if( runicHammersEnabled && runicProfiles[runicProfile] && coreShardEraValue >= EraStringToNum( "uor" ))
		{
			if( coreShardEraValue >= EraStringToNum( "aos" ))
			{
				ApplyAosRunicBonuses( itemCrafted, coreShardEraValue, runicProfile );
			}
			else if( runicProfile <= 8 && itemCrafted.layer <= 2 && itemCrafted.hidamage > 0 )
			{
				ApplyRunicWeaponBonuses( pCrafter, itemCrafted, coreShardEraValue, runicProfiles[runicProfile].hue );
			}
		}
	}

	// The runic effect was dispatched directly and does not own other crafting tags.
	if( !runicProfile ) ClearTagsAndScript( pCrafter );
	if( ValidateObject( itemCrafted ) && craftEntryID ) TriggerEvent( 7512, "QueueFactionCraftPrompt", pCrafter, itemCrafted, craftEntryID );
}

/** @type { ( pSock: Socket, pCrafter: Character, itemCrafted: Item, craftEntryID: number, craftComplete: object ) => boolean } */
function HandleCraftCompleteType( pSock, pCrafter, itemCrafted, craftEntryID, craftComplete )
{
	if( !craftComplete || !craftComplete.type )
	{
		return false;
	}

	switch( craftComplete.type )
	{
		case "gemJewelry":
			ApplyGemJewelryName( pCrafter, itemCrafted );
			ClearTagsAndScript( pCrafter );
			return true;

		case "lockableContainer":
			ApplyCraftedContainerLock( pSock, pCrafter, itemCrafted, craftEntryID );
			ClearTagsAndScript( pCrafter );
			return true;

		case "autoIdentifyPotion":
			ApplyPotionAutoIdentify( itemCrafted );
			ClearTagsAndScript( pCrafter );
			return true;

		case "craftedMap":
			CraftedMapCoords( pSock, itemCrafted );
			ClearTagsAndScript( pCrafter );
			return true;
	}

	return false;
}

/** @type { ( itemCrafted: Item ) => void } */
function ApplyPotionAutoIdentify( itemCrafted )
{
	itemCrafted.name = itemCrafted.name2;
	itemCrafted.name2 = "#";
}

/** @type { ( pSock: Socket, pCrafter: Character, itemCrafted: Item, craftEntryID: number ) => void } */
function ApplyCraftedContainerLock( pSock, pCrafter, itemCrafted, craftEntryID )
{
	var createEntry = CreateEntries[craftEntryID];
	if( !createEntry )
		return;

	var skills = createEntry.skills;
	if( !skills )
		return;

	for( var i = 0; i < skills.length; i++ )
	{
		var skillReq = skills[i];
		var skillNumber = skillReq[0];
		var minSkill = skillReq[1];

		if( skillNumber == 11 ) // Carpentry
		{
			if( pCrafter.skills.tinkering >= RandomNumber( minSkill / 2, 1000 ))
			{
				var newKey = CreateDFNItem( pSock, pCrafter, "0x100E", 1, "ITEM", true );
				newKey.container = itemCrafted;
				newKey.PlaceInPack();
				newKey.name = "key for " + itemCrafted.name;

				newKey.more = itemCrafted.serial;
				itemCrafted.more = itemCrafted.serial;
				pSock.SysMessage( GetDictionaryEntry( 12009, pSock.language ));
			}
			break;
		}
	}
}

/** @type { ( pCrafter: Character, itemCrafted: Item ) => void } */
function ApplyGemJewelryName( pCrafter, itemCrafted )
{
	var gemName = pCrafter.GetTempTag( "targetedSubResourceName" );
	if( gemName )
	{
		itemCrafted.name = gemName + " " + itemCrafted.name;
	}
}

function CraftedMapCoords( socket, mapItem )
{
	var pUser = socket.currentChar;
	var skillValue = ( pUser.baseskills.cartography / 10 ).toFixed(1);
	// Define the minimum and maximum distances
	if( mapItem.sectionID == "craftedlocalmap" ) 
	{
		var minDist = 32;
	}
	else if( mapItem.sectionID == "craftedcitymap" )
	{
		var minDist = 64;
	}
	else {
		var minDist = 92;
	}
	var maxDist = 200;
	// Linear interpolation for distance based on skill
	var dist = Math.round(minDist + (maxDist - minDist) * (skillValue / 100));
	if( mapItem.sectionID == "craftedlocalmap" ) 
	{
		var size = 200;
	}
	else if( mapItem.sectionID == "craftedcitymap" )
	{
		var size = 300;
	}
	else
	{
		// Define the minimum and maximum sizes
		var minSize = 300;
		var maxSize = 400;
		// Linear interpolation for size based on skill
		var size = Math.round( minSize + ( maxSize - minSize ) * ( skillValue / 100 ));
	}
	mapItem.SetTag( "dimensions", size + "," + size );																						// saves information for the map to be reopened
	mapItem.SetTag( "boundingbox", ( pUser.x - dist ) + "," + ( pUser.y - dist ) + "," + ( pUser.x + dist ) + "," + ( pUser.y + dist ));	// saves information for the map to be reopened
	mapItem.SetTag( "Drawn", 1 );
	ClearTagsAndScript( pUser );
}

function ApplyExceptionalArmorBonuses( pCrafter, itemCrafted, coreShardEraValue )
{
	// Armors
	if( coreShardEraValue <= EraStringToNum( "lbr" ))
	{
		// T2A - http://web.archive.org/web/19991002054003/uo.stratics.com/strat/blacksmith.htm
		// LBR/Pre-AoS - https://web.archive.org/web/20020607153623/http://uo.stratics.com/content/guides/blacksmith/blacessay.shtml
		// Exceptional Plate = AR of 36 (+20%), Durability = +5 to +10 hps
		// Exceptional Heater = with 70% parrying 1 less AR than Chaos Shield, Durability = +5 to +10 hps
		// 20% bonus to armor's AR, 5-10 extra HP
		itemCrafted.def = Math.round( itemCrafted.def * ( 1 + ( exceptionalArmorBonusUOR / 100 )));
		itemCrafted.maxhp += RandomNumber( 5, 10 );
		itemCrafted.health = itemCrafted.maxhp;
	}
	else // AoS and beyond
	{
		// https://www.uoguide.com/Exceptional
		/* An exceptionally made piece of Armor will gain a 15% bonus that is distributed randomly
		among the base resistances of that item. For example, an exceptionally made Platemail Tunic
		could have 5% applied to Physical, 6% to Fire, and 2% to each Cold and Poison. Or, and this
		would be extremely rare, all 15% could be added to Physical.*/
		var totalExceptionalArmorBonus = exceptionalArmorBonusAoS;
		if( coreShardEraValue >= EraStringToNum( "ml" ))
		{
			// Arms Lore bonus
			// Publish 44, 2007
			// When a piece of armor (not including shields) is exceptionally crafted, it will receive a resist
			// bonus based on the pCrafter’s Arms Lore skill. For every 20 points of Arms Lore, one resist normally
			// available on that piece of armor will be raised by 1, for a total possible bonus of 5 distributed
			// randomly. (Ex. At GM Arms Lore, the total resist bonus is +5%. One resist could receive the
			// full +5% bonus. Alternatively, one resist could receive +2%, and three other resists could
			// receive +1%, for the total of +5%.)

			// https://www.uoguide.com/Exceptional
			/* Exceptionally crafted armor also receives an additional 1% bonus (again randomly distributed)
			for every 20 points of Arms Lore your character has. The maximum bonus is therefore 20%.
			However, the total additional points from Exceptional and Arms Lore is capped at 20%.*/
			totalExceptionalArmorBonus += Math.min( Math.floor(( pCrafter.skills.armslore / 10 ) / 20 ), 5 );
		}

		// Distribute bonus randomly among the different resist types
		var bonusPoints = DistributeBonusPoints( totalExceptionalArmorBonus, 5 );
		itemCrafted.def += bonusPoints[0]; // def used as "resistPhysical"
		itemCrafted.resistHeat += bonusPoints[1];
		itemCrafted.resistCold += bonusPoints[2];
		itemCrafted.resistPoison += bonusPoints[3];
		itemCrafted.resistLightning += bonusPoints[4];
	}
}

function ApplyExceptionalWeaponBonuses( pCrafter, itemCrafted, coreShardEraValue )
{
	// Weapons
	if( coreShardEraValue <= EraStringToNum( "lbr" ))
	{
		// T2A - http://web.archive.org/web/19991002054003/uo.stratics.com/strat/blacksmith.htm
		/* Exceptional Weapons and Armor have more Durability and do more damage or give more protection than Average Weapons and Armor do. Examples:
			Exceptional Viking = 26+ Damage + 1-3 Damage (Ruin/Might), Durability = +10 to +20 hps*/

		// Weapon Damage Bonus
		switch( GetServerSetting( "WeaponDamageBonusType" ))
		{
			case 0: // Apply flat weapon damage bonus to .hidamage
				itemCrafted.hidamage += exceptionalDamageBonusUOR;
				break;
			case 1: // Split weapon damage bonus between .lodamage and .hidamage
				itemCrafted.lodamage += Math.round( exceptionalDamageBonusUOR / 2 );
				itemCrafted.hidamage += Math.round( exceptionalDamageBonusUOR / 2 );
				break;
			case 2: // Apply flat weapon damage bonus to BOTH .lodamage and .hidamage
				itemCrafted.lodamage += exceptionalDamageBonusUOR;
				itemCrafted.hidamage += exceptionalDamageBonusUOR;
				break;
			default:
				break;
		}

		// Weapon Durability Bonus
		itemCrafted.maxhp += RandomNumber( 10, 20 ); // +10 to +20 hp
		itemCrafted.health = itemCrafted.maxhp;
	}
	else // AoS and beyond
	{
		/* Publish 17
			“Exceptional” weapons gain a 20% bonus to their damage rating (except for Runic weapons, which will only get a 10% bonus).*/
		/* Publish 19
			The “exceptional” bonus for player-crafted items (weapons and armor) has been improved to 35%.*/
		var totalExceptionalDamageBonus = exceptionalDamageBonusAoS;
		if( coreShardEraValue >= EraStringToNum( "ml" ))
		{
			// Add Arms Lore bonus
			// https://www.uoguide.com/Exceptional
			/*Exceptionally crafted Weapons get a 35% Damage Increase bonus as a free Item Property.
			This is boosted by 1% for every 20 points of Arms Lore your character has. The maximum bonus is therefore 40%.*/
			totalExceptionalDamageBonus += Math.min( Math.floor(( pCrafter.skills.armslore / 10 ) / 20 ), 5 );
		}
		// AoS exceptional quality increases the native damage property, never base damage.
		itemCrafted.damageIncrease = Math.max( itemCrafted.damageIncrease, totalExceptionalDamageBonus );
	}
}

function ApplyAosRunicBonuses( itemCrafted, era, profileID )
{
	if( !TriggerEvent( 3307, "IsAosLootEra" ) || itemCrafted.maxhp <= 0 ) return;
	var profile = runicProfiles[profileID];
	var category;
	if( itemCrafted.layer > 0 && itemCrafted.layer <= 2 && itemCrafted.hidamage > 0 && profileID <= 8 )
		category = "WEAPON";
	else if( itemCrafted.layer > 1 && itemCrafted.hidamage <= 0 && itemCrafted.def > 0 )
	{
		// Tailor runics are for leather, studded and bone armor, not ordinary clothing or hats.
		if( profileID > 8 && itemCrafted.good != 13 && itemCrafted.good != 14 ) return;
		category = itemCrafted.layer == 2 ? "SHIELD" : "ARMOR";
	}
	else return;
	var ml = era >= EraStringToNum( "ml" );
	// No Luck roll: the tool alone sets the number and intensity of crafted properties.
	TriggerEvent( 3307, "ApplyAosRunicProperties", itemCrafted, category, profile.minProperties, profile.maxProperties, ml ? profile.mlMinIntensity : profile.aosMinIntensity, ml ? 100 : profile.aosMaxIntensity );
}

function ApplyRunicWeaponBonuses( pCrafter, itemCrafted, coreShardEraValue, runicHammerType )
{
	// QUESTION: Should these bonuses show on crafted weapons as "normal" magic bonuses? accurate blah of might, etc.
	var weaponType = TriggerEvent( 2500, "GetWeaponType", null, itemCrafted.id );
	if( weaponType != "WRESTLING" && weaponType != "BOWS" && weaponType != "XBOWS" && weaponType != "THROWN" )
	{
		switch( runicHammerType )
		{
			case 0x0973: // Dull Copper Runic Hamer
				// Durable / Accurate
				itemCrafted.name = "Dull Copper Runic " + itemCrafted.name;
				itemCrafted.maxhp += 10;
				itemCrafted.SetTag( "accBonus", 50 );
				itemCrafted.AddScriptTrigger( 3301 ); // magic_weapon_accbonus.js
				break;
			case 0x0966: // Shadow Iron Runic Hammer
				// Durable / Ruin
				itemCrafted.name = "Shadow Iron Runic " + itemCrafted.name;
				itemCrafted.maxhp += 10;
				itemCrafted.hidamage += 1;
				break;
			case 0x07dd: // Copper Runic Hammer
				// Fortified / Surpassingly Accurate / Ruin
				itemCrafted.name = "Copper Runic " + itemCrafted.name;
				itemCrafted.maxhp += 40;
				itemCrafted.hidamage += 1;
				itemCrafted.SetTag( "accBonus", 100 );
				itemCrafted.AddScriptTrigger( 3301 ); // magic_weapon_accbonus.js
				break;
			case 0x06d6: // Bronze Runic Hammer
				// Fortified / Surpassingly Accurate / Might
				itemCrafted.name = "Bronze Runic " + itemCrafted.name;
				itemCrafted.maxhp += 40;
				itemCrafted.hidamage += 3;
				itemCrafted.SetTag( "accBonus", 100 );
				itemCrafted.AddScriptTrigger( 3301 ); // magic_weapon_accbonus.js
				break;
			case 0x08a5: // Gold Runic Hammer
				// Indestructible / Eminently Accurate / Force
				itemCrafted.name = "Gold Runic " + itemCrafted.name;
				itemCrafted.maxhp += 50;
				itemCrafted.hidamage += 5;
				itemCrafted.SetTag( "accBonus", 150 );
				itemCrafted.AddScriptTrigger( 3301 ); // magic_weapon_accbonus.js
				break;
			case 0x0979: // Agapite Runic Hammer
				// Indestructible / Eminently Accurate / Power
				itemCrafted.name = "Agapite Runic " + itemCrafted.name;
				itemCrafted.maxhp += 50;
				itemCrafted.hidamage += 7;
				itemCrafted.SetTag( "accBonus", 150 );
				itemCrafted.AddScriptTrigger( 3301 ); // magic_weapon_accbonus.js
				break;
			case 0x089f: // Verite Runic Hammer
				// Indestructible / Exceedingly Accurate / Power
				itemCrafted.name = "Verite Runic " + itemCrafted.name;
				itemCrafted.maxhp += 50;
				itemCrafted.hidamage += 7;
				itemCrafted.SetTag( "accBonus", 200 );
				itemCrafted.AddScriptTrigger( 3301 ); // magic_weapon_accbonus.js
				break;
			case 0x08ab: // Valorite Runic Hammer
				// Indestructible / Supremely Accurate / Vanquishing
				itemCrafted.name = "Valorite Runic " + itemCrafted.name;
				itemCrafted.maxhp += 50;
				itemCrafted.hidamage += 9;
				itemCrafted.SetTag( "accBonus", 250 );
				itemCrafted.AddScriptTrigger( 3301 ); // magic_weapon_accbonus.js
				break;
			default:
				break;
		}

		itemCrafted.health = itemCrafted.maxhp;
	}
}

function DistributeBonusPoints( numPoints, numProperties )
{
	// Initialize weights for each property to 1
	var weights = [];
	for( var i = 0; i < numProperties; i++ )
	{
		weights[i] = 1;
	}

	// Initialize an array to store the number of points for each property
	var points = [];
	for( var i = 0; i < numProperties; i++ )
	{
		points[i] = 0;
	}

	// Loop through all the points and distribute them randomly
	for( var i = 0; i < numPoints; i++ )
	{
		// Calculate the sum of the weights
		var sumWeights = 0;
		for( var j = 0; j < numProperties; j++ )
		{
			sumWeights += weights[j];
		}

		// Choose a random number between 1 and the sum of the weights
		var randNum = Math.floor( Math.random() * sumWeights ) + 1;

		// Find the property that corresponds to the chosen number
		var propIndex = 0;
		var propSum = weights[0];
		while( randNum > propSum )
		{
			propIndex++;
			propSum += weights[propIndex];
		}

		// Add the point to the chosen property and update its weight
		points[propIndex]++;
		weights[propIndex] *= 1.1;
	}

	return points;
}

function HandleFailedCrafting( pSock, pCrafter, craftEntryID )
{
	// Handle any specifics related to failed attempts to craft specific items here
	// Example: Failed crafting of purple potion....explode in pCrafter's face? :D
	// ...

	// Clear up the temp tags, and remove this script from player
	ClearTagsAndScript( pCrafter );
}

function ClearTagsAndScript( pCrafter )
{
	// Clean up some tags while we're here
	pCrafter.SetTempTag( "targetedSubResourceId", null );
	pCrafter.SetTempTag( "targetedSubResourceName", null );
	pCrafter.SetTempTag( "targetedMainResourceId", null );
	pCrafter.SetTempTag( "targetedMainResourceSerial", null );

	// Remove script from player
	pCrafter.RemoveScriptTrigger( scriptID );
}
