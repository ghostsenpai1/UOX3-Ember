// AoS+ random equipment generation. Legacy magic_items.js remains the pre-AoS path.
function IsAosLootEra()
{
	return EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "aos" ) &&
		EraStringToNum( GetServerSetting( "ArmorCalculation" )) >= EraStringToNum( "aos" );
}

function AosLootPackForFame( fame )
{
	if( fame <= 3000 ) return "POOR";
	if( fame <= 6000 ) return "MEAGER";
	if( fame <= 8000 ) return "AVERAGE";
	if( fame <= 10000 ) return "RICH";
	if( fame <= 15000 ) return "FILTHYRICH";
	return "ULTRARICH";
}

function AosReadPack( name )
{
	var rows = GetAosLootDefinition( "PACK", name );
	if( !rows || rows.length != 1 ) return null;
	var values = rows[0].trim().split( /\s+/ ).map( Number );
	if( values.length != 6 || values.some( function( n ){ return !Number.isInteger( n ); } )) return null;
	if( values[0] < 0 || values[0] > 30 || values[1] < 0 || values[1] > 10000 ||
		values[2] < 1 || values[3] < values[2] || values[3] > 5 ||
		values[4] < 1 || values[5] < values[4] || values[5] > 100 ) return null;
	return values;
}

function AosLuckChance( luck )
{
	return Math.min( 10000, Math.floor( Math.pow( Math.max( 0, luck ), 1 / 1.8 ) * 100 ));
}

function AosChance( chance )
{
	return chance > 0 && RandomNumber( 1, 10000 ) <= chance;
}

// Weighted selection uses current DFNs, so a reload updates the pools without a script edit.
function AosWeightedBase( category )
{
	var groups = category == "ANY" ? ["WEAPON", "RANGED", "ARMOR", "SHIELD", "JEWELRY", "WAND"] :
		category == "WEAPONS" ? ["WEAPON", "RANGED"] : category == "ARMORS" ? ["ARMOR", "SHIELD"] : [category];
	var entries = [], total = 0, era = EraStringToNum( GetServerSetting( "CoreShardEra" ));
	for( var group of groups )
	{
		var rows = GetAosLootDefinition( "POOL", group ) || [];
		for( var row of rows )
		{
			var fields = row.trim().split( /\s+/ );
			var weight = Number( fields[1] );
			if( fields.length != 3 || !/^0x[0-9a-f]{1,4}$/i.test( fields[0] ) || !Number.isInteger( weight ) || weight < 1 || weight > 1000 ||
				["aos", "se", "ml", "sa", "hs", "tol"].indexOf( fields[2] ) == -1 || era < EraStringToNum( fields[2] )) continue;
			total += weight;
			entries.push( { section: fields[0], category: group, weight: weight } );
		}
	}
	if( !total ) return null;
	var roll = RandomNumber( 1, total );
	for( var entry of entries )
	{
		roll -= entry.weight;
		if( roll <= 0 ) return entry;
	}
	return null;
}

