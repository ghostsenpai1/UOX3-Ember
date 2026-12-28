/// <reference path="../definitions.d.ts" />
// @ts-check
/** @type { ( mChar: Character, abilityId: number ) => boolean } */
// Weapon selections are client requests, never authority. Only AoS abilities are implemented.

function onSpecialMove( pUser, abilityID )
{
    if( !ValidateObject( pUser )) return true;
    if( pUser.npc )
    {
        // Native combat calls this once per eligible NPC swing; never keep a stale selection.
        TriggerEvent( 2206, "ClearSpecialMove", pUser, 0 );
        if( abilityID == 0 || pUser.specialMove != abilityID ||
            RandomNumber( 1, 100 ) > pUser.specialMoveChance ) return true;
    }
    if( abilityID == 0 )
    {
        TriggerEvent( 2206, "ClearSpecialMove", pUser, 0 );
        return true;
    }
    if( !ValidateMove( pUser, abilityID ))
    {
        TriggerEvent( 2206, "DeactivateSpecialMove", pUser, abilityID );
        return true;
    }
    pUser.SetTempTag( "abilityID", abilityID );
    var weapon = MoveWeapon( pUser );
    pUser.SetTempTag( "abilityWeapon", ValidateObject( weapon ) ? weapon.serial : 0 );
    return true;
}

function MoveWeapon( pUser )
{
    var weapon = pUser.FindItemLayer( 1 );
    if( ValidateObject( weapon )) return weapon.isSpellBook ? null : weapon;
    weapon = pUser.FindItemLayer( 2 );
    return ValidateObject( weapon ) && !weapon.isShieldType && !weapon.isSpellBook ? weapon : null;
}

function MoveMessage( pUser, text )
{
    if( pUser.socket ) pUser.socket.SysMessage( text );
}

function ValidateMove( pUser, abilityID )
{
    if( EraStringToNum( GetServerSetting( "CoreShardEra" )) < EraStringToNum( "aos" ) ||
        ( !pUser.npc && !pUser.socket ) || pUser.dead || pUser.isCasting || abilityID < 1 || abilityID > 13 ||
        ( pUser.npc && ( pUser.specialMove != abilityID || pUser.specialMoveChance <= 0 )))
    {
        MoveMessage( pUser, "This ability is not currently available." );
        return false;
    }
    if( !checkRequiredSkill( pUser, abilityID )) return false;
    if( abilityID == 12 && pUser.baseskills[47] < 800 )
    {
        MoveMessage( pUser, "You lack the required stealth to perform that attack." );
        return false;
    }
    if( abilityID == 8 )
    {
        var weapon = MoveWeapon( pUser );
        if( !ValidateObject( weapon ) || weapon.poison <= 0 || weapon.poisonCharges <= 0 )
        {
            MoveMessage( pUser, "Your weapon must have a dose of poison." );
            return false;
        }
    }
    return CheckMana( pUser, abilityID );
}

function checkSkillRequirement( pUser, requiredSkillLevel, requiredSkill, skillMessage, abilityID, weaponItem )
{
    var skillValue = pUser.baseskills[requiredSkill];
    if( ValidateObject( weaponItem ) && weaponItem.aosUseBestWeaponSkill > 0 &&
        ( requiredSkill == 40 || requiredSkill == 41 || requiredSkill == 42 ) && TriggerEvent( 6005, "IsAosCombatEra" ))
        skillValue = Math.max( pUser.baseskills[40], pUser.baseskills[41], pUser.baseskills[42] );
    if( skillValue < requiredSkillLevel )
    {
        MoveMessage( pUser, "You need " + skillMessage + " weapon skill to perform that attack." );
        return false;
    }
    // Later-era tactics requirement; original AoS only requires weapon skill.
    if( abilityID != 8 && EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "ml" ) &&
        pUser.baseskills[27] < ( requiredSkillLevel == 700 ? 300 : 600 ))
    {
        MoveMessage( pUser, "You lack the required tactics skill." );
        return false;
    }
    return true;
}

// archery 31 swordsmansip 40 macefighting 41 fencing 42 wrestling 43
// Define the RequiredSkill function
function WeaponMoveDefinition( item )
{
	// Define weapon types and their skill requirements and if primary or secondary ability
	var weaponTypes = {
		"0x0df0": { primary: 13, secondary: 11, reqSkill: 41 },
		"0x0df1": { primary: 13, secondary: 11, reqSkill: 41 },	// Black Staves  // WhirlwindAttack, ParalyzingBlow

		"0x0df2": { primary: 6, secondary: 5, reqSkill: 41 },
		"0x0df3": { primary: 6, secondary: 5, reqSkill: 41 },
		"0x0df4": { primary: 6, secondary: 5, reqSkill: 41 },
		"0x0df5": { primary: 6, secondary: 5, reqSkill: 41 },	// wands  // Dismount, Disarm

		"0x0e81": { primary: 4, secondary: 5, reqSkill: 41 },  
		"0x0e82": { primary: 4, secondary: 5, reqSkill: 41 },	// Shepherd's Crooks  // CrushingBlow, Disarm

		"0x0e85": { primary: 7, secondary: 5, reqSkill: 40 },
		"0x0e86": { primary: 7, secondary: 5, reqSkill: 40 },	// pickaxe  // DoubleStrike, Disarm

		"0x0e87": { primary: 2, secondary: 6, reqSkill: 42 },
		"0x0e88": { primary: 2, secondary: 6, reqSkill: 42 },	// Pitchforks  // BleedAttack, Dismount

		"0x0e89": { primary: 7, secondary: 3, reqSkill: 41 },
		"0x0e8a": { primary: 7, secondary: 3, reqSkill: 41 },	// Quarter Staves  // DoubleStrike, ConcussionBlow

		"0x0ec2": { primary: 2, secondary: 8, reqSkill: 40 },
		"0x0ec3": { primary: 2, secondary: 8, reqSkill: 40 },	// Cleavers  // BleedAttack, InfectiousStrike

		"0x0ec4": { primary: 12, secondary: 2, reqSkill: 40 },
		"0x0ec5": { primary: 12, secondary: 2, reqSkill: 40 },	// Skinning Knives  // ShadowStrike, BleedAttack

		"0x0f43": { primary: 1, secondary: 5, reqSkill: 40 },
		"0x0f44": { primary: 1, secondary: 5, reqSkill: 40 },	// hatchets  // ArmorIgnore, Disarm

		"0x0f45": { primary: 2, secondary: 9, reqSkill: 40 },
		"0x0f46": { primary: 2, secondary: 9, reqSkill: 40 },	// Executioner Axes  // BleedAttack, MortalStrike

		"0x0f47": { primary: 2, secondary: 3, reqSkill: 40 },
		"0x0f48": { primary: 2, secondary: 3, reqSkill: 40 },	// Battle Axes  // BleedAttack, ConcussionBlow

		"0x0f49": { primary: 4, secondary: 6, reqSkill: 40 },
		"0x0f4a": { primary: 4, secondary: 6, reqSkill: 40 },	// Axes  // CrushingBlow, Dismount

		"0x0f4b": { primary: 7, secondary: 13, reqSkill: 40 },
		"0x0f4c": { primary: 7, secondary: 13, reqSkill: 40 },	// Double Axe  // DoubleStrike, WhirlwindAttack

		"0x0f4d": { primary: 11, secondary: 6, reqSkill: 40 },
		"0x0f4e": { primary: 11, secondary: 6, reqSkill: 40 },	// Bardiches  // ParalyzingBlow, Dismount

		"0x0f4f": { primary: 3, secondary: 9, reqSkill: 31 },
		"0x0f50": { primary: 3, secondary: 9, reqSkill: 31 },	// Crossbows  // ConcussionBlow, MortalStrike

		"0x0f51": { primary: 8, secondary: 12, reqSkill: 42 },
		"0x0f52": { primary: 8, secondary: 12, reqSkill: 42 },	// Daggers  // InfectiousStrike, ShadowStrike

		"0x0f5c": { primary: 3, secondary: 5, reqSkill: 41 },
		"0x0f5d": { primary: 3, secondary: 5, reqSkill: 41 },	// Maces  // ConcussionBlow, Disarm

		"0x0f5e": { primary: 4, secondary: 1, reqSkill: 40 },
		"0x0f5f": { primary: 4, secondary: 1, reqSkill: 40 },	// Broadswords  // CrushingBlow, ArmorIgnore

		"0x13b7": { primary: 1, secondary: 3, reqSkill: 40 },
		"0x13b8": { primary: 1, secondary: 3, reqSkill: 40 },
		"0x0f60": { primary: 1, secondary: 3, reqSkill: 40 },
		"0x0f61": { primary: 1, secondary: 3, reqSkill: 40 },	// Longswords  // ArmorIgnore, ConcussionBlow

		"0x0f62": { primary: 1, secondary: 11, reqSkill: 42 },
		"0x0f63": { primary: 1, secondary: 11, reqSkill: 42 },	// Spears  // ArmorIgnore, ParalyzingBlow

		"0x0fb4": { primary: 4, secondary: 12, reqSkill: 41 },
		"0x0fb5": { primary: 4, secondary: 12, reqSkill: 41 },	// Sledge hammers // CrushingBlow, ShadowStrike

		"0x13af": { primary: 1, secondary: 2, reqSkill: 40 },
		"0x13b0": { primary: 1, secondary: 2, reqSkill: 40 },	// War Axes // ArmorIgnore, BleedAttack

		"0x13b1": { primary: 11, secondary: 9, reqSkill: 31 },
		"0x13b2": { primary: 11, secondary: 9, reqSkill: 31 },	// Bows // ParalyzingBlow, MortalStrike

		"0x13b3": { primary: 12, secondary: 6, reqSkill: 41 },
		"0x13b4": { primary: 12, secondary: 6, reqSkill: 41 },	// Clubs // ShadowStrike, Dismount

		"0x13b5": { primary: 7, secondary: 11, reqSkill: 40 },
		"0x13b6": { primary: 7, secondary: 11, reqSkill: 40 },	// Scimitars // DoubleStrike, ParalyzingBlow

		"0x13b9": { primary: 11, secondary: 4, reqSkill: 40 },
		"0x13ba": { primary: 11, secondary: 4, reqSkill: 40 },	// Viking Swords // ParalyzingBlow, CrushingBlow

		"0x13fc": { primary: 10, secondary: 6, reqSkill: 31 },
		"0x13fd": { primary: 10, secondary: 6, reqSkill: 31 },	// Heavy Crossbows // MovingShot, Dismount

		"0x13e3": { primary: 4, secondary: 12, reqSkill: 41 },
		"0x13e4": { primary: 4, secondary: 12, reqSkill: 41 },	// Smith's Hammers // CrushingBlow, ShadowStrike

		"0x13f6": { primary: 8, secondary: 5, reqSkill: 40 },
		"0x13f7": { primary: 8, secondary: 5, reqSkill: 40 },	// Butcher Knives // InfectiousStrike,Disarm

		"0x13f8": { primary: 3, secondary: 0, reqSkill: 41 },
		"0x13f9": { primary: 3, secondary: 0, reqSkill: 41 },	// Gnarled Staves // ConcussionBlow,ForceOfNature

		"0x13fa": { primary: 13, secondary: 2, reqSkill: 40 },
		"0x13fb": { primary: 13, secondary: 2, reqSkill: 40 },	// Large Battle Axes // WhirlwindAttack,BleedAttack

		"0x13fe": { primary: 7, secondary: 1, reqSkill: 40 },
		"0x13ff": { primary: 7, secondary: 1, reqSkill: 40 },	// Katana // DoubleStrike,ArmorIgnore

		"0x1400": { primary: 1, secondary: 8, reqSkill: 42 },
		"0x1401": { primary: 1, secondary: 8, reqSkill: 42 },	// Kryss // ArmorIgnore,InfectiousStrike

		"0x1402": { primary: 12, secondary: 9, reqSkill: 42 },
		"0x1403": { primary: 12, secondary: 9, reqSkill: 42 },	// Short Spears // ShadowStrike,MortalStrike

		"0x1404": { primary: 2, secondary: 5, reqSkill: 42 },
		"0x1405": { primary: 2, secondary: 5, reqSkill: 42 },	// War Forks // BleedAttack,Disarm

		"0x1406": { primary: 4, secondary: 9, reqSkill: 41 },
		"0x1407": { primary: 4, secondary: 9, reqSkill: 41 },	// War Maces // CrushingBlow,MortalStrike

		"0x1438": { primary: 13, secondary: 4, reqSkill: 41 },
		"0x1439": { primary: 13, secondary: 4, reqSkill: 41 },	// War Hammers // WhirlwindAttack,CrushingBlow

		"0x143a": { primary: 7, secondary: 3, reqSkill: 41 },
		"0x143b": { primary: 7, secondary: 3, reqSkill: 41 },	// Mauls // DoubleStrike,ConcussionBlow

		"0x143c": { primary: 1, secondary: 9, reqSkill: 41 },
		"0x143d": { primary: 1, secondary: 9, reqSkill: 41 },	// Hammer Picks // ArmorIgnore,MortalStrike

		"0x143e": { primary: 13, secondary: 3, reqSkill: 40 },
		"0x143f": { primary: 13, secondary: 3, reqSkill: 40 },	// Halberds // WhirlwindAttack,ConcussionBlow

		"0x1440": { primary: 2, secondary: 12, reqSkill: 40 },
		"0x1441": { primary: 2, secondary: 12, reqSkill: 40 },	// Cutlasses // BleedAttack,ShadowStrike

		"0x1442": { primary: 7, secondary: 12, reqSkill: 40 },
		"0x1443": { primary: 7, secondary: 12, reqSkill: 40 },	// Two Handed Axes // DoubleStrike,ShadowStrike
		"0x26ba": { primary: 2, secondary: 11, reqSkill: 40 },
		"0x26c4": { primary: 2, secondary: 11, reqSkill: 40 },
		"0x26bb": { primary: 11, secondary: 9, reqSkill: 40 },
		"0x26c5": { primary: 11, secondary: 9, reqSkill: 40 },
		"0x26bc": { primary: 4, secondary: 9, reqSkill: 41 },
		"0x26c6": { primary: 4, secondary: 9, reqSkill: 41 },
		"0x26bd": { primary: 1, secondary: 6, reqSkill: 40 },
		"0x26c7": { primary: 1, secondary: 6, reqSkill: 40 },
		"0x26be": { primary: 11, secondary: 8, reqSkill: 42 },
		"0x26c8": { primary: 11, secondary: 8, reqSkill: 42 },
		"0x26bf": { primary: 7, secondary: 8, reqSkill: 42 },
		"0x26c9": { primary: 7, secondary: 8, reqSkill: 42 },
		"0x26c0": { primary: 6, secondary: 3, reqSkill: 42 },
		"0x26ca": { primary: 6, secondary: 3, reqSkill: 42 },
		"0x26c1": { primary: 7, secondary: 9, reqSkill: 40 },
		"0x26cb": { primary: 7, secondary: 9, reqSkill: 40 },
		"0x26c2": { primary: 1, secondary: 10, reqSkill: 31 },
		"0x26cc": { primary: 1, secondary: 10, reqSkill: 31 },
		"0x26c3": { primary: 7, secondary: 10, reqSkill: 31 },
		"0x26cd": { primary: 7, secondary: 10, reqSkill: 31 },
		"0x26ce": { primary: 13, secondary: 5, reqSkill: 40 },
		"0x26cf": { primary: 13, secondary: 5, reqSkill: 40 }
	};

    var weapon;
    if( ValidateObject( item ))
    {
        var key = "0x" + ("0000" + item.id.toString( 16 )).slice( -4 );
        weapon = weaponTypes[key];
    }
    else
        weapon = { primary: 5, secondary: 11, reqSkill: 43 };
    return weapon;
}

