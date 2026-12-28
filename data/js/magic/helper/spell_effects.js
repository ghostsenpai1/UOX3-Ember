/// <reference path="../../definitions.d.ts" />
// @ts-check
// Shared spell effect helpers (script 6005) used by magery.js and individual spell scripts.
// WeatherType element constants from source/enums.h
const ELEMENT_COLD = 4;
const ELEMENT_HEAT = 5;
const ELEMENT_LIGHTNING = 6;
const ELEMENT_POISON = 7;
const ELEMENT_PHYSICAL = 1;

function IsAosCombatEra()
{
	return EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "aos" ) &&
		EraStringToNum( GetServerSetting( "ArmorCalculation" )) >= EraStringToNum( "aos" );
}

function ToggleAosDefense( caster, target, tag )
{
	if( !IsAosCombatEra() || !ValidateObject( caster ) || !ValidateObject( target )) return false;
	var active = Number( target.GetTag( tag )) > 0;
	var inscriptionBonus = Math.min( 6, Math.floor( caster.skills.inscription / 200 ));
	target.SetTag( tag, active ? 0 : inscriptionBonus + 1 );
	return true;
}

// Pending delayed spell impacts keyed by timer ID (stores serials, not live handles).
var gPendingImpacts = {};
var gNextImpactTimerId = 1000;
const IMPACT_TIMER_MIN = 1000;
const IMPACT_TIMER_MAX = 60000;

function AllocateImpactTimerId()
{
	var id = gNextImpactTimerId++;
	if( gNextImpactTimerId > IMPACT_TIMER_MAX )
	{
		gNextImpactTimerId = IMPACT_TIMER_MIN;
	}
	return id;
}

function FlagBeneficialCrime( caster, target )
{
	if( ValidateObject( target ) && target.murderer )
	{
		caster.criminal = true;
	}
}

function GetFinalSpellDamage( caster, target, mSpell )
{
	if( IsAosCombatEra() )
	{
		var baseDamage = TriggerEvent( 6001, "RollAosSpellDamage", mSpell.id, mSpell.baseDmg );
		var damage = TriggerEvent( 6001, "CalcAosSpellDamage", caster, baseDamage, !caster.npc && !target.npc );
		if( mSpell.id == 12 ) // Harm loses damage with distance.
		{
			var range = Math.max( Math.abs( caster.x - target.x ), Math.abs( caster.y - target.y ));
			if( range > 2 ) damage = Math.floor( damage / 4 );
			else if( range > 1 ) damage = Math.floor( damage / 2 );
		}
		return damage;
	}
	var resisted = TriggerEvent( 6000, "CheckResist", caster, target, mSpell.circle );
	return TriggerEvent( 6001, "CalcFinalSpellDamage", caster, target, mSpell.baseDmg, resisted );
}

function ScheduleSpellImpact( sourceChar, target, spellNum, damage, element, boltEffect, doubleNonHumanNpc )
{
	if( !ValidateObject( sourceChar ) || !ValidateObject( target ))
		return;

	var mSpell = Spells[spellNum];
	var delayMs = Math.max( 0, Math.round(( mSpell.damageDelay || 0 ) * 1000 ));
	if( IsAosCombatEra() )
	{
		if( spellNum == 43 ) delayMs = 3000; // Explosion
		else if( spellNum == 37 ) delayMs = 1000; // Mind Blast
	}
	if( delayMs <= 0 )
	{
		ExecuteSpellImpact( sourceChar, target, spellNum, damage, element, boltEffect, !!doubleNonHumanNpc );
		return;
	}

	var timerId = AllocateImpactTimerId();
	gPendingImpacts[timerId] = {
		sourceSerial: sourceChar.serial,
		targetSerial: target.serial,
		spellNum: spellNum,
		damage: damage,
		element: element,
		boltEffect: !!boltEffect,
		doubleNonHumanNpc: !!doubleNonHumanNpc
	};
	target.StartTimer( delayMs, timerId, true );
}

function ScheduleSpellDamage( caster, sourceChar, target, mSpell, element, boltEffect )
{
	var damage = GetFinalSpellDamage( caster, target, mSpell );
	ScheduleSpellImpact( sourceChar, target, mSpell.id, damage, element, boltEffect );
}

