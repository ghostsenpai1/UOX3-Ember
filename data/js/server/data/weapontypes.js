/// <reference path="../../definitions.d.ts" />
// @ts-check
// Weapon art registration (script 2500). Add custom weapon IDs to the
// appropriate category below, then reload this script. The native combat
// engine and JavaScript consumers use this same table.
// TWOHND_STAFFS uses the native LG_MACES animation category, while remaining
// available to scripts that distinguish staffs from other maces.

const WEAPON_ART_IDS = {
	DEF_SWORDS: [
		0x0EC4, // skinning knife
		0x0EC5, // skinning knife
		0x0F60, // longsword
		0x0F61, // longsword
		0x13B7, // long sword
		0x13B8, // long sword
		0x1440, // cutlass
		0x1441, // cutlass
		0x26BB, // bone harvester - AoS
		0x26C5, // bone harvester - AoS
		0x2573, // magic sword - LBR
		0x2574, // magic sword - LBR
		0x2575, // magic sword - LBR
		0x2576, // magic sword - LBR
		0x257E, // short sword - LBR
		0x27A4, // wakizashi - SE
		0x27EF, // wakizashi - SE
		0x0907, // gargish shortblade - SA
		0x4076, // gargish shortblade - SA
		0x48C6, // gargish bone harvester - SA
		0x48C7, // gargish bone harvester - SA
	],
	SLASH_SWORDS: [
		0x13F6, // butcher knife
		0x13F7, // butcher knife
		0x13FE, // katana
		0x13FF, // katana
		0x13B5, // scimitar
		0x13B6, // scimitar
		0x13B9, // viking sword
		0x13BA, // viking sword
		0x255E, // ratman sword - LBR
		0x2560, // skeleton scimitar - LBR
		0x090C, // gargish glass sword - SA
		0x4073, // gargish glass sword - SA
		0x0900, // gargish stone war sword - SA
		0x4071, // gargish stone war sword - SA
		0x48B6, // gargish butcherknife - SA
		0x48B7, // gargish butcherknife - SA
		0x48BA, // gargish katana - SA
		0x48BB, // gargish katana - SA
		0xA28B, // bladed whip - ToL
		0xA293, // bladed whip - ToL
		0xB4CD, // Gargish Bokuto Publish 123
		0xB4CE, // Gargish Bokuto Publish 123
	],
	ONEHND_LG_SWORDS: [
		0x0F5E, // broadsword
		0x0F5F, // broadsword
		0x257D, // longsword - LBR
		0x26CE, // paladin sword - AoS
		0x26CF, // paladin sword - AoS
		0x2554, // daemon sword - LBR
		0x2D27, // radiant scimitar - ML
		0x2D33, // radiant scimitar - ML
		0x2D29, // elven machete - ML
		0x2D35, // elven machete - ML
		0x090B, // gargish dread sword - SA
		0x4074, // gargish dread sword - SA
		0xA33B, // antique sword 1 south
		0xA33C, // antique sword 1 east
		0xA33D, // antique sword 2 south
		0xA33E, // antique sword 2 east
		0xA33F, // antique sword 3 south
		0xA340, // antique sword 3 east
		0xA341, // skull sword south
		0xA342, // skull sword east
		0xA345, // gargoyle skull sword south
		0xA346, // gargoyle skull sword east
	],
	TWOHND_LG_SWORDS: [
		0x143E, // halberd
		0x143F, // halberd
		0x26BD, // bladed staff - AoS
		0x26C7, // bladed staff - AoS
		0x26C1, // crescent blade - AoS
		0x26CB, // crescent blade - AoS
		0x2578, // no-dachi - LBR
		0x27A2, // no-dachi - SE
		0x27ED, // no-dachi - SE
		0x27A8, // bokuto - SE
		0x27F3, // bokuto - SE
		0x2D26, // rune blade - ML
		0x2D32, // rune blade - ML
		0x0908, // gargish talwar - SA
		0x4075, // gargish talwar - SA
		0xB4BF, // Tachi Publish 123
		0xB4C0, // Tachi Publish 123
	],
	BARDICHE: [
		0x0F4D, // bardiche
		0x0F4E, // bardiche
		0x26BA, // scythe - AoS
		0x26C4, // scythe - AoS
		0x255B, // ophidian bardiche - LBR
		0x2577, // naginata - LBR
		0x48B4, // gargish bardiche - SA
		0x48B5, // gargish bardiche - SA
		0x48C4, // gargish scythe - SA
		0x48C5, // gargish scythe - SA
	],
	ONEHND_AXES: [
		0x0EC2, // cleaver
		0x0EC3, // cleaver
		0x0E85, // pickaxe
		0x0E86, // pickaxe
		0x2567, // orc lord battleaxe - LBR
		0x2579, // pick - LBR
		0x48AE, // gargish cleaver
		0x48AF, // gargish cleaver
	],
	TWOHND_AXES: [
		0x13FA, // large battle axe
		0x13FB, // large battle axe
		0x1442, // two handed axe
		0x1443, // two handed axe
		0x0F43, // hatchet
		0x0F44, // hatchet
		0x0F45, // executioner's axe
		0x0F46, // executioner's axe
		0x0F47, // battle axe
		0x0F48, // battle axe
		0x0F49, // axe
		0x0F4A, // axe
		0x0F4B, // double axe
		0x0F4C, // double axe
		0x255F, // skeleton axe - LBR
		0x255D, // ratman axe - LBR
		0x2564, // troll axe - LBR
		0x2570, // hatchet - LBR
		0x2D28, // ornate axe - ML
		0x2D34, // ornate axe - ML
		0x48B0, // gargish battleaxe - SA
		0x48B1, // gargish battleaxe - SA
		0x48B2, // gargish axe - SA
		0x48B3, // gargish axe - SA
		0xB4DE, // Skull_Axe Publish 123
		0xB4DF, // Skull_Axe Publish 123
	],
	DEF_MACES: [
		0x0DF2, // Wand
		0x0DF3, // Wand
		0x0DF4, // Wand
		0x0DF5, // Wand
		0xA767, // Wand - ToL
		0xA768, // Wand - ToL
		0x13E3, // smith's hammer
		0x13E4, // smith's hammer
		0x13B3, // club
		0x13B4, // club
		0x0FB4, // sledge hammer
		0x0FB5, // sledge hammer
		0x0F5C, // mace
		0x0F5D, // mace
		0x1406, // war mace
		0x1407, // war mace
		0x143C, // hammer pick
		0x143D, // hammer pick
		0x13AF, // war axe
		0x13B0, // war axe
		0x143A, // maul
		0x143B, // maul
		0x26BC, // scepter - AoS
		0x26C6, // scepter - AoS
		0x2557, // lizardman's mace - LBR
		0x255C, // orc club - LBR
		0x256F, // smyth's hammer - LBR
		0x257F, // war mace - LBR
		0x2D24, // diamond mace - ML
		0x2D30, // diamond mace - ML
		0x2D25, // wild staff - ML
		0x2D31, // wild staff - ML
		0x0903, // gargish disc mace - SA
		0x406E, // gargish disc mace - SA
		0x48C2, // gargish maul - SA
		0x48C3, // gargish maul - SA
		0xA289, // barbed whip - ToL
		0xA291, // barbed whip - ToL
		0xAF2D, // Bottle - ToL
		0xAEA4, // Air Paladin Hammer - ToL
		0xAEB3, // Water Paladin Hammer - ToL
		0xAEC2, // Earth Paladin Hammer - ToL
		0xAED1, // Fire Paladin Hammer - ToL
		0xB4C1, // Escrima Publish 123
		0xB4C2, // Escrima Publish 123
		0xB4CB, // Gargish Otsuchi Publish 123
		0xB4CC, // Gargish Otsuchi Publish 123
		0xB4DA, // Skull_Mace Publish 123
		0xB4DB, // Skull_Mace Publish 123
	],
	TWOHND_STAFFS: [
		0x13F4, // crook
		0x13F5, // crook
		0x13F8, // gnarled staff
		0x13F9, // gnarled staff
		0x0DF0, // black staff
		0x0DF1, // black staff
		0x0E81, // shepherd's crook
		0x0E82, // shepherd's crook
		0x0E89, // quarter staff
		0x0E8A, // quarter staff
		0x2556, // liche's staff - LBR
		0x255A, // ophidian staff - LBR
		0x2561, // terathan staff - LBR
		0x2568, // orc mage staff - LBR
		0x2569, // bone mage staff - LBR
		0x256B, // magic staff - LBR
		0x256C, // magic staff - LBR
		0x256D, // magic staff - LBR
		0x256E, // magic staff - LBR
		0x0905, // gargish glass staff - SA
		0x4070, // gargish glass staff - SA
		0x0906, // gargish serpentstone staff - SA
		0x406F, // gargish serpentstone staff - SA
		0xA343, // skull staff south
		0xA344, // skull staff east
		0xA347, // gargoyle skull staff south
		0xA348, // gargoyle skull staff east
	],
	LG_MACES: [
		0x1438, // war hammer
		0x1439, // war hammer
		0x2555, // ettin hammer - LBR
		0x2559, // ogre's club - LBR
		0x2565, // troll maul - LBR
		0x2566, // frost troll club - LBR
		0x27A3, // tessen - SE
		0x27EE, // tessen - SE
		0x27A6, // tetsubo - SE
		0x27F1, // tetsubo - SE
		0x27AE, // nunchako - SE
		0x27F9, // nunchako - SE
		0x48C0, // gargish war hammer - SA
		0x48C1, // gargish war hammer - SA
		0x48CC, // gargish tessen - SA
		0x48CD, // gargish tessen - SA
		0xA7C3, // candycane staff
		0xA7C4, // candycane staff
		0xB4C3, // Bo Staff Publish 123
		0xB4C4, // Bo Staff Publish 123
	],
	BOWS: [
		0x13B1, // bow
		0x13B2, // bow
		0x26C2, // composite bow - AoS
		0x26CC, // composite bow - AoS
		0x2571, // horseman's bow - LBR
		0x27A5, // yumi - SE
		0x27F0, // yumi - SE
		0x2D1E, // elven composite longbow - ML
		0x2D2A, // elven composite longbow - ML
		0x2D1F, // magical shortbow - ML
		0x2D2B, // magical shortbow - ML
	],
	XBOWS: [
		0x0F4F, // crossbow
		0x0F50, // crossbow
		0x13FC, // heavy crossbow
		0x13FD, // heavy crossbow
		0x26C3, // repeating crossbow - AoS
		0x26CD, // repeating crossbow - AoS
		0xB4DC, // Skull_Crossbow Publish 123
		0xB4DD, // Skull_Crossbow Publish 123
	],
	BLOWGUNS: [
		0x27AA, // fukiya - SE - Blowgun, uses Dart ammo (0x2806 or 0x2804)
		0x27F5, // fukiya - SE - Blowgun, uses Dart ammo (0x2806 or 0x2804)
	],
	DEF_FENCING: [
		0x0F51, // dagger
		0x0F52, // dagger
		0x1400, // kryss
		0x1401, // kryss
		0x1402, // short spear
		0x1403, // short spear
		0x1404, // war fork
		0x1405, // war fork
		0x257C, // sword(rapier) - LBR
		0x2D20, // elven spellblade - ML
		0x2D2C, // elven spellblade - ML
		0x2D21, // assassin spike - ML
		0x2D2D, // assassin spike - ML
		0x2D22, // leafblade - ML
		0x2D2E, // leafblade - ML
		0x2D23, // war cleaver - ML
		0x2D2F, // war cleaver - ML
		0x0902, // gargish dagger - SA
		0x406A, // gargish dagger
		0x08FE, // gargish bloodblade - SA
		0x4072, // gargish bloodblade - SA
		0x48BC, // gargish kryss - SA
		0x48BD, // gargish kryss - SA
		0xA28A, // spiked whip - ToL
		0xA292, // spiked whip - ToL
		0xAEA5, // Air Paladin fork - ToL
		0xAEB4, // Water Paladin fork - ToL
		0xAEC3, // Earth Paladin fork - ToL
		0xAED2, // Fire Paladin fork - ToL
		0xB4C7, // Tanto Publish 123
		0xB4C8, // Tanto Publish 123
		0xB4C9, // Gargish Tanto Publish 123
		0xB4CA, // Gargish Tanto Publish 123
		0xB4D4, // Skull_Blade Publish 123
		0xB4D5, // Skull_Blade Publish 123
	],
	TWOHND_FENCING: [
		0x0E87, // pitchfork
		0x0E88, // pitchfork
		0x0F62, // spear
		0x0F63, // spear
		0x26BE, // pike - AoS
		0x26C8, // pike - AoS
		0x26BF, // double bladed staff - AoS
		0x26C9, // double bladed staff - AoS
		0x26C0, // lance - AoS
		0x26CA, // lance - AoS
		0x2558, // lizardman's spear - LBR
		0x2562, // terathan spear - LBR
		0x2572, // horseman's javelin - LBR
		0x257A, // spear - LBR
		0x257B, // spear - LBR
		0x27A7, // lajatang - SE
		0x27F2, // lajatang - SE
		0x0904, // gargish dual pointed spear - SA
		0x406D, // gargish dual pointed spear - SA
		0x48C8, // gargish pike - SA
		0x48C9, // gargish pike - SA
		0x48CA, // gargish lance - SA
		0x48CB, // gargish lance - SA
		0xB4C5, // Yari Publish 123
		0xB4C6, // Yari Publish 123
		0xB4D6, // Skull_Spear Publish 123
		0xB4D7, // Skull_Spear Publish 123
		0x2236, // legacy lance
		0x2237, // legacy lance
		0x2238, // legacy lance
		0x2239, // legacy lance
	],
	DUAL_FENCING_STAB: [
		0x27AF, // sai - SE
		0x27FA, // sai - SE
	],
	DUAL_FENCING_SLASH: [
		0x27AB, // tekagi - SE
		0x27F6, // tekagi - SE
		0x27AD, // kama - SE
		0x27F8, // kama - SE
		0x48CE, // gargish tekagi - SA
		0x48CF, // gargish tekagi - SA
	],
	DUAL_SWORD: [
		0x27A9, // daisho - SE
		0x27F4, // daisho - SE
		0x08FD, // gargish dual short axes - SA
		0x4068, // gargish dual short axes - SA
		0x48D0, // gargish daisho - SA
		0x48D1, // gargish daisho - SA
	],
	THROWN: [
		0x08FF, // gargish boomerang - SA
		0x4067, // gargish boomerang - SA
		0x0901, // gargish cyclone - SA
		0x406C, // gargish cyclone - SA
		0x090A, // gargish soul glaive - SA
		0x406B, // gargish soul glaive - SA
		0xB4E0, // Skull_Glaive_G Publish 123
		0xB4E1, // Skull_Glaive_G Publish 123
	],
};