// Each candidate is [native property, minimum, maximum, step]. The entries are
// selected without replacement. Resistances are additive to base DFN resistances.
function AosPropertyPool( category )
{
	var common = [ ["luck", 1, 100, 1], ["hitChance", 1, 15, 1], ["defenseChance", 1, 15, 1],
		["aosSpellDamageIncrease", 1, 12, 1], ["aosLowerManaCost", 1, 8, 1], ["aosLowerReagentCost", 1, 20, 1] ];
	var resists = [["resist:1", 1, 15, 1], ["resist:5", 1, 15, 1], ["resist:4", 1, 15, 1],
		["resist:7", 1, 15, 1], ["resist:6", 1, 15, 1]];
	var durability = [["aosDurabilityBonus", 10, 100, 10], ["aosLowerRequirements", 10, 100, 10], ["aosSelfRepair", 1, 5, 1]];
	if( category == "WEAPON" || category == "RANGED" )
	{
		var weapons = [["damageIncrease", 5, 50, 5], ["swingSpeedIncrease", 5, 30, 5],
			["healthLeech", 2, 50, 2], ["manaLeech", 2, 50, 2], ["staminaLeech", 2, 50, 2],
			["aosSpellChanneling", 1, 1, 1], ["aosMageWeapon", 1, 20, 1], ["aosSlayer", 1, 1, 1]];
		for( var hit of ["MagicArrow", "Harm", "Fireball", "Lightning", "Dispel", "LowerAttack", "LowerDefense", "PhysicalArea", "FireArea", "ColdArea", "PoisonArea", "EnergyArea"] )
			weapons.push( ["aosHit" + hit, 2, 50, 2] );
		if( category == "WEAPON" ) weapons.push( ["aosUseBestWeaponSkill", 1, 1, 1] );
		return common.concat( durability, weapons );
	}
	if( category == "ARMOR" || category == "SHIELD" )
	{
		var armor = [["healthBonus", 1, 5, 1], ["manaBonus", 1, 8, 1], ["staminaBonus", 1, 8, 1],
			["healthRegenBonus", 1, 2, 1], ["manaRegenBonus", 1, 2, 1], ["staminaRegenBonus", 1, 3, 1],
			["aosReflectPhysicalDamage", 1, 15, 1], ["aosNightSight", 1, 1, 1]];
		if( category == "ARMOR" ) armor.push( ["aosMageArmor", 1, 1, 1] );
		else armor.push( ["aosSpellChanneling", 1, 1, 1], ["aosFasterCasting", 1, 1, 1] );
		return common.concat( resists, durability, armor );
	}
	if( category == "WAND" ) return common.concat( [["aosSpellChanneling", 1, 1, 1], ["aosFasterCasting", 1, 1, 1], ["aosFasterCastRecovery", 1, 3, 1]] );
	var jewelry = [["aosFasterCasting", 1, 1, 1], ["aosFasterCastRecovery", 1, 3, 1], ["aosEnhancePotions", 5, 25, 5],
		["damageIncrease", 1, 25, 1], ["aosNightSight", 1, 1, 1], ["healthBonus", 1, 5, 1], ["manaBonus", 1, 8, 1],
		["staminaBonus", 1, 8, 1], ["strengthBonus", 1, 8, 1], ["dexterityBonus", 1, 8, 1],
		["intelligenceBonus", 1, 8, 1], ["skill", 10, 150, 10]];
	return common.concat( resists, jewelry );
}

function AosApplyProperties( item, category, pack, luckChance, runic )
{
	var candidates = AosPropertyPool( category );
	if( runic )
	{
		// Runic armor cannot acquire jewelry-only or weapon combat modifiers.
		var excluded = category == "ARMOR" ? ["hitChance", "defenseChance", "aosSpellDamageIncrease"] :
			category == "SHIELD" ? ["aosSpellDamageIncrease", "aosLowerManaCost", "aosLowerReagentCost", "healthBonus", "manaBonus", "staminaBonus", "healthRegenBonus", "manaRegenBonus", "staminaRegenBonus"] :
			["aosSpellDamageIncrease", "aosLowerManaCost", "aosLowerReagentCost"];
		candidates = candidates.filter( function( property ){ return excluded.indexOf( property[0] ) == -1; } );
		if( category == "WEAPON" || category == "RANGED" ) candidates.push( ["aosFasterCasting", 1, 1, 1] );
	}
	var count = RandomNumber( pack[2], pack[3] );
	if( count < pack[3] && AosChance( luckChance )) ++count;
	for( var i = 0; i < count && candidates.length; ++i )
	{
		var property = candidates.splice( RandomNumber( 0, candidates.length - 1 ), 1 )[0];
		var intensity = RandomNumber( pack[4], pack[5] );
		if( AosChance( luckChance )) intensity = Math.max( intensity, RandomNumber( pack[4], pack[5] ));
		var key = property[0];
		var value = runic ? Math.max( property[1], Math.floor( property[2] * intensity / 100 / property[3] ) * property[3] ) :
			property[1] + Math.floor( ( property[2] - property[1] ) * intensity / 100 / property[3] ) * property[3];
		if( key.indexOf( "resist:" ) == 0 )
		{
			var type = Number( key.substring( 7 ));
			item.Resist( type, item.Resist( type ) + value );
		}
		else if( key == "skill" )
		{
			var skills = [0, 1, 5, 7, 16, 17, 23, 25, 26, 27, 31, 32, 35, 40, 41, 42, 43, 44, 45, 46, 49, 50, 51];
			item.aosSkillBonuses = skills[RandomNumber( 0, skills.length - 1 )] + " " + value;
		}
		else if( key == "aosSlayer" ) item.aosSlayer = RandomNumber( 1, 27 );
		else if( runic && key == "damageIncrease" ) item.damageIncrease = Math.min( 50, item.damageIncrease + value );
		else item[key] = value;
	}
	// AoS properties are visible immediately rather than requiring legacy identification.
	item.name2 = "#";
}