function ExecuteSpellImpact( src, target, spellNum, damage, element, boltEffect, doubleNonHumanNpc )
{
	if( !ValidateObject( src ) || !ValidateObject( target ))
		return;

	var mSpell = Spells[spellNum];
	if( boltEffect )
	{
		target.BoltEffect();
	}
	src.SoundEffect( mSpell.soundEffect, true );
	if( spellNum != 55 || target != src )
	{
		src.SpellMoveEffect( target, mSpell );
	}
	target.SpellStaticEffect( mSpell );
	MagicDamage( target, damage, src, target.socket, element, doubleNonHumanNpc );
}

/** @type { ( timerObj: BaseObject, timerId: number ) => void } */
function onTimer( timerObj, timerId )
{
	var impact = gPendingImpacts[timerId];
	if( !impact )
		return;
	delete gPendingImpacts[timerId];

	var src = CalcCharFromSer( impact.sourceSerial );
	var target = ValidateObject( timerObj ) ? timerObj : CalcCharFromSer( impact.targetSerial );
	ExecuteSpellImpact( src, target, impact.spellNum, impact.damage, impact.element, impact.boltEffect, !!impact.doubleNonHumanNpc );
}

function CalculateHitLoc()
{
	var LOCPERCENTAGES = new Array( 44, 14, 14, 14, 7, 7 );
	var hitLoc = RandomNumber( 0, 99 );
	for( var t = 0; t < LOCPERCENTAGES.length; ++t )
	{
		hitLoc -= LOCPERCENTAGES[t];
		if( hitLoc < 0 )
		{
			return t + 1;
		}
	}
	return 1;
}

function MagicDamage( p, amount, attacker, mSock, element, doubleNonHumanNpc )
{
	if( !ValidateObject( p ))
		return;

	if( p.dead || p.health <= 0 )
		return;

	if( p.frozen && p.dexterity > 0 && !p.isCasting )
	{
		p.frozen = false;
		p.Refresh();
		if( mSock != null )
		{
			mSock.SysMessage( GetDictionaryEntry( 700, mSock.language )); // You are no longer frozen.
		}
	}

	if( p.vulnerable && !p.region.isSafeZone && p.region.canCastAggressive )
	{
		var hitLoc = CalculateHitLoc();
		var aos = IsAosCombatEra();
		var damage;
		if( aos )
		{
			// Direct spells use the appropriate resistance, not a weapon parry or the old spell-resist check.
			var resistance = p.Defense( hitLoc, element, false, false, true );
			damage = amount > 0 && resistance < 100 ? Math.max( 1, Math.floor( amount * ( 100 - resistance ) / 100 )) : 0;
		}
		else
		{
			damage = ApplyDamageBonuses( element, attacker, p, 25, hitLoc, amount );
			damage = ApplyDefenseModifiers( element, attacker, p, 25, hitLoc, damage, true );
		}

		if( damage <= 0 )
		{
			if( aos ) return;
			damage = 1;
		}

		// Preserve double spell-damage against non-human NPCs for Magic Arrow.
		if( !aos && doubleNonHumanNpc && p.npc && !p.isHuman )
		{
			damage *= 2;
		}

		if( ValidateObject( attacker ))
		{
			p.Damage( damage, element, attacker, true );
			p.ReactOnDamage( element, attacker );
		}
		else
		{
			p.Damage( damage, element );
			p.ReactOnDamage( element );
		}
	}
}

function ApplyPoisonDamage( p, poisonLevel, caster )
{
	if( !ValidateObject( p ) || p.dead )
		return;

	if( p.frozen )
	{
		p.frozen = false;
		p.Refresh();
		var sock = p.socket;
		if( sock != null )
		{
			sock.SysMessage( GetDictionaryEntry( 700, sock.language )); // You are no longer frozen.
		}
	}

	if( p.vulnerable && !p.region.isSafeZone && p.region.canCastAggressive )
	{
		if( poisonLevel > 5 ) poisonLevel = 5;
		else if( poisonLevel < 1 ) poisonLevel = 1;

		p.SetPoisoned( poisonLevel, GetPoisonDuration( poisonLevel ) * 1000, ValidateObject( caster ) ? caster : null );
	}
}

function CalculateFieldPoisonStrength( caster, target, skillVal, spellCircle )
{
	var poisonStrength = 1;
	if( skillVal >= 1000 )
	{
		poisonStrength = ( spellCircle == 5 || RandomNumber( 1, 100 ) <= 5 ) ? 4 : 3;
	}
	else if( skillVal > 701 )
	{
		poisonStrength = 3;
	}
	else if( skillVal > 301 )
	{
		poisonStrength = 2;
	}

	if( TriggerEvent( 6000, "CheckResist", caster, target, 3 ) && poisonStrength > 1 )
	{
		--poisonStrength;
	}
	return poisonStrength;
}

// Called from CMagic::HandleFieldEffects() on movement and periodic field checks.
function OnFieldEffect( mChar, fieldItem, id )
{
	if( !ValidateObject( mChar ) || !ValidateObject( fieldItem ))
		return false;

	var caster = CalcCharFromSer( fieldItem.morey );
	var validCaster = ValidateObject( caster );

	if( id >= 0x398C && id <= 0x399F ) // Fire Field
	{
		if( IsAosCombatEra() && validCaster && mChar == caster ) return true;
		if( validCaster && mChar.GetTimer( Timer.FIREFIELDTICK ) < GetCurrentClock() )
		{
			mChar.SetTimer( Timer.FIREFIELDTICK, Math.round(( Spells[28].damageDelay || 0 ) * 1000 ));
			var spellDamage = IsAosCombatEra() ? 2 : Spells[28].baseDmg;
			if( !IsAosCombatEra() && TriggerEvent( 6000, "CheckResist", null, mChar, 4 ))
			{
				spellDamage = Math.floor( spellDamage / 2 );
			}
			MagicDamage( mChar, spellDamage, caster, mChar.socket, ELEMENT_HEAT, false );
			mChar.SoundEffect( 520, true );
		}
		return true;
	}
	else if( id >= 0x3914 && id <= 0x3929 ) // Poison Field
	{
		if( validCaster && mChar.innocent && WillResultInCriminal( caster, mChar )
			&& !caster.isGM && !caster.isCounselor )
		{
			caster.criminal = true;
		}
		if( mChar.GetTimer( Timer.POISONFIELDTICK ) < GetCurrentClock() )
		{
			mChar.SetTimer( Timer.POISONFIELDTICK, Math.round(( Spells[39].damageDelay || 0 ) * 1000 ));
			var poisonStrength = CalculateFieldPoisonStrength( caster, mChar, fieldItem.morex, 5 );
			ApplyPoisonDamage( mChar, poisonStrength, caster );
			mChar.SoundEffect( 520, true );
		}
		return true;
	}
	else if( id >= 0x3967 && id <= 0x398A ) // Paralyze Field
	{
		if( validCaster && mChar.innocent && WillResultInCriminal( caster, mChar )
			&& !caster.isGM && !caster.isCounselor )
		{
			caster.criminal = true;
		}
		if( mChar.GetTimer( Timer.PARAFIELDTICK ) < GetCurrentClock() )
		{
			mChar.SetTimer( Timer.PARAFIELDTICK, Math.round(( Spells[47].damageDelay || 0 ) * 1000 ));
			if( !TriggerEvent( 6000, "CheckResist", null, mChar, 6 ))
			{
				DoTempEffect( 0, caster, mChar, 1, 0, 0, 0 );
				mChar.SoundEffect( 520, true );
			}
		}
		return true;
	}
	else if( id >= 0x3946 && id <= 0x3964 ) // Energy Field
	{
		// AoS Energy Field is a movement barrier, not a damaging field.
		if( IsAosCombatEra() ) return true;
		if( validCaster && RandomNumber( 0, 2 ) == 1 )
		{
			var resisted = !IsAosCombatEra() && TriggerEvent( 6000, "CheckResist", null, mChar, 4 );
			var energyDamage = Math.floor( fieldItem.morex / ( resisted ? 100 : 50 ));
			MagicDamage( mChar, energyDamage, caster, mChar.socket, ELEMENT_LIGHTNING, false );
			mChar.SoundEffect( 520, true );
		}
		return true;
	}

	return false;
}