function WeaponSupportsMove( item, abilityID )
{
    if( !ValidateObject( item )) return false;
    var weapon = WeaponMoveDefinition( item );
    return !!weapon && ( weapon.primary == abilityID || weapon.secondary == abilityID );
}

function checkRequiredSkill( pUser, abilityID )
{
    var item = MoveWeapon( pUser );
    var weapon = WeaponMoveDefinition( item );
    if( weapon && abilityID == weapon.primary )
        return checkSkillRequirement( pUser, 700, weapon.reqSkill, "70", abilityID, item );
    if( weapon && abilityID == weapon.secondary )
        return checkSkillRequirement( pUser, 900, weapon.reqSkill, "90", abilityID, item );
    MoveMessage( pUser, "That move is not available with your current weapon." );
    return false;
}

function getAbilityManaTable()
{// Mana is Based off 2003 AOS and 2005 ML
	return {
		0: { manaAmount: 0 },		// Cancel Ability Attempt
		1: { manaAmount: 30 },		// Armor Ignore // Start AOS abiltiies
		2: { manaAmount: 30 },		// Bleed Attack
		3: { manaAmount: 30 },		// Concusion Blow
		4: { manaAmount: 30 },		// Crushing Blow
		5: { manaAmount: 20 },		// Disarm
		6: { manaAmount: 20 },		// Dismount
		7: { manaAmount: 30 },		// Double Strike
		8: { manaAmount: 20 },		// Infecting
		9: { manaAmount: 30 },		// Mortal Strike
		10: { manaAmount: 20 },		// Moving Shot
		11: { manaAmount: 35 },		// Paralyzing Blow
		12: { manaAmount: 25 },		// Shadow Strike
		13: { manaAmount: 25 }		// Whirlwind Attack // End AOS abilities
		/* 14-29 are not available
		14: { manaAmount: 30 },		// Riding Swipe // Start SE abiltiies
		15: { manaAmount: 30 },		// Frenzied Whirlwind
		16: { manaAmount: 30 },		// Block
		17: { manaAmount: 30 },		// Defense Mastery
		18: { manaAmount: 30 },		// Nerve Strike
		19: { manaAmount: 30 },		// Talon Strike
		20: { manaAmount: 30 },		// Feint
		21: { manaAmount: 30 },		// Dual Wield
		22: { manaAmount: 30 },		// Double shot
		23: { manaAmount: 30 },		// Armor Peirce // End SE abilities
		24: { manaAmount: 25 },		// Bladeweave // Start ML abilities
		25: { manaAmount: 15 },		// Force Arrow
		26: { manaAmount: 15 },		// Lightning Arrow
		27: { manaAmount: 25 },		// Psychic Attack
		28: { manaAmount: 35 },		// Serpent Arrow
		29: { manaAmount: 35 }		// Force of Nature // End ML abilities*/
	};
}

function AbilityManaCost( pUser, abilityID )
{
    var entry = getAbilityManaTable()[abilityID];
    if( !entry ) return -1;
    var skills = [40, 41, 42, 31, 5, 44, 47, 30];
    var era = EraStringToNum( GetServerSetting( "CoreShardEra" ));
    if( era >= EraStringToNum( "se" )) skills.push( 52, 53 );
    if( era >= EraStringToNum( "sa" )) skills.push( 57 );
    var total = skills.reduce( function( sum, id ) { return sum + pUser.skills[id]; }, 0 );
    var mana = entry.manaAmount - ( total >= 3000 ? 10 : total >= 2000 ? 5 : 0 );
    var lmc = TriggerEvent( 6004, "GetAosEquipmentAttribute", pUser, "aosLowerManaCost", 40 );
    mana = Math.floor( mana * ( 100 - ( Number(lmc) || 0 )) / 100 );
    if( TriggerEvent( 6006, "ActiveEffect", pUser, 108 ) > 0 ) mana = Math.ceil( mana * 1.25 );
    var last = Number( pUser.GetTempTag( "doubleMana" )) || 0;
    if( last > 0 && GetCurrentClock() - last < 3000 ) mana *= 2;
    return Math.max( 0, mana );
}

function CheckMana( pUser, abilityID )
{
    var cost = AbilityManaCost( pUser, abilityID );
    if( cost >= 0 && pUser.mana >= cost ) return true;
    MoveMessage( pUser, "You do not have enough mana to perform that attack." );
    return false;
}

function DeductMana( pUser, abilityID )
{
    var cost = AbilityManaCost( pUser, abilityID );
    if( cost < 0 || pUser.mana < cost ) return false;
    pUser.mana -= cost;
    pUser.SetTempTag( "doubleMana", GetCurrentClock().toString() );
    return true;
}

// Validate immediately before native damage calculation without replacing it.
function onCombatDamageCalc( pAttacker, pDefender, fightSkill, hitLoc )
{
    pAttacker.SetTempTag( "AosValidatedMove", null );
    var abilityID = Number( pAttacker.GetTempTag( "abilityID" ));
    if( !abilityID ) return -1;
    var weapon = MoveWeapon( pAttacker );
    var serial = ValidateObject( weapon ) ? weapon.serial : 0;
    if( Number( pAttacker.GetTempTag( "abilityWeapon" )) != serial || !ValidateMove( pAttacker, abilityID ))
        TriggerEvent( 2206, "DeactivateSpecialMove", pAttacker, abilityID );
    else
        pAttacker.SetTempTag( "AosValidatedMove", abilityID );
    return -1;
}

// Called by native combat only after the initial strike actually inflicts damage.
function CompleteMultiHitMove( pAttacker, abilityID )
{
    if( !ValidateObject( pAttacker ) || ( !pAttacker.npc && !pAttacker.socket ) ||
        ( abilityID != 7 && abilityID != 13 ) ||
        Number( pAttacker.GetTempTag( "AosValidatedMove" )) != abilityID ||
        Number( pAttacker.GetTempTag( "abilityID" )) != abilityID )
        return false;

    var paid = DeductMana( pAttacker, abilityID );
    TriggerEvent( 2206, "ClearSpecialMove", pAttacker, abilityID );
    return paid;
}

function onAttack( pAttacker, pDefender, hitStatus, hitLoc, damageDealt )
{
    var abilityID = Number( pAttacker.GetTempTag( "AosValidatedMove" ));
    pAttacker.SetTempTag( "AosValidatedMove", null );
    if( !abilityID || !ValidateObject( pAttacker ) || ( !pAttacker.npc && !pAttacker.socket )) return;
    // Multi-hit moves are completed by native combat using actual damage inflicted.
    if( abilityID == 7 || abilityID == 13 ) return;
    // Moving Shot consumes mana on a fired shot, including misses and parries.
    if( abilityID == 10 )
    {
        if( DeductMana( pAttacker, abilityID )) MoveMessage( pAttacker, hitStatus ? "Your moving shot was successful." : "Your moving shot missed." );
        TriggerEvent( 2206, "ClearSpecialMove", pAttacker, abilityID );
        return;
    }
    if( !hitStatus || damageDealt <= 0 ) return;
    if( !ValidateObject( pDefender ) || pDefender.dead )
    {
        if( DeductMana( pAttacker, abilityID )) TriggerEvent( 2206, "ClearSpecialMove", pAttacker, abilityID );
        return;
    }
    if( !CheckMana( pAttacker, abilityID ))
    {
        TriggerEvent( 2206, "DeactivateSpecialMove", pAttacker, abilityID );
        return;
    }
    onAbility( pAttacker, pDefender, abilityID );
}

function onAbility( pAttacker, pDefender, abilityID )
{
	var pSockAttacker = pAttacker.socket;
	var pSockDefender = pDefender.socket;

	if( abilityID == 1 ) // armnor ignore
	{

		if( !DeductMana( pAttacker, abilityID )) return;

		if( pSockAttacker ) pSockAttacker.SysMessage( GetDictionaryEntry( 19203, pSockAttacker.language ));// Your attack penetrates their armor!
		if( pSockDefender != null )
			pSockDefender.SysMessage( GetDictionaryEntry( 19204, pSockDefender.language ));// The blow penetrated your armor!

		pDefender.SoundEffect( 0x0056, true );
		pDefender.StaticEffect( 0x3728, 0x09, 0x06 );

		TriggerEvent( 2206, "ClearSpecialMove", pAttacker, abilityID );// Clear the Ability after success
	}
	else if( abilityID == 2 ) // bleedattack
	{

		if( !DeductMana( pAttacker, abilityID )) return;

		if( pSockAttacker ) pSockAttacker.SysMessage( GetDictionaryEntry( 19205, pSockAttacker.language ));// Your target is bleeding!
		if( pSockDefender != null )
		{
			pSockDefender.SysMessage(GetDictionaryEntry(19206, pSockDefender.language));// You are bleeding!

		}

		pDefender.KillJSTimer( 9300, 7001 );
		for( var tick = 9301; tick <= 9304; ++tick ) pDefender.KillJSTimer( tick, 7001 );
		pDefender.StartTimer( 2000, 9300, 7001 ); // Start 2 second timer for blood and damage last total 10 seconds
		pDefender.SetTempTag( "doBleed", true );
		pDefender.SetTempTag( "bleedAttacker", pAttacker.serial.toString() );

		if( pDefender.socket)
			TriggerEvent(50104, "AddBuff", pDefender, 1039, 1075829, 1075830, 10, " 1, 10 ,2" );

		pAttacker.SoundEffect( 0x133, true );
		pDefender.StaticEffect( 0x377A, 0x09, 0x32 );

		TriggerEvent( 2206, "ClearSpecialMove", pAttacker, abilityID );// Clear the Ability after success
	}
	else if( abilityID == 3 ) // ConcussionBlow
	{

		if( !DeductMana( pAttacker, abilityID )) return;

		if( pSockAttacker ) pSockAttacker.SysMessage( GetDictionaryEntry( 19209, pSockAttacker.language ));// You have delivered a concussion!

		if( pSockDefender != null )
			pSockDefender.SysMessage( GetDictionaryEntry( 19210, pSockDefender.language ));// You feel disoriented!

		pAttacker.SoundEffect( 0x213, true );
		pDefender.StaticEffect( 0x377A, 0x09, 0x32 );

		TriggerEvent( 2206, "ClearSpecialMove", pAttacker, abilityID );// Clear the Ability after success
	}
	else if( abilityID == 4 ) // crushingblow
	{


		if( !DeductMana( pAttacker, abilityID )) return;

		if( pSockAttacker ) pSockAttacker.SysMessage( GetDictionaryEntry( 19211, pSockAttacker.language ));// You have delivered a crushing blow!
		if( pSockDefender != null )
			pSockDefender.SysMessage( GetDictionaryEntry( 19212, pSockDefender.language ));// You take extra damage from the crushing attack!

		pAttacker.SoundEffect( 0x1E1, true );
		TriggerEvent( 2206, "ClearSpecialMove", pAttacker, abilityID );// Clear the Ability after success
	}
	else if( abilityID == 5 ) // Disarm
	{
        var weapon = MoveWeapon( pDefender );
        if( !ValidateObject( pDefender.pack ) || !ValidateObject( weapon ) || weapon.movable >= 2 )
        {
            MoveMessage( pAttacker, "You cannot disarm that target." );
            TriggerEvent( 2206, "DeactivateSpecialMove", pAttacker, abilityID );
            return;
        }

		if( !DeductMana( pAttacker, abilityID )) return;

		pAttacker.SoundEffect( 0x3B9, true );
		pDefender.StaticEffect( 0x37BE, 0x09, 0x32 );

		if( pSockAttacker ) pSockAttacker.SysMessage( GetDictionaryEntry( 19215, pSockAttacker.language ));// You disarm their weapon!
		if( pSockDefender != null )
			pSockDefender.SysMessage( GetDictionaryEntry( 19216, pSockDefender.language ));// Your weapon has been disarmed!

		weapon.container = pDefender.pack;
		weapon.Refresh();

		pDefender.AddScriptTrigger(7002);//block equip for 5 seconds script added
		pDefender.SetTempTag( "blockEquip", true );
		pDefender.StartTimer( 5000, 9100, 7001 );

		if( pDefender.socket ) TriggerEvent(50104, "AddBuff", pDefender, 0x3ea, 1075637, 0, 5, " " );

		TriggerEvent( 2206, "ClearSpecialMove", pAttacker, abilityID );// Clear the Ability after success
	}
	else if( abilityID == 6 ) // Dismount
	{
		// Check to see if player is mount or flying.
		if( pAttacker.isonhorse || pAttacker.isFlying )
		{
			if( pSockAttacker ) pSockAttacker.SysMessage( GetDictionaryEntry( 19217, pSockAttacker.language ));// You cannot perform that attack while mounted or flying!
			TriggerEvent( 2206, "DeactivateSpecialMove", pAttacker, abilityID );
			return true;
		}

		// Only Can work on players or npcs that is mounted
		if( !pDefender.isonhorse && !pDefender.isFlying )
		{
			if( pSockAttacker ) pSockAttacker.SysMessage( GetDictionaryEntry( 19218, pSockAttacker.language ));// This attack only works on mounted or flying targets
			TriggerEvent( 2206, "DeactivateSpecialMove", pAttacker, abilityID );
			return true;
		}


		if( !DeductMana( pAttacker, abilityID )) return;

		//Lesser Hiryu have an 80% chance of missing this attack needs added

		//This is the Dismount Information sent to Attacker and Defender
		pDefender.SoundEffect( 0x140, true );
		pDefender.StaticEffect( 0x3728, 0x09, 0x06 );
		if( pSockAttacker ) pSockAttacker.SysMessage( GetDictionaryEntry( 19219, pSockAttacker.language ));// The force of your attack has dislodged them from their mount!
		pDefender.Dismount();

		if( pSockDefender != null )
			pSockDefender.SysMessage( GetDictionaryEntry( 19220, pSockDefender.language ), pAttacker.name );// You have been knocked off of your mount by %i !

		TriggerEvent( 2206, "ClearSpecialMove", pAttacker, abilityID );// Clear the Ability after success
	}
	else if( abilityID == 8 ) // Infectious Strike
	{
        var weapon = MoveWeapon( pAttacker );
        if( !ValidateObject( weapon ) || weapon.poison <= 0 || weapon.poisonCharges <= 0 )
        {
            MoveMessage( pAttacker, "Your weapon must have a dose of poison." );
            TriggerEvent( 2206, "DeactivateSpecialMove", pAttacker, abilityID );
            return;
        }
        if( !DeductMana( pAttacker, abilityID )) return;
        // Use the applied poison, with potency limited by the wielder's skill.
        var poisoning = pAttacker.skills.poisoning;
        var maxLevel = Math.min( 5, 1 + Math.floor( poisoning / 200 ));
        var level = Math.max( 1, Math.min( weapon.poison, maxLevel ));
        if( level < maxLevel && RandomNumber( 1, 1000 ) <= poisoning ) ++level;
        weapon.poisonCharges -= 1;
        if( weapon.poisonCharges <= 0 )
        {
            pAttacker.poisonStrength = Math.max( 0, pAttacker.poisonStrength - weapon.poison );
            weapon.poison = 0;
        }
        if( !GetServerSetting( "YoungPlayerSystem" ) || (( pAttacker.npc || !pAttacker.account.isYoung ) && ( pDefender.npc || !pDefender.account.isYoung )))
            TriggerEvent( 6005, "ApplyPoisonDamage", pDefender, level, pAttacker );

		pAttacker.SoundEffect( 0xDD, true );
		pDefender.StaticEffect( 0x3728, 0x09, 0x32 );
		TriggerEvent( 2206, "ClearSpecialMove", pAttacker, abilityID );// Clear the Ability after success
	}
	else if( abilityID == 9 ) // Mortal Strike
	{


		if( !DeductMana( pAttacker, abilityID )) return;

		if( pSockAttacker ) pSockAttacker.SysMessage( GetDictionaryEntry( 19226, pSockAttacker.language ));// You deliver a mortal wound!

		if( pSockDefender != null )
			pSockDefender.SysMessage( GetDictionaryEntry( 19227, pSockDefender.language ));// You have been mortally wounded!

		pAttacker.SoundEffect( 0x1E1, true );
		pDefender.StaticEffect( 0x37B9, 0x09, 0x32 );

		pDefender.SetTempTag( "blockHeal", true );

		var seconds = 6000; // We want this applied to players even if they are "offline" (aka disconnected but not vanished from view yet)
		if( pDefender.npc ) 
		{
			seconds = 12000;
		}
		pDefender.StartTimer( seconds, 9200, 7001 );

		if( pDefender.socket )
			TriggerEvent( 50104, "AddBuff", pDefender, 1027, 1075810, 1075811, 6, " " );

		TriggerEvent( 2206, "ClearSpecialMove", pAttacker, abilityID );// Clear the Ability after success
	}
	else if( abilityID == 11 ) // ParalyzingBlow
	{

		if( !DeductMana( pAttacker, abilityID )) return;

		pAttacker.SoundEffect( 0x204, true );
		pDefender.StaticEffect( 0x376A, 0x09, 0x32 );
		var isImmune = pDefender.GetTempTag( "isImmune" )

		if( isImmune != null && isImmune == true )
		{
			if( pSockAttacker ) pSockAttacker.SysMessage( GetDictionaryEntry( 19228, pSockAttacker.language ));// Your target resists paralysis.
			if( pSockDefender != null )
				pSockDefender.SysMessage( GetDictionaryEntry( 19229, pSockDefender.language ));// You resist paralysis.
			TriggerEvent( 2206, "ClearSpecialMove", pAttacker, abilityID );
			return true;
		}

		var seconds = 3000; // We want this applied to players even if they are "offline" (aka disconnected but not vanished from view yet)
		if( pDefender.npc )
		{
			seconds = 6000;
		}
		else if( pDefender.socket ) 
		{
			pDefender.TextMessage( GetDictionaryEntry( 19230, pSockDefender.language ), false, 0x3b2, 0, pDefender.serial );// The attack has temporarily paralyzed you!
		}

		pDefender.SetTempTag( "isImmune", true );
		pDefender.StartTimer( seconds + 8000, 9000, 7001 );
		pDefender.StartTimer( seconds, 8000, 7001 );
		pDefender.frozen = true;

		if( pAttacker.socket )
		{
			pSockAttacker.SysMessage( GetDictionaryEntry( 17702, pAttacker.socket.language), false, 0x3b2, 0, pAttacker.serial );// You deliver a paralyzing blow!
		}
		TriggerEvent( 2206, "ClearSpecialMove", pAttacker, abilityID );// Clear the Ability after success
	}
	else if( abilityID == 12 ) // shadowstrike
	{
		if( pAttacker.baseskills[47] < 800 ) // Stealth
		{
			if( pSockAttacker ) pSockAttacker.SysMessage( GetDictionaryEntry( 19231, pSockAttacker.language ));// "You lack the required stealth to perform that attack
			TriggerEvent( 2206, "DeactivateSpecialMove", pAttacker, abilityID );
			return true;
		}


		if( !DeductMana( pAttacker, abilityID )) return;

		if( pSockAttacker ) pSockAttacker.SysMessage( GetDictionaryEntry( 19232, pSockAttacker.language ));// You strike and hide in the shadows!
		if( pSockDefender != null )
			pSockDefender.SysMessage( GetDictionaryEntry( 19233, pSockDefender.language ));// You are dazed by the attack and your attacker vanishes!

		pAttacker.StaticEffect( 0x376A, 0x09, 0x06 );

		pDefender.SoundEffect( 0x482, true );
		pDefender.StaticEffect( 0x37BE, 0x09, 0x06 );

		pAttacker.atWar = false;
		// Do not force the defender out of war mode.
		pAttacker.visible = 1;

		TriggerEvent( 2206, "ClearSpecialMove", pAttacker, abilityID );
	}
}

/** @type { ( tObject: BaseObject, timerId: number ) => void } */
function onTimer( timerObj, timerID )
{
	if( !ValidateObject( timerObj )) return;
	var socket = timerObj.socket;
	var abilityID = timerObj.GetTempTag( "abilityID" );
	var damage = 31;

	if( timerObj == null || timerObj.dead)
	{
		timerObj.frozen = false;
		timerObj.SetTempTag( "isImmune", null );
		timerObj.RemoveScriptTrigger( 7002 );
		timerObj.SetTempTag( "blockEquip", null );
		timerObj.SetTempTag( "blockHeal", null );
		timerObj.KillJSTimer( 9400, 7001 );
		timerObj.SetTempTag( "doBleed", null );
        timerObj.SetTempTag( "bleedAttacker", null );
		TriggerEvent( 2206, "ClearSpecialMove", timerObj, abilityID );
		return;
	}
	else if( timerID == 8000 )
	{
		timerObj.frozen = false;
	}
	else if( timerID == 9000 ) 
	{
		timerObj.SetTempTag( "isImmune", null );
	}
	else if( timerID == 9100 ) 
	{
		timerObj.RemoveScriptTrigger( 7002 );
		timerObj.SetTempTag( "blockEquip", null );
		if( socket != null )
			socket.SysMessage( GetDictionaryEntry( 19234, socket.language ));// Your confusion has passed, you may now arm a weapon!
	}
	else if( timerID == 9200 )
	{
		timerObj.SetTempTag("blockHeal", null );
		if( socket ) socket.SysMessage( GetDictionaryEntry( 19235, socket.language ));// You are no longer mortally wounded.
	}

	if( timerID >= 9300 && timerID <= 9304 && timerObj.GetTempTag( "doBleed" ))
    {
        var tickDamage = RandomNumber( 1, 10 );
        var source = CalcCharFromSer( Number( timerObj.GetTempTag( "bleedAttacker" )) );
        if( ValidateObject( source )) timerObj.Damage( tickDamage, 0, source );
        else timerObj.Damage( tickDamage, 0 );
        if( timerID < 9304 && !timerObj.dead )
            timerObj.StartTimer( 2000, timerID + 1, 7001 );
        else
        {
            timerObj.SetTempTag( "doBleed", null );
        timerObj.SetTempTag( "bleedAttacker", null );
            if( socket ) socket.SysMessage( GetDictionaryEntry( 19236, socket.language ));
        }
    }
}