function ApplyAosRunicProperties( item, category, minProperties, maxProperties, minIntensity, maxIntensity )
{
	if( !IsAosLootEra() || !ValidateObject( item ) || ["WEAPON", "RANGED", "ARMOR", "SHIELD"].indexOf( category ) == -1 ) return false;
	AosApplyProperties( item, category, [0, 0, minProperties, maxProperties, minIntensity, maxIntensity], 0, true );
	item.Refresh();
	return true;
}

function AosMakeLoot( category, pack, luckChance, placeholder )
{
	var base = AosWeightedBase( category );
	if( !base ) return null;
	var item = placeholder;
	if( ValidateObject( item ))
	{
		item.morex = 0;
		item.morey = 0;
		// ApplySection updates attributes but deliberately ignores the DFN ID tag.
		item.id = parseInt( base.section, 16 );
		item.ApplySection( base.section );
		item.sectionID = base.section;
		item.RemoveScriptTrigger( 3300 );
	}
	else item = CreateDFNItem( null, null, base.section, 1, "ITEM", false );
	if( !ValidateObject( item )) return null;
	if( base.category == "WAND" )
	{
		// Use the engine's existing charged-wand implementation.
		var spells = [[1, 4], [1, 5], [2, 12], [3, 18], [4, 30]];
		var spell = spells[RandomNumber( 0, spells.length - 1 )];
		item.type = 15;
		item.morex = spell[0];
		item.morey = spell[1];
		item.morez = RandomNumber( 5, 20 );
	}
	AosApplyProperties( item, base.category, pack, luckChance );
	return item;
}

function onDeath( npc, corpse )
{
	if( ValidateObject( npc ) && ValidateObject( corpse ) && ( npc.GetTempTag( "ClassicBoneLoot" ) || npc.GetTag( "ClassicEncounterQuest" )))
		TriggerEvent( 5800, "ClassicQuestCorpseLoot", npc, corpse );
	if( !IsAosLootEra() || !ValidateObject( npc ) || !ValidateObject( corpse )) return;
	var luck = npc.GetAosLootLuck();
	if( luck < 0 ) return;
	var name = npc.aosLootPack;
	if( !name || name == "AUTO" ) name = AosLootPackForFame( npc.fame );
	if( name == "NONE" ) return;
	var pack = AosReadPack( name );
	if( !pack ) return;
	var luckChance = AosLuckChance( luck );
	// One Luck-assisted retry per pack, not an extra roll on every failed attempt.
	var retryUsed = false;
	for( var i = 0; i < pack[0]; ++i )
	{
		if( !AosChance( pack[1] ))
		{
			if( retryUsed ) continue;
			retryUsed = true;
			if( !AosChance( luckChance ) || !AosChance( pack[1] )) continue;
		}
		var item = AosMakeLoot( "ANY", pack, luckChance, null );
		if( ValidateObject( item )) item.container = corpse;
	}
}

function GenerateAosPlaceholder( item, luck )
{
	if( !IsAosLootEra() || !ValidateObject( item )) return false;
	var fame = item.morex || RandomNumber( 1, 10000 );
	var category = { 0: "WEAPONS", 1: "ARMORS", 2: "WAND", 3: "JEWELRY", 5: "ANY" }[item.morey] || "ANY";
	var pack = AosReadPack( AosLootPackForFame( fame ));
	return !!( pack && AosMakeLoot( category, pack, AosLuckChance( luck || 0 ), item ));
}