function GetPoisonDuration( poisonLevel )
{
	if( poisonLevel == 1 ) return RandomNumber( 9, 13 ) * 2;
	if( poisonLevel == 2 ) return RandomNumber( 10, 14 ) * 3;
	if( poisonLevel == 3 ) return RandomNumber( 11, 15 ) * 4;
	if( poisonLevel == 4 ) return RandomNumber( 12, 16 ) * 5;
	if( poisonLevel == 5 ) return RandomNumber( 13, 17 ) * 5;
	return 10;
}

function IsValidTravelTarget( spellNum, target )
{
	if( !ValidateObject( target ) || !target.isItem )
		return false;
	if( spellNum == 45 )
		return target.type == 50;
	return target.type == 50 || target.type == 49
		|| ( target.type == 7 && GetServerSetting( "TravelSpellsFromBoatKeys" ));
}

function ResolveTravelDestination( caster, target )
{
	if( target.type == 7 )
	{
		var keyedBoat = CalcMultiFromSer( target.more );
		if( ValidateObject( keyedBoat ) && keyedBoat.IsBoat() )
		{
			return {
				x: keyedBoat.x + 1, y: keyedBoat.y, z: keyedBoat.z + 3,
				world: keyedBoat.worldnumber, instance: keyedBoat.instanceID
			};
		}
		return null;
	}

	var multiSerial = target.GetTag( "multiSerial" );
	if( multiSerial )
	{
		var markedBoat = CalcMultiFromSer( parseInt( multiSerial, 10 ));
		if( ValidateObject( markedBoat ) && markedBoat.IsBoat() )
		{
			return {
				x: markedBoat.x + 1, y: markedBoat.y, z: markedBoat.z + 3,
				world: markedBoat.worldnumber, instance: markedBoat.instanceID
			};
		}
		return null;
	}

	if( target.morex == 0 && target.morey == 0 )
		return null;

	return {
		x: target.morex, y: target.morey, z: target.morez,
		world: target.more, instance: target.more0
	};
}

function IsOverloadedForTravel( caster )
{
	return caster.weight / 100 > caster.weightMax
		&& !GetServerSetting( "TravelSpellsWhileOverweight" )
		&& !caster.isGM && !caster.isCounselor;
}

function CanTravelToDestination( caster, destination )
{
	var sock = caster.socket;
	if( destination.world != caster.worldnumber && !GetServerSetting( "TravelSpellsBetweenWorlds" ))
	{
		if( sock != null )
		{
			sock.SysMessage( GetDictionaryEntry( 2061, sock.language ));
		}
		return false;
	}
	if( destination.world == 0 && caster.worldnumber != 0 && GetServerSetting( "YoungPlayerSystem" )
		&& caster.account.isYoung )
	{
		if( sock != null )
		{
			sock.SysMessage( GetDictionaryEntry( 18733, sock.language ));
		}
		return false;
	}
	// CheckTravelRestrictions already ran once during SuccessfulSpellCast in magery.js.
	return true;
}

var gMagicTrapCaster = null;
var gMagicTrapItem = null;

function TriggerMagicTrap( caster, trappedItem )
{
	var trapDamage = Math.max( 1, trappedItem.GetMoreVar( "morez", 2 ));
	var packOwner = GetPackOwner( trappedItem, 0 );
	trappedItem.StaticEffect( 0x36b0, 0x09, 0x09 );

	if( packOwner == caster || caster.InRange( trappedItem, 2 ))
	{
		caster.StaticEffect( 0x36b0, 0x09, 0x09 );
		caster.SoundEffect( 0x0207, true );
		if( IsAosCombatEra() )
		{
			MagicDamage( caster, trapDamage, null, caster.socket, ELEMENT_HEAT, false );
		}
		else
		{
			if( TriggerEvent( 6000, "CheckResist", null, caster, 4 )) trapDamage = Math.floor( trapDamage / 2 );
			caster.Damage( Math.max( 1, trapDamage ), 5 );
		}
	}
	else
	{
		trappedItem.SoundEffect( 0x0207, true );
		gMagicTrapCaster = caster;
		gMagicTrapItem = trappedItem;
		AreaCharacterFunction( "ApplyMagicTrapDamage", trappedItem, 2, caster.socket );
	}

	trappedItem.SetMoreVar( "morez", 1, 0 );
}

function ApplyMagicTrapDamage( source, target )
{
	if( !ValidateObject( gMagicTrapItem ) || !ValidateObject( target ) || target == gMagicTrapCaster
		|| target.instanceID != gMagicTrapCaster.instanceID )
	{
		return false;
	}

	var trapDamage = Math.max( 1, gMagicTrapItem.GetMoreVar( "morez", 2 ));
	if( IsAosCombatEra() )
	{
		MagicDamage( target, trapDamage, gMagicTrapCaster, target.socket, ELEMENT_HEAT, false );
	}
	else
	{
		if( TriggerEvent( 6000, "CheckResist", null, target, 4 )) trapDamage = Math.floor( trapDamage / 2 );
		target.Damage( Math.max( 1, trapDamage ), 5, gMagicTrapCaster, false );
	}
	if( target.visible == 1 || target.visible == 2 )
	{
		target.visible = 0;
		target.Refresh();
	}
	return true;
}

function CreateMagicField( caster, mSpell, baseId, x, y, z )
{
	var dir = caster.DirectionTo( x, y );
	var fieldDir = 0;
	if( dir == 2 || dir == 6 )
	{
		fieldDir = 1;
	}
	else if( dir == 1 || dir == 3 || dir == 5 || dir == 7 )
	{
		fieldDir = ( caster.direction == 0 || caster.direction == 4 ) ? 0 : 1;
	}

	var vertical = fieldDir == 1;
	var itemId = baseId;
	if( vertical )
	{
		if( baseId == 0x398c ) itemId = 0x3996;
		else if( baseId == 0x3915 ) itemId = 0x3921;
		else if( baseId == 0x3967 ) itemId = 0x3979;
		else if( baseId == 0x3946 ) itemId = 0x3956;
	}

	for( var offset = -2; offset <= 2; ++offset )
	{
		var fieldX = vertical ? x : x + offset;
		var fieldY = vertical ? y + offset : y;
		if( baseId == 0x0080 && DoesCharacterBlock( fieldX, fieldY, z, caster.worldnumber, caster.instanceID ))
			continue;
		if( DoesDynamicBlock( fieldX, fieldY, z, caster.worldnumber, caster.instanceID,
			false, false, false, true ))
			continue;
		if( DoesStaticBlock( fieldX, fieldY, z, caster.worldnumber, false ))
			continue;
		var fieldMulti = FindMulti( fieldX, fieldY, z, caster.worldnumber, caster.instanceID );
		if( ValidateObject( fieldMulti ) && fieldMulti != caster.multi )
			continue;
		var fieldItem = CreateBlankItem( null, caster, 1, "#", itemId, 0, "ITEM", false );
		if( !ValidateObject( fieldItem ))
			continue;
		fieldItem.SetLocation( fieldX, fieldY, z, caster.worldnumber, caster.instanceID );
		fieldItem.isDispellable = true;
		fieldItem.decayable = true;
		// decaytime accepts seconds-from-now and converts it to an absolute timer internally.
		fieldItem.decaytime = caster.skills.magery / 15;
		if( IsAosCombatEra() )
		{
			if( baseId == 0x398c ) fieldItem.decaytime = ( 15 + Math.floor( caster.skills.magery / 5 )) / 4;
			else if( baseId == 0x3946 ) fieldItem.decaytime = ( 15 + Math.floor( caster.skills.magery / 5 )) / 7;
		}
		fieldItem.morex = mSpell.name == "Poison Field"
			? Math.floor(( caster.skills.magery + caster.skills.poisoning ) / 2 ) : caster.skills.magery;
		fieldItem.morey = caster.serial;
		fieldItem.movable = 2;
		fieldItem.shouldSave = false;
		fieldItem.dir = 29;
		fieldItem.StaticEffect( 0x376a, 0, mSpell.id == 47 ? 0x10 : 0x20 );
	}
}

function SummonMagicCreature( caster, section, x, y, z, owned, attackTarget )
{
	if( !section )
		return;
	if( DoesDynamicBlock( x, y, z, caster.worldnumber, caster.instanceID, false, false, false, false )
		|| DoesStaticBlock( x, y, z, caster.worldnumber, false )
		|| DoesMapBlock( x, y, z, caster.worldnumber, false, false, false, false ))
	{
		x = caster.x - 1;
		y = caster.y;
		z = caster.z;
	}
	var summonSound = section == "bladespirit-summon" ? 0x0212
		: ( section == "energyvortex-summon" || section == "daemon-summon" ? 0x0216 : 0x0217 );
	caster.SoundEffect( summonSound, true );
	var summoned = SpawnNPC( section, x, y, z, caster.worldnumber, caster.instanceID, false );
	FinishSummon( caster, summoned, owned || caster.npc, false, null, attackTarget );
}

function FinishSummon( caster, summoned, owned, followOwner, summonSpell, attackTarget )
{
	if( !ValidateObject( summoned ))
	{
		if( caster.socket != null )
		{
			caster.socket.SysMessage( GetDictionaryEntry( 694, caster.socket.language ));
		}
		return;
	}
	var maxControlSlots = GetServerSetting( "MaxControlSlots" );
	var maxFollowers = GetServerSetting( "MaxFollowers" );
	if(( maxControlSlots > 0 && caster.controlSlotsUsed + summoned.controlSlots > maxControlSlots )
		|| ( maxControlSlots == 0 && maxFollowers > 0 && caster.GetFollowerList().length >= maxFollowers ))
	{
		summoned.Delete();
		if( caster.socket != null )
		{
			caster.socket.SysMessage( GetDictionaryEntry( maxControlSlots > 0 ? 2390 : 2346, caster.socket.language ));
		}
		return;
	}
	if( owned )
	{
		summoned.owner = caster;
		caster.controlSlotsUsed += summoned.controlSlots;
		if( followOwner )
		{
			summoned.wandertype = 1;
			summoned.Follow( caster );
		}
	}
	summoned.isDispellable = true;
	summoned.spdelay = 10;
	summoned.SetTimer( Timer.SUMMONTIME, Math.floor( caster.skills.magery / 5 ) * 1000 );
	if( summonSpell != null )
	{
		summoned.SoundEffect( summonSpell.soundEffect, true );
		summoned.SpellStaticEffect( summonSpell );
	}
	summoned.DoAction( 0x11, 0, 7 );
	if( ValidateObject( attackTarget ) && attackTarget.isChar )
	{
		summoned.InitiateCombat( attackTarget );
	}
	if( followOwner && caster.socket != null )
	{
		caster.socket.SysMessage( GetDictionaryEntry( 695, caster.socket.language ));
	}
}

var gAreaSpellNum = 0;
var gAreaCaster = null;
var gAreaSpell = null;
var gAreaCenterX = 0;
var gAreaCenterY = 0;
var gAreaCenterZ = 0;
var gAreaRange = 1;
var gAreaTargetCount = 1;
var gAreaAosDamage = 0;
var gAreaHasPlayerTarget = false;

function CastAreaSpell( spellNum, mSpell, caster, x, y, z )
{
	gAreaSpellNum = spellNum;
	gAreaCaster = caster;
	gAreaSpell = mSpell;
	gAreaCenterX = x;
	gAreaCenterY = y;
	gAreaCenterZ = z;
	gAreaRange = Math.max( Math.floor( caster.skills.magery / 130 ), 1 );
	var aos = IsAosCombatEra();
	var sharedDamage = aos && ( spellNum == 49 || spellNum == 55 );
	if( sharedDamage ) gAreaRange = 2;
	if( aos && spellNum == 57 ) gAreaRange = 1 + Math.floor( caster.skills.magery / 150 );
	gAreaHasPlayerTarget = false;
	gAreaTargetCount = AreaCharacterFunction( "CountAreaSpellTarget", caster, 18, caster.socket );
	if( sharedDamage && gAreaTargetCount > 0 )
	{
		var baseDamage = TriggerEvent( 6001, "RollAosSpellDamage", spellNum, mSpell.baseDmg );
		gAreaAosDamage = TriggerEvent( 6001, "CalcAosSpellDamage", caster, baseDamage, !caster.npc && gAreaHasPlayerTarget );
		if( gAreaTargetCount > 2 ) gAreaAosDamage = Math.floor( gAreaAosDamage * 2 / gAreaTargetCount );
	}
	if( gAreaTargetCount < 1 )
	{
		gAreaTargetCount = 1;
	}
	AreaCharacterFunction( "ApplyAreaSpellTarget", caster, 18, caster.socket );
}