// Build the reverse lookup once at script load. Duplicate registrations are
// rejected so one art ID cannot silently take precedence over another.
const WEAPON_TYPES_BY_ART = (() =>
{
	const lookup = new Map();
	for( const [type, ids] of Object.entries( WEAPON_ART_IDS ))
	{
		if( GetCombatSkill( type ) === "WRESTLING" )
			throw new Error( "Unknown weapon category: " + type );
		for( const id of ids )
		{
			if( !Number.isInteger( id ) || id <= 0 || id > 0xFFFF || lookup.has( id ))
				throw new Error( "Invalid or duplicate weapon art ID: " + id );
			lookup.set( id, type );
		}
	}
	return lookup;
})();

// The native core imports this table once per JavaScript registry generation.
// Category names are used rather than depending on C++ enum ordinal values.
function ExportWeaponTypes()
{
	return Array.from( WEAPON_TYPES_BY_ART, ([id, type]) => id + " " + type ).join( "\n" );
}

/** @type { ( mChar: Character | null, itemID: number | null ) => string } */
function GetWeaponType( mChar, itemID )
{
	if( itemID == null && ValidateObject( mChar ))
	{
		let weapon = mChar.FindItemLayer( 1 );
		if( ValidateObject( weapon ))
		{
			if( weapon.isSpellBook ) return "WRESTLING";
		}
		else
		{
			weapon = mChar.FindItemLayer( 2 );
			if( !ValidateObject( weapon ) || weapon.isShieldType ) return "WRESTLING";
		}
		itemID = weapon.id;
	}
	return WEAPON_TYPES_BY_ART.get( itemID ) || "WRESTLING";
}

/** @type { ( weaponType: string ) => string } */
function GetCombatSkill( weaponType )
{
	var combatSkill;

	// Determine combatskill based on weaponType:
	switch( weaponType )
	{
		case "DEF_SWORDS":
		case "SLASH_SWORDS":
		case "ONEHND_LG_SWORDS":
		case "TWOHND_LG_SWORDS":
		case "ONEHND_AXES":
		case "TWOHND_AXES":
		case "BARDICHE":
		case "DUAL_SWORD":
			combatSkill = "SWORDSMANSHIP"; break;
		case "DEF_MACES":
		case "LG_MACES":
		case "TWOHND_STAFFS":
			combatSkill = "MACEFIGHTING"; break;
		case "DEF_FENCING":
		case "TWOHND_FENCING":
		case "DUAL_FENCING_SLASH":
		case "DUAL_FENCING_STAB":
			combatSkill = "FENCING"; break;
		case "BOWS":
		case "XBOWS":
		case "BLOWGUNS":
			combatSkill = "ARCHERY"; break;
		case "THROWN":
			combatSkill = "THROWING"; break;
		case "WRESTLING":
		default:
			combatSkill = "WRESTLING"; break;
	}

	return combatSkill;
}