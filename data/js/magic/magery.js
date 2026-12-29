/// <reference path="../definitions.d.ts" />
// @ts-check
// Shared Magery casting pipeline (script 600).
// Registers spells 1-64 and dispatches each spell's effect to script (600 + spellNum).
const SPELL_SCRIPT_BASE = 600;
const SPELL_EFFECTS_HELPER = 6005;

// NPC casts preserve their original target and have their own timer identity.
// Use serials instead of object handles so deleted targets are safe.
var gNpcSpellCasts = {};
var gNpcActiveTimers = {};
var gNpcSpellTimerId = 1000;

function StartNpcSpellTimer( caster, spellNum, delay )
{
	var timerId = gNpcSpellTimerId++;
	if( gNpcSpellTimerId > 60000 ) gNpcSpellTimerId = 1000;
	var previousTimer = gNpcActiveTimers[caster.serial];
	if( previousTimer != null ) delete gNpcSpellCasts[previousTimer];
	var previousCast = gNpcSpellCasts[timerId];
	if( previousCast && gNpcActiveTimers[previousCast.casterSerial] == timerId )
		delete gNpcActiveTimers[previousCast.casterSerial];
	gNpcActiveTimers[caster.serial] = timerId;
	var target = caster.target;
	gNpcSpellCasts[timerId] = {
		casterSerial: caster.serial,
		spellNum: spellNum,
		targetSerial: ValidateObject( target ) ? target.serial : null
	};
	caster.StartTimer( delay * 1000, timerId, true );
}

function CompleteNpcSpellCast( caster, timerId )
{
	var cast = gNpcSpellCasts[timerId];
	if( !cast || cast.casterSerial != caster.serial || gNpcActiveTimers[caster.serial] != timerId ) return;
	delete gNpcSpellCasts[timerId];
	delete gNpcActiveTimers[caster.serial];

	// A canceled or replaced cast must not clear another spell or fire a spell.
	if( !caster.isCasting || caster.spellCast != cast.spellNum ) return;
	caster.isCasting = false;
	caster.frozen = false;
	caster.Refresh();

	if( caster.dead )
	{
		ClearCastingState( caster );
		return;
	}
	var spell = Spells[cast.spellNum];
	if( TriggerEvent( 6005, "IsAosCombatEra" ))
		caster.SetTimer( Timer.SPELLRECOVERYTIME, TriggerEvent( 6004, "GetSpellRecoveryDelay", caster, spell.recoveryDelay ) * 1000 );
	var target = cast.targetSerial == null ? null : CalcCharFromSer( cast.targetSerial );
	if( [201, 202, 209].indexOf( cast.spellNum ) != -1 ) target = caster;
	if( spell.requireTarget || spell.requireLocation )
	{
		if( !ValidateObject( target ) || target.worldnumber != caster.worldnumber || target.instanceID != caster.instanceID ||
			( spell.aggressiveSpell && target.dead ))
		{
			ClearCastingState( caster );
			return;
		}
	}
	else
	{
		target = null;
	}
	// The defender selected at casting time is independent of later AI target changes.
	SuccessfulSpellCast( null, caster, target, cast.spellNum );
}

function SpellRegistration()
{
	for( var spellNum = 1; spellNum <= 64; ++spellNum )
	{
		RegisterSpell( spellNum, true );
	}
	for( var spellNum = 101; spellNum <= 116; ++spellNum ) RegisterSpell( spellNum, Spells[spellNum].enabled );
	for( var spellNum = 201; spellNum <= 210; ++spellNum ) RegisterSpell( spellNum, Spells[spellNum].enabled );
}

function IsNecromancySpell( spellNum ) { return spellNum >= 101 && spellNum <= 116; }
function IsChivalrySpell( spellNum ) { return spellNum >= 201 && spellNum <= 210; }
function IsAosSchoolSpell( spellNum ) { return IsNecromancySpell( spellNum ) || IsChivalrySpell( spellNum ); }
function SchoolSpellAllowed( caster, spellNum )
{
	if( IsAosSchoolSpell( spellNum ) && !TriggerEvent( 6005, "IsAosCombatEra" )) return false;
	// Horrific Beast cannot cast ordinary spells while transformed.
	return Number( caster.GetTag( "AosNecroForm" )) != 106 || !TriggerEvent( 6005, "IsAosCombatEra" ) || [106, 107, 113, 116].indexOf( spellNum ) != -1;
}

function ClearCastingState( mChar )
{
	mChar.SetTimer( Timer.SPELLTIME, 0 );
	mChar.isCasting = false;
	mChar.spellCast = -1;
}

function SpellTimerCheck( mChar, mSock )
{
	if( mChar.GetTimer( Timer.SPELLTIME ) != 0 )
	{
		if( mChar.isCasting )
		{
			if( mSock != null )
			{
				mSock.SysMessage( GetDictionaryEntry( 762, mSock.language )); // You are already casting a spell.
			}
			return false;
		}
		else if( mChar.GetTimer( Timer.SPELLTIME ) > GetCurrentClock() )
		{
			if( mSock != null )
			{
				mSock.SysMessage( GetDictionaryEntry( 1638, mSock.language )); // You must wait a little while before casting
			}
			return false;
		}
	}
	return true;
}

function JailTimerCheck( mChar, mSock )
{
	if( mChar.isJailed && mChar.commandlevel < GetCommandLevelVal( "CNS" ))
	{
		if( mSock != null )
		{
			mSock.SysMessage( GetDictionaryEntry( 704, mSock.language )); // You are in jail and cannot cast spells!
		}
		ClearCastingState( mChar );
		return false;
	}
	return true;
}

function SpellEnableCheck( mChar, mSock, mSpell )
{
	if( !mSpell.enabled )
	{
		if( mSock != null )
		{
			mSock.SysMessage( GetDictionaryEntry( 707, mSock.language )); // That spell is currently not enabled.
		}
		ClearCastingState( mChar );
		return false;
	}
	return true;
}

function ItemInHandCheck( mChar, mSock, spellType )
{
	if( mChar.commandlevel < GetCommandLevelVal( "CNS" ) && spellType != 2 )
	{
		var itemRHand = mChar.FindItemLayer( 0x01 );
		var itemLHand = mChar.FindItemLayer( 0x02 );
		var lHandBlocks = false;
		var rHandBlocks = false;

		if( !isSpellCastingAllowed( itemRHand ) || !isSpellCastingAllowed( itemLHand ))
		{
			var result = AutoUnequipAttempt( itemLHand, itemRHand, mChar );
			lHandBlocks = result.lHandBlocks;
			rHandBlocks = result.rHandBlocks;
		}

		if( lHandBlocks || rHandBlocks )
		{
			if( mSock != null )
			{
				mSock.SysMessage( GetDictionaryEntry( 708, mSock.language )); // You cannot cast with a weapon equipped.
			}

			if( !mChar.isCasting )
			{
				ClearCastingState( mChar );
			}
			return false;
		}
	}
	return true;
}

/** @type { ( sock: Socket, tChar: Character, direct: boolean, SpellId: number ) => boolean } */
function onSpellCast( mSock, mChar, directCast, spellNum )
{
	if( ( spellNum === 22 || spellNum === 32 || spellNum === 43 || spellNum === 52 || spellNum === 56 || spellNum === 210 ) &&
		TriggerEvent( 7511, "IsCarryingFactionSigil", mChar ))
	{
		if( mSock ) mSock.SysMessage( "You cannot use this spell while carrying a town sigil." );
		if( !mChar.isCasting ) ClearCastingState( mChar );
		return true;
	}
	if( !SchoolSpellAllowed( mChar, spellNum ) || mChar.dead )
	{
		if( mSock != null ) mSock.SysMessage( GetDictionaryEntry( 707, mSock.language ));
		if( !mChar.isCasting ) ClearCastingState( mChar );
		return true;
	}
	// Are we recovering from another spell that was just cast
	if( mChar.GetTimer( Timer.SPELLRECOVERYTIME ) != 0 )
	{
		if( mChar.GetTimer( Timer.SPELLRECOVERYTIME ) > GetCurrentClock() )
		{
			if( mSock != null )
			{
				mSock.SysMessage( GetDictionaryEntry( 1638, mSock.language )); // You must wait a little while before casting
			}
			return true;
		}
	}

	// Are we already casting?
	if( !SpellTimerCheck( mChar, mSock ))
		return true;

	if( spellNum === 56 && !TriggerEvent( 656, "CanPolymorph", mChar ))
	{
		ClearCastingState( mChar );
		return true;
	}

	var mSpell = Spells[spellNum];
	var spellType = 0;

	// Fetch spelltype; 0 = normal spell, 1 = scroll, 2 = wand
	if( mSock != null )
	{
		spellType = mSock.currentSpellType;
	}

	mChar.spellCast = spellNum;

	if( !JailTimerCheck( mChar, mSock ))
		return true;

	// Region checks
	var ourRegion = mChar.region;
	if(( spellNum == 45 && !ourRegion.canMark ) || ( spellNum == 52 && !ourRegion.canGate )
		|| (( spellNum == 32 || spellNum == 210 ) && !ourRegion.canRecall ) || ( spellNum == 22 && !ourRegion.canTeleport ))
	{
		if( mSock != null )
		{
			mSock.SysMessage( GetDictionaryEntry( 705, mSock.language )); // This is not allowed here.
		}
		ClearCastingState( mChar );
		return true;
	}

	if( mSpell.aggressiveSpell )
	{
		if( ourRegion.isSafeZone )
		{
			if( mSock != null )
			{
				mSock.SysMessage( GetDictionaryEntry( 1799, mSock.language )); // Hostile actions are not permitted in this safe area.
			}
			ClearCastingState( mChar );
			return true;
		}

		if( !ourRegion.canCastAggressive )
		{
			if( mSock != null )
			{
				mSock.SysMessage( GetDictionaryEntry( 706, mSock.language )); // This is not allowed in town.
			}
			ClearCastingState( mChar );
			return true;
		}
	}

	if( !SpellEnableCheck( mChar, mSock, mSpell ))
		return true;

	if(( spellNum == 32 || spellNum == 52 || spellNum == 210 ) && ( mChar.criminal || mChar.hasStolen ))
	{
		if( mSock != null )
		{
			mSock.SysMessage( GetDictionaryEntry( 9278, mSock.language ));
		}
		ClearCastingState( mChar );
		return true;
	}

	if( !IsChivalrySpell( spellNum ) && spellNum != 104 && !mChar.npc && !ItemInHandCheck( mChar, mSock, spellType ))
		return true;

	if( mChar.visible == 1 || mChar.visible == 2 )
	{
		mChar.visible = 0;
	}

	if( mSock != null )
	{
		mChar.BreakConcentration( mSock );
	}

	if( mChar.commandlevel < GetCommandLevelVal( "CNS" ))
	{
		// type == 2 - Wands
		if( spellType != 2 )
		{
			if( IsChivalrySpell( spellNum ) && mChar.tithing < mSpell.tithing )
			{
				if( mSock != null ) mSock.SysMessage( "You do not have enough tithing points." );
				ClearCastingState( mChar );
				return true;
			}
			if( TriggerEvent( 6004, "GetSpellManaCost", mChar, mSpell.mana ) > mChar.mana )
			{
				if( mSock != null )
				{
					mSock.SysMessage( GetDictionaryEntry( 696, mSock.language )); // You have insufficient mana to cast that spell.
				}
				ClearCastingState( mChar );
				return true;
			}
			if( mSpell.stamina > mChar.stamina )
			{
				if( mSock != null )
				{
					mSock.SysMessage( GetDictionaryEntry( 697, mSock.language )); // You have insufficient stamina to cast that spell.
				}
				ClearCastingState( mChar );
				return true;
			}
			if( mSpell.health >= mChar.health )
			{
				if( mSock != null )
				{
					mSock.SysMessage( GetDictionaryEntry( 698, mSock.language )); // You have insufficient health to cast that spell.
				}
				ClearCastingState( mChar );
				return true;
			}
		}
	}

	mChar.nextAct = 75;

	var delay = mSpell.delay;
	if( spellType == 0 && TriggerEvent( 6005, "IsAosCombatEra" ))
	{
		var protectionPenalty = Number( mChar.GetTag( "AosProtection" )) > 0 ? 2 : 0;
		delay = Math.max( 0.25, delay - ( TriggerEvent( 6004, "GetAosFasterCasting", mChar, IsChivalrySpell( spellNum ) ? 4 : 2 ) - protectionPenalty ) * 0.25 );
	}
	if( spellType == 0 && mChar.commandlevel < GetCommandLevelVal( "CNS" ))
	{
		mChar.SetTimer( Timer.SPELLTIME, delay * 1000 );
		if( !GetServerSetting( "CastSpellsWhileMoving" ))
		{
			mChar.frozen = true;
			mChar.Refresh();
		}
	}
	else
	{
		mChar.SetTimer( Timer.SPELLTIME, 0 );
	}

	if( !mChar.isonhorse )
	{
		var actionID = mSpell.action;
		if( mChar.isHuman || actionID != 0x22 )
		{
			mChar.DoAction( actionID );
		}
	}

	// Only human casters will say the spellcasting mantras
	if( mChar.isHuman )
	{
		var tempString = ( mSpell.fieldSpell && mChar.skills.magery > 600 )
			? ( "Vas " + mSpell.mantra )
			: mSpell.mantra;
		mChar.TextMessage( tempString );
	}

	mChar.isCasting = true;
	if( mChar.npc )
		StartNpcSpellTimer( mChar, spellNum, delay );
	else
		mChar.StartTimer( delay * 1000, spellNum, true );

	return true;
}

/** @type { ( tObject: BaseObject, timerId: number ) => void } */
function onTimer( mChar, timerID )
{
	if( mChar.npc )
	{
		CompleteNpcSpellCast( mChar, timerID );
		return;
	}
	if( !mChar.isCasting || mChar.spellCast != timerID ) return;
	mChar.isCasting = false;
	mChar.frozen = false;
	mChar.Refresh();

	var mSpell = Spells[timerID];
	var mSock = mChar.socket;
	if( mSock != null )
	{
		mChar.SetTimer( Timer.SPELLRECOVERYTIME, TriggerEvent( 6004, "GetSpellRecoveryDelay", mChar, mSpell.recoveryDelay ) * 1000 );
	}

	if( !mSpell.requireTarget )
	{
		SuccessfulSpellCast( mSock, mChar, null, timerID );
	}
	else if( mSock != null )
	{
		var cursorType = 0;
		if( mSpell.aggressiveSpell )
		{
			cursorType = 1;
		}
		else if( timerID == 4 || timerID == 11 || timerID == 25 || timerID == 29 || timerID == 59 || timerID == 201 || timerID == 202 || timerID == 209 )
		{
			cursorType = 2;
		}
		mSock.CustomTarget( 0, mSpell.strToSay, cursorType );
	}
}

/** @type { ( tSock: Socket, target: Character | Item | null ) => void } */
function onCallback0( mSock, ourTarg )
{
	var mChar = mSock.currentChar;
	if( !ValidateObject( mChar ))
		return;

	var spellNum = mChar.spellCast;
	if( spellNum == -1 )
		return;

	var mSpell = Spells[spellNum];
	var validTarget = ( mSpell.requireChar && ValidateObject( ourTarg ) && ourTarg.isChar )
		|| (( mSpell.requireItem || mSpell.travelSpell ) && ValidateObject( ourTarg ) && ourTarg.isItem )
		|| mSpell.requireLocation;

	if( validTarget )
	{
		if( ValidateObject( ourTarg ) && ourTarg != mChar )
		{
			if( DoesEventExist( 2507, "onSpellTarget" ))
			{
				if( TriggerEvent( 2507, "onSpellTarget", ourTarg, mChar, spellNum ) != false )
				{
					return;
				}
			}
		}

		SuccessfulSpellCast( mSock, mChar, ourTarg, 0 );
	}
	else
	{
		ClearCastingState( mChar );
		mChar.frozen = false;
		mChar.Refresh();
	}
}