function IsInsideAreaSpell( target )
{
	return ValidateObject( target ) && target.instanceID == gAreaCaster.instanceID
		&& ( target.npc || target.online )
		&& Math.abs( target.x - gAreaCenterX ) <= gAreaRange
		&& Math.abs( target.y - gAreaCenterY ) <= gAreaRange
		&& (( IsAosCombatEra() && ( gAreaSpellNum == 49 || gAreaSpellNum == 55 || gAreaSpellNum == 57 )) || ( target.z >= gAreaCenterZ && target.z <= gAreaCenterZ + 3 ))
		&& ( target == gAreaCaster || gAreaCaster.isGM || gAreaCaster.CanSee( target ));
}

function CountAreaSpellTarget( source, target )
{
	if( !IsInsideAreaSpell( target )) return false;
	if( IsAosCombatEra() && ( gAreaSpellNum == 49 || gAreaSpellNum == 55 ))
	{
		if( !CanAffectAreaTarget( target ) || target.region.isSafeZone || !target.region.canCastAggressive ) return false;
		if( !target.npc ) gAreaHasPlayerTarget = true;
	}
	return true;
}

function ApplyAreaSpellTarget( source, target )
{
	if( !IsInsideAreaSpell( target ))
		return false;

	if( gAreaSpellNum == 25 )
	{
		target.SetPoisoned( 0, 0, gAreaCaster );
	}
	else if( gAreaSpellNum == 26 )
	{
		target.SoundEffect( Spells[26].soundEffect, true );
		target.SpellStaticEffect( Spells[15] );
		if( !ToggleAosDefense( gAreaCaster, target, "AosProtection" ))
			DoTempEffect( 0, gAreaCaster, target, 21, Math.floor( gAreaCaster.skills.magery / 10 ), 0, 0 );
	}
	else if( gAreaSpellNum == 46 )
	{
		if( !CanAffectAreaTarget( target )) return false;
		if( target.npc ) gAreaCaster.InitiateCombat( target );
		var curseAmount = IsAosCombatEra() ? 0 : ( TriggerEvent( 6000, "CheckResist", gAreaCaster, target, 6 )
			? Math.floor( gAreaCaster.skills.magery / 200 ) : Math.floor( gAreaCaster.skills.magery / 75 ));
		target.StaticEffect( 0x374a, 0, 15 );
		target.SoundEffect( 0x01fc, true );
		if( IsAosCombatEra())
			DoTempEffect( 0, gAreaCaster, target, 12,
				TriggerEvent( 6000, "AosStatOffset", gAreaCaster, target, 0, true, true ),
				TriggerEvent( 6000, "AosStatOffset", gAreaCaster, target, 1, true, false ),
				TriggerEvent( 6000, "AosStatOffset", gAreaCaster, target, 2, true, false ));
		else
			DoTempEffect( 0, gAreaCaster, target, 12, curseAmount, curseAmount, curseAmount );
	}
	else if( gAreaSpellNum == 49 || gAreaSpellNum == 55 )
	{
		if( !CanAffectAreaTarget( target )) return false;
		if( target.npc ) target.InitiateCombat( gAreaCaster );
		var damage;
		if( IsAosCombatEra() )
		{
			if( target.region.isSafeZone || !target.region.canCastAggressive ) return false;
			damage = gAreaAosDamage;
		}
		else
		{
			damage = GetFinalSpellDamage( gAreaCaster, target, gAreaSpell );
			if( gAreaTargetCount > 1 ) damage = Math.floor(( damage * 2 ) / gAreaTargetCount );
		}
		var element = gAreaSpellNum == 49 ? ELEMENT_LIGHTNING : ELEMENT_HEAT;
		var boltEffect = gAreaSpellNum == 49;
		ScheduleSpellImpact( gAreaCaster, target, gAreaSpellNum, damage, element, boltEffect );
	}
	else if( gAreaSpellNum == 54 )
	{
		DispelCharacter( gAreaCaster, target );
	}
	else if( gAreaSpellNum == 57 )
	{
		if( target == gAreaCaster || !target.vulnerable || target.region.isSafeZone ) return false;
		if( target.npc && gAreaCaster.npc && AreAlliedNpcCasters( gAreaCaster, target )) return false;
		if( WillResultInCriminal( gAreaCaster, target ) && !gAreaCaster.isGM && !gAreaCaster.isCounselor )
		{
			gAreaCaster.criminal = true;
		}
		if( IsAosCombatEra() )
		{
			var quakeDamage = Math.floor( target.health / 2 );
			if( target.npc ) quakeDamage = Math.max( 15, Math.min( quakeDamage, 100 ));
			quakeDamage += RandomNumber( 0, 15 );
			MagicDamage( target, quakeDamage, gAreaCaster, target.socket, ELEMENT_PHYSICAL, false );
		}
		else
		{
			var quakeDamage = GetFinalSpellDamage( gAreaCaster, target, gAreaSpell );
			quakeDamage += 7 - Math.min( Math.abs( target.x - gAreaCaster.x ), Math.abs( target.y - gAreaCaster.y ));
			target.Damage( Math.max( 1, quakeDamage ), 6, gAreaCaster, true );
			target.stamina = Math.max( 0, target.stamina - RandomNumber( 5, 14 ));
		}
	}
	return true;
}

function CanAffectAreaTarget( target )
{
	if( !target.vulnerable || target.aitype == 17 || target == gAreaCaster )
		return false;
	if( target.npc && gAreaCaster.npc && AreAlliedNpcCasters( gAreaCaster, target ))
		return false;
	return true;
}

function AreAlliedNpcCasters( caster, target )
{
	if( target.npcFlag == caster.npcFlag )
		return true;
	if(( caster.aitype == 2 || caster.aitype == 11 ) && ( target.aitype == 2 || target.aitype == 11 ))
		return true;
	if(( caster.aitype == 5 || caster.aitype == 10 ) && ( target.aitype == 5 || target.aitype == 10 ))
		return true;
	return false;
}

function RevealArea( caster, x, y, z )
{
	gAreaSpellNum = 48;
	gAreaCaster = caster;
	gAreaCenterX = x;
	gAreaCenterY = y;
	gAreaCenterZ = z;
	gAreaRange = Math.max( 5, Math.floor(((( caster.skills.magery - 261 ) * 15 ) / 739 ) + 5 ));
	AreaCharacterFunction( "RevealAreaTarget", caster, Math.max( 20, gAreaRange ), caster.socket );
}

function RevealAreaTarget( source, target )
{
	if( !ValidateObject( target ) || target.instanceID != gAreaCaster.instanceID )
		return false;
	var dx = target.x - gAreaCenterX;
	var dy = target.y - gAreaCenterY;
	if(( dx * dx ) + ( dy * dy ) > gAreaRange * gAreaRange )
		return false;
	if( target.visible == 1 || target.visible == 2 )
	{
		target.visible = 0;
		target.Refresh();
		target.SpellStaticEffect( Spells[48] );
		return true;
	}
	return false;
}

function DispelCharacter( caster, target )
{
	if( !ValidateObject( target ) || !target.isDispellable || !target.vulnerable )
		return;
	if( target.npc )
	{
		var targetResist = target.skills.magicresistance + target.race.magicResistance * 10;
		if( ValidateObject( target.owner ))
		{
			targetResist = Math.max( targetResist, target.owner.skills.magicresistance + target.race.magicResistance * 10 );
		}
		var chance = Math.max( 950, Math.ceil(( 500 - ( targetResist - caster.skills.magery )) / 1.5 ));
		if( chance > RandomNumber( 1, 1000 ))
		{
			target.StaticEffect( 0x372a, 0x09, 0x06 );
			target.Delete();
		}
		else if( caster.socket != null )
		{
			caster.socket.SysMessage( GetDictionaryEntry( 2761, caster.socket.language ));
		}
	}
	else
	{
		target.Kill();
	}
}