/** @type { ( mSock: Socket | null, mChar: Character, ourTarg: Character | Item | null, spellID: number ) => void } */
function SuccessfulSpellCast( mSock, mChar, ourTarg, spellID )
{
	if( mChar.isCasting )
		return;

	var spellNum = mChar.spellCast;
	if( spellNum == -1 )
	{
		if( spellID != -1 )
		{
			spellNum = spellID;
		}
		else
		{
			return;
		}
	}

	var mSpell = Spells[spellNum];
	var spellType = 0;
	var sourceChar = mChar;
	if( !SchoolSpellAllowed( mChar, spellNum ) || mChar.dead || !mSpell.enabled )
	{
		ClearCastingState( mChar );
		return;
	}
	if( spellNum === 56 && !TriggerEvent( 656, "CanPolymorph", mChar ))
	{
		ClearCastingState( mChar );
		return;
	}
	if( IsChivalrySpell( spellNum ) && mChar.commandlevel < GetCommandLevelVal( "CNS" ) && mChar.tithing < mSpell.tithing )
	{
		if( mSock != null ) mSock.SysMessage( "You do not have enough tithing points." );
		ClearCastingState( mChar );
		return;
	}

	if( mSock != null )
	{
		spellType = mSock.currentSpellType;
	}

	mChar.SetTimer( Timer.SPELLTIME, 0 );
	mChar.spellCast = -1;

	var targX = mChar.x;
	var targY = mChar.y;
	var targZ = mChar.z;
	if( ValidateObject( ourTarg ))
	{
		targX = ourTarg.x;
		targY = ourTarg.y;
		targZ = ourTarg.z;
	}
	else if( mSock != null && mSpell.requireLocation )
	{
		targX = mSock.GetWord( 11 );
		targY = mSock.GetWord( 13 );
		targZ = mSock.GetSByte( 16 ) + GetTileHeight( mSock.GetWord( 17 ));
	}

	if( mSpell.travelSpell && !TriggerEvent( SPELL_EFFECTS_HELPER, "IsValidTravelTarget", spellNum, ourTarg ))
	{
		if( mSock != null )
		{
			mSock.SysMessage( GetDictionaryEntry( 710, mSock.language )); // That item is not a recall rune.
		}
		return;
	}

	if( mSpell.travelSpell || spellNum == 22 )
	{
		var checkTravelRestrictions = true;
		var travelX = targX;
		var travelY = targY;
		var travelWorld = mChar.worldnumber;
		var travelInstance = mChar.instanceID;
		if(( spellNum == 32 || spellNum == 52 || spellNum == 210 ) && ValidateObject( ourTarg ))
		{
			var travelDestination = TriggerEvent( SPELL_EFFECTS_HELPER, "ResolveTravelDestination", mChar, ourTarg );
			if( travelDestination != null )
			{
				travelX = travelDestination.x;
				travelY = travelDestination.y;
				travelWorld = travelDestination.world;
				travelInstance = travelDestination.instance;
			}
			else
			{
				checkTravelRestrictions = false;
			}
		}
		if( checkTravelRestrictions && TriggerEvent( 6002, "CheckTravelRestrictions", mChar, spellNum,
			travelX, travelY, travelWorld, travelInstance ))
		{
			return;
		}
	}

	// Recalculate at release, in case mana or equipment changed while casting.
	var manaCost = TriggerEvent( 6004, "GetSpellManaCost", mChar, mSpell.mana );
	var aos = TriggerEvent( SPELL_EFFECTS_HELPER, "IsAosCombatEra" );
	if( aos && spellType != 2 && mChar.commandlevel < GetCommandLevelVal( "CNS" ) && manaCost > mChar.mana )
	{
		if( mSock != null ) mSock.SysMessage( GetDictionaryEntry( 696, mSock.language ));
		ClearCastingState( mChar );
		return;
	}

	// Roll once for this cast; a successful LRC roll skips both inventory check and consumption.
	var skipReagents = spellType == 0 && !mChar.npc && TriggerEvent( 6004, "SkipSpellReagents", mChar );
	// If player commandlevel is below GM-level, check for reagents
	if( mSock != null && mChar.commandlevel < GetCommandLevelVal( "CNS" ))
	{
		if( spellType == 0 && !skipReagents && !TriggerEvent( 6004, "CheckReagents", mChar, mSpell ))
		{
			ClearCastingState( mChar );
			return;
		}
	}

	if( mSpell.requireTarget && !mSpell.requireLocation && !ValidateObject( ourTarg ))
	{
		if( mSock != null )
		{
			mSock.SysMessage( GetDictionaryEntry( mSpell.requireChar ? 715 : 711, mSock.language ));
		}
		return;
	}

	var maxSpellRange = GetServerSetting( "SpellMaxRange" );
	if( !maxSpellRange )
		maxSpellRange = 10;

	if( ValidateObject( ourTarg ) && ourTarg.isItem )
	{
		var itemOwner = GetPackOwner( ourTarg, 0 );
		if(( ValidateObject( itemOwner ) && itemOwner != mChar )
			|| ( !ValidateObject( itemOwner ) && !mChar.InRange( ourTarg, maxSpellRange )))
		{
			if( mSock != null )
			{
				mSock.SysMessage( GetDictionaryEntry( 718, mSock.language )); // You can't cast on an item that far away!
			}
			return;
		}
		if( !ValidateObject( itemOwner ) && !mChar.CanSee( ourTarg ) && !mChar.isGM )
		{
			if( mSock != null )
			{
				mSock.SysMessage( GetDictionaryEntry( 683, mSock.language )); // There seems to be something in the way.
			}
			return;
		}
	}
	else if( ValidateObject( ourTarg ) && !mChar.InRange( ourTarg, maxSpellRange ))
	{
		if( mSock != null )
		{
			mSock.SysMessage( GetDictionaryEntry( 712, mSock.language )); // You can't cast on someone that far away!
		}
		return;
	}

	if( mSpell.requireLocation && Math.sqrt( Math.pow( mChar.x - targX, 2 ) + Math.pow( mChar.y - targY, 2 )) > maxSpellRange )
	{
		if( mSock != null )
		{
			mSock.SysMessage( GetDictionaryEntry( 393, mSock.language ));
		}
		return;
	}

	if( mSpell.requireLocation && !mChar.CanSee( targX, targY, targZ ) && !mChar.isGM )
	{
		if( mSock != null )
		{
			mSock.SysMessage( GetDictionaryEntry( 717, mSock.language )); // That is not a valid location.
		}
		return;
	}

	if( ValidateObject( ourTarg ) && !ourTarg.isItem && !mChar.CanSee( ourTarg ) && !mChar.isGM )
		return;

	var attackTarget = false;
	var targRegion = ( ValidateObject( ourTarg ) && ourTarg.isChar ) ? ourTarg.region
		: GetTownRegionFromXY( targX, targY, mChar.worldnumber, mChar.instanceID );
	if( mSpell.aggressiveSpell )
	{
		if( targRegion.isSafeZone )
		{
			if( mSock != null )
			{
				mSock.SysMessage( GetDictionaryEntry( 1799, mSock.language )); // Hostile actions are not permitted in this safe area.
			}
			return;
		}
		if( !targRegion.canCastAggressive )
		{
			if( mSock != null )
			{
				mSock.SysMessage( GetDictionaryEntry( 709, mSock.language )); // You can't cast in town!
			}
			return;
		}
		if( ValidateObject( ourTarg ) && ourTarg.isChar && ( !ourTarg.vulnerable || ourTarg.aitype == 17 ))
		{
			if( mSock != null )
			{
				mSock.SysMessage( GetDictionaryEntry( 713, mSock.language )); // They are invulnerable merchants!
			}
			return;
		}

		attackTarget = ValidateObject( ourTarg ) && ourTarg.isChar;

		if( mSpell.reflectable && ValidateObject( ourTarg ) && ourTarg.isChar )
		{
			if( ourTarg.magicReflect && !TriggerEvent( 6005, "IsAosCombatEra" ))
			{
				ourTarg.magicReflect = false;
				ourTarg.StaticEffect( 0x373A, 0, 15 );
				sourceChar = ourTarg;
				ourTarg = mChar;
			}
		}
	}

	// Cut the casting requirement on scrolls
	var lowSkill, highSkill;
	if( spellType == 1 )
	{
		lowSkill = mSpell.scrollLow;
		highSkill = mSpell.scrollHigh;
	}
	else
	{
		lowSkill = mSpell.lowSkill;
		highSkill = mSpell.highSkill;
	}

	// Do skillcheck
	var castSkill = IsNecromancySpell( spellNum ) ? 49 : IsChivalrySpell( spellNum ) ? 51 : 25;
	if( IsNecromancySpell( spellNum ) && spellType == 1 ) { lowSkill = mSpell.lowSkill; highSkill = mSpell.highSkill; }
	if( IsAosSchoolSpell( spellNum ) && !TriggerEvent( 6006, "ValidateSchoolTarget", mChar, ourTarg, spellNum )) return;
	if( TriggerEvent( 6005, "IsAosCombatEra" ) && spellType == 0 && mChar.commandlevel < GetCommandLevelVal( "CNS" ))
	{
		if( castSkill == 25 && ( mSpell.aggressiveSpell || spellID == 9 || spellID == 10 || spellID == 16 || spellID == 17 ) )
			mChar.CheckSkill( 16, 0, mChar.skillCaps.evaluatingintel );
		else if( castSkill == 49 )
			mChar.CheckSkill( 32, 0, mChar.skillCaps.spiritspeak );
	}
	if(( mChar.commandlevel < GetCommandLevelVal( "CNS" )) && ( !mChar.CheckSkill( castSkill, lowSkill, highSkill )))
	{
		if( spellType == 0 || IsAosSchoolSpell( spellNum ))
		{
			if( spellType == 0 && !mChar.npc && !skipReagents ) TriggerEvent( 6004, "DeleteReagents", mChar, mSpell );
			mChar.SpellFail();
			ClearCastingState( mChar );
			return;
		}
	}

	if( mChar.npc || spellType != 2 )
	{
		mChar.mana -= manaCost;
		mChar.health -= mSpell.health;
		mChar.stamina -= mSpell.stamina;
	}
	if( IsChivalrySpell( spellNum ) && mChar.commandlevel < GetCommandLevelVal( "CNS" )) { mChar.tithing -= mSpell.tithing; mChar.UpdateStats( 0 ); }
	if( !mChar.npc && spellType == 0 && !skipReagents )
	{
		TriggerEvent( 6004, "DeleteReagents", mChar, mSpell );
	}

	if( attackTarget && ValidateObject( ourTarg ) && ourTarg.isChar )
	{
		sourceChar.InitiateCombat( ourTarg );
	}

	if( ValidateObject( ourTarg ) && ourTarg.isChar && spellNum != 5 && spellNum != 12 && spellNum != 18
		&& spellNum != 30 && spellNum != 41 && spellNum != 42 && spellNum != 43 && spellNum != 49
		&& spellNum != 51 && spellNum != 55 )
	{
		if( sourceChar.npc )
		{
			ourTarg.SoundEffect( mSpell.soundEffect, true );
		}
		else
		{
			sourceChar.SoundEffect( mSpell.soundEffect, true );
		}
		sourceChar.SpellMoveEffect( ourTarg, mSpell );
		ourTarg.SpellStaticEffect( mSpell );
	}
	else if( !ValidateObject( ourTarg ) || ( !ourTarg.isChar && !ourTarg.isItem )
		|| ( ourTarg.isItem && ( spellNum == 32 || spellNum == 45 || spellNum == 52 || spellNum == 210 )))
	{
		sourceChar.SoundEffect( mSpell.soundEffect, true );
		sourceChar.SpellStaticEffect( mSpell );
	}

	// Dispatch spell effect to its dedicated script (600 + spellNum).
	var effectScript = IsNecromancySpell( spellNum ) ? 6007 : IsChivalrySpell( spellNum ) ? 6008 : SPELL_SCRIPT_BASE + spellNum;
	TriggerEvent( effectScript, "CastSpell", mChar, sourceChar, ourTarg, mSpell, targX, targY, targZ );
}

// Function to check if an equipped item allows casting
function isSpellCastingAllowed( item )
{
	return item == null || item.type == 9 || ( TriggerEvent( 6005, "IsAosCombatEra" ) && item.aosSpellChanneling > 0);
}

// Function to handle auto-unequipping blocking items in hands
function AutoUnequipAttempt( itemLHand, itemRHand, mChar )
{
	const autoUnequip = GetServerSetting( "AutoUnequippedCasting" );
	var lHandBlocks = false;
	var rHandBlocks = false;
	if( itemLHand != null && !isSpellCastingAllowed( itemLHand ))
	{
		if( autoUnequip && ValidateObject( mChar.pack ) && mChar.pack.totalItemCount < mChar.pack.maxItems )
		{
			itemLHand.container = mChar.pack;
		}
		else
		{
			lHandBlocks = true;
		}
	}

	if( itemRHand != null && !isSpellCastingAllowed( itemRHand ))
	{
		if( autoUnequip && ValidateObject( mChar.pack ) && mChar.pack.totalItemCount < mChar.pack.maxItems )
		{
			itemRHand.container = mChar.pack;
		}
		else
		{
			rHandBlocks = true;
		}
	}
	return { lHandBlocks: lHandBlocks, rHandBlocks: rHandBlocks };
}

