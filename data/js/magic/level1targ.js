/// <reference path="../definitions.d.ts" />
// @ts-check
function SpellRegistration()
{
	// Clumsy and Create Food retain their dedicated scripts. All other classic
	// Magery spells share this completely script-driven casting pipeline.
	for( var spellNum = 3; spellNum <= 64; ++spellNum )
	{
		RegisterSpell( spellNum, true );
	}
}

function SpellTimerCheck( mChar, mSock )
{
	if( mChar.GetTimer( Timer.SPELLTIME ) != 0 )
	{
		if( mChar.isCasting )
		{
			if( mSock )
			{
				mSock.SysMessage( GetDictionaryEntry( 762, mSock.language )); // You are already casting a spell.
			}
			return false;
		}
		else if( mChar.GetTimer( Timer.SPELLTIME ) > GetCurrentClock() )
		{
			if( mSock )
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
		mSock.SysMessage( GetDictionaryEntry( 704, mSock.language )); // You are in jail and cannot cast spells!
		mChar.SetTimer( Timer.SPELLTIME, 0 );
		mChar.isCasting = false;
		mChar.spellCast = -1;
		return false;
	}
	return true;
}

function SpellEnableCheck( mChar, mSock, mSpell )
{
	if( !mSpell.enabled )
	{
		if( mSock )
		{
			mSock.SysMessage( GetDictionaryEntry( 707, mSock.language )); // That spell is currently not enabled.
		}
		mChar.SetTimer( Timer.SPELLTIME, 0 );
		mChar.isCasting = false;
		mChar.spellCast = -1;
		return false;
	}
	return true;
}

function ItemInHandCheck( mChar, mSock, spellType )
{
	// The following loop checks to see if any item is currently equipped (if not a GM)
	if( mChar.commandlevel < GetCommandLevelVal( "CNS" ))
	{
		if( spellType != 2 )
		{
			var itemRHand = mChar.FindItemLayer( 0x01 );
			var itemLHand = mChar.FindItemLayer( 0x02 );
			var lHandBlocks = false;
			var rHandBlocks = false;

			// Evaluate blocking for left and right hand items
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
					mChar.SetTimer( Timer.SPELLTIME, 0 );
					mChar.isCasting = false;
					mChar.spellCast = -1;
				}
				return false;
			}
		}
	}
	return true;
}

/** @type { ( sock: Socket, tChar: Character, direct: boolean, SpellId: number ) => boolean } */
function onSpellCast( mSock, mChar, directCast, spellNum )
{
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

	var mSpell	= Spells[spellNum];
	var spellType = 0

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
		|| ( spellNum == 32 && !ourRegion.canRecall ) || ( spellNum == 22 && !ourRegion.canTeleport ))
	{
		if( mSock != null )
		{
			mSock.SysMessage( GetDictionaryEntry( 705, mSock.language )); // This is not allowed here.
		}
		mChar.SetTimer( Timer.SPELLTIME, 0 );
		mChar.isCasting = false;
		mChar.spellCast = -1;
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
			mChar.SetTimer( Timer.SPELLTIME, 0 );
			mChar.isCasting = false;
			mChar.spellCast = -1;
			return true;
		}

		if( !ourRegion.canCastAggressive )
		{
			if( mSock != null )
			{
				mSock.SysMessage( GetDictionaryEntry( 706, mSock.language )); // This is not allowed in town.
			}
			mChar.SetTimer( Timer.SPELLTIME, 0 );
			mChar.isCasting = false;
			mChar.spellCast = -1;
			return true;
		}
	}

	if( !SpellEnableCheck( mChar, mSock, mSpell ))
		return true;

	if(( spellNum == 32 || spellNum == 52 ) && ( mChar.criminal || mChar.hasStolen ))
	{
		if( mSock != null )
			mSock.SysMessage( GetDictionaryEntry( 9278, mSock.language ));
		mChar.SetTimer( Timer.SPELLTIME, 0 );
		mChar.isCasting = false;
		mChar.spellCast = -1;
		return true;
	}

	if( !ItemInHandCheck( mChar, mSock, spellType ))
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
			if( mSpell.mana > mChar.mana )
			{
				if( mSock != null )
				{
					mSock.SysMessage( GetDictionaryEntry( 696, mSock.language )); // You have insufficient mana to cast that spell.
				}
				mChar.SetTimer( Timer.SPELLTIME, 0 );
				mChar.isCasting = false;
				mChar.spellCast = -1;
				return true;
			}
			if( mSpell.stamina > mChar.stamina )
			{
				if( mSock != null )
				{
					mSock.SysMessage( GetDictionaryEntry( 697, mSock.language )); // You have insufficient stamina to cast that spell.
				}
				mChar.SetTimer( Timer.SPELLTIME, 0 );
				mChar.isCasting = false;
				mChar.spellCast = -1;
				return true;
			}
			if( mSpell.health >= mChar.health )
			{
				if( mSock != null )
				{
					mSock.SysMessage( GetDictionaryEntry( 698, mSock.language )); // You have insufficient health to cast that spell.
				}
				mChar.SetTimer( Timer.SPELLTIME, 0 );
				mChar.isCasting = false;
				mChar.spellCast = -1;
				return true;
			}
		}
	}

	mChar.nextAct = 75;		// why 75?

	var delay = mSpell.delay;
	if( spellType == 0 && mChar.commandlevel < GetCommandLevelVal( "CNS" )) // if they are a gm they don't have a delay :-)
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
		var tempString;
		if( mSpell.fieldSpell && mChar.skills.magery > 600 )
		{
			tempString = "Vas " + mSpell.mantra;
		}
		else
		{
			tempString = mSpell.mantra;
		}

		mChar.TextMessage( tempString );
	}

	mChar.isCasting = true;

	mChar.StartTimer( delay * 1000, spellNum, true );

	return true;
}

/** @type { ( tObject: BaseObject, timerId: number ) => void } */
function onTimer( mChar, timerID )
{
	mChar.isCasting = false;
	mChar.frozen 	= false;
	mChar.Refresh();

	var mSpell = Spells[timerID];
	var mSock = mChar.socket;
	if( mSock != null )
	{
		mChar.SetTimer( Timer.SPELLRECOVERYTIME, mSpell.recoveryDelay );
	}

	if( !mSpell.requireTarget )
	{
		SuccessfulSpellCast( mSock, mChar, null, timerID );
	}
	else if( mChar.npc )
	{
		var ourTarg = mChar.target;
		if( ValidateObject( ourTarg ))
		{
			SuccessfulSpellCast( null, mChar, ourTarg, timerID );
		}
	}
	else if( mSock != null )
	{
		var cursorType = 0;
		if( mSpell.aggressiveSpell )
		{
			cursorType = 1;
		}
		else if( timerID == 4 || timerID == 11 || timerID == 25 || timerID == 29 || timerID == 59 )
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
		mChar.SetTimer( Timer.SPELLTIME, 0 );
		mChar.isCasting = false;
		mChar.spellCast = -1;
		mChar.frozen = false;
		mChar.Refresh();
	}
}

/** @type { ( tChar: Character, SpellId: number ) => boolean } */
function SuccessfulSpellCast( mSock, mChar, ourTarg, spellID )
{

	if( mChar.isCasting )
		return;

	var spellNum	= mChar.spellCast;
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

	var mSpell	= Spells[spellNum];
	var spellType	= 0;
	var sourceChar	= mChar;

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

	if( mSpell.travelSpell && !IsValidTravelTarget( spellNum, ourTarg ))
	{
		if( mSock != null )
			mSock.SysMessage( GetDictionaryEntry( 710, mSock.language )); // That item is not a recall rune.
		return;
	}

	if( mSpell.travelSpell || spellNum == 22 )
	{
		var checkTravelRestrictions = true;
		var travelX = targX;
		var travelY = targY;
		var travelWorld = mChar.worldnumber;
		var travelInstance = mChar.instanceID;
		if(( spellNum == 32 || spellNum == 52 ) && ValidateObject( ourTarg ))
		{
			var travelDestination = ResolveTravelDestination( mChar, ourTarg );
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
			return;
	}

	// If player commandlevel is below GM-level, check for reagents
	if( mSock != null && mChar.commandlevel < GetCommandLevelVal( "CNS" ))
	{
		//Check for enough reagents
		// type == 0 -> SpellBook
		if( spellType == 0 && !TriggerEvent( 6004, "CheckReagents", mChar, mSpell))
		{
			mChar.SetTimer( Timer.SPELLTIME, 0 );
			mChar.isCasting = false;
			mChar.spellCast = -1;
			return;
		}
	}

	if( mSpell.requireTarget && !mSpell.requireLocation && !ValidateObject( ourTarg ))
	{
		if( mSock != null )
			mSock.SysMessage( GetDictionaryEntry( mSpell.requireChar ? 715 : 711, mSock.language ));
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
				mSock.SysMessage( GetDictionaryEntry( 718, mSock.language )); // You can't cast on an item that far away!
			return;
		}
		if( !ValidateObject( itemOwner ) && !mChar.CanSee( ourTarg ) && !mChar.isGM )
		{
			if( mSock != null )
				mSock.SysMessage( GetDictionaryEntry( 683, mSock.language )); // There seems to be something in the way.
			return;
		}
	}
	else if( ValidateObject( ourTarg ) && !mChar.InRange( ourTarg, maxSpellRange ))
	{
		if( mSock != null )
			mSock.SysMessage( GetDictionaryEntry( 712, mSock.language )); // You can't cast on someone that far away!
		return;
	}

	if( mSpell.requireLocation && Math.sqrt( Math.pow( mChar.x - targX, 2 ) + Math.pow( mChar.y - targY, 2 )) > maxSpellRange )
	{
		if( mSock != null )
			mSock.SysMessage( GetDictionaryEntry( 393, mSock.language ));
		return;
	}

	if( mSpell.requireLocation && !mChar.CanSee( targX, targY, targZ ) && !mChar.isGM )
	{
		if( mSock != null )
			mSock.SysMessage( GetDictionaryEntry( 717, mSock.language )); // That is not a valid location.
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
			if( ourTarg.magicReflect )
			{
				ourTarg.magicReflect = false;
				ourTarg.StaticEffect( 0x373A, 0, 15 );
				sourceChar 	= ourTarg;
				ourTarg		= mChar;
			}
		}
	}

	// Cut the casting requirement on scrolls
	var lowSkill, highSkill;
	if( spellType == 1 )
	{
		lowSkill	= mSpell.scrollLow;
		highSkill	= mSpell.scrollHigh;
	}
	else
	{
		lowSkill	= mSpell.lowSkill;
		highSkill	= mSpell.highSkill;
	}

	// Do skillcheck
	if(( mChar.commandlevel < GetCommandLevelVal( "CNS" )) && ( !mChar.CheckSkill( 25, lowSkill, highSkill )))
	{
		if( spellType == 0 )
		{
			TriggerEvent( 6004, "DeleteReagents", mChar, mSpell );
			mChar.SpellFail();
			mChar.SetTimer( Timer.SPELLTIME, 0 );
			mChar.isCasting = false;
			mChar.spellCast = -1;
			return;
		}
	}

	if( mChar.npc || spellType != 2 )
	{
		mChar.mana 		-= mSpell.mana;
		mChar.health 	-= mSpell.health;
		mChar.stamina	-= mSpell.stamina;
	}
	if( !mChar.npc && spellType == 0 )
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
		|| ( ourTarg.isItem && ( spellNum == 32 || spellNum == 45 || spellNum == 52 )))
	{
		sourceChar.SoundEffect( mSpell.soundEffect, true );
		sourceChar.SpellStaticEffect( mSpell );
	}

	// This is where the code actually executes ... all of this setup for a single line of code!

	DispatchSpell( spellNum, mSpell, sourceChar, ourTarg, mChar, targX, targY, targZ );
}

function SubtractMana( mChar, mana )
{
	if( mChar.noNeedMana )
		return;

	mChar.mana -= mana;
}

function SubtractStamina( mChar, stamina )
{
	if( mChar.noNeedMana )
		return;

	mChar.stamina -= stamina;
}

function SubtractHealth( mChar, health, mSpell )
{
	if( mChar.noNeedMana || mSpell.health == 0 )
		return;

	if( mSpell.health < 0 )
	{
		if( abs( mSpell.health * health ) > mChar.health )
		{
			mChar.health = 0;
		}
		else
		{
			mChar.health += ( mSpell.health * health );
		}
	}
	else
	{
		mChar.health -= health;
	}
}

function CalculateHitLoc( )
{
	var BODYPERCENT = 0;
	var ARMSPERCENT = 1;
	var HEADPERCENT = 2;
	var LEGSPERCENT = 3;
	var NECKPERCENT = 4;
	var OTHERPERCENT = 5;
	var TOTALTARGETSPOTS = 6;

	var LOCPERCENTAGES = new Array( 44, 14, 14, 14, 7, 7 );

	var hitLoc = RandomNumber( 0, 99 ); // Determine area of Body Hit
	for( var t = BODYPERCENT; t < TOTALTARGETSPOTS; ++t )
	{
		hitLoc -= LOCPERCENTAGES[t];
		if( hitLoc < 0 )
		{
			hitLoc = t + 1;
			break;
		}
	}
	return hitLoc;
}

function MagicDamage( p, amount, attacker, mSock, element )
{
	if( !ValidateObject( p ) || !ValidateObject( attacker ))
		return;

	if( p.dead || p.health <= 0 )	// extra condition check, to see if deathstuff hasn't been hit yet
		return;

	if( p.frozen && p.dexterity > 0 )
	{
		p.frozen = false;
		p.Refresh();
		if( mSock != null )
		{
			mSock.SysMessage( GetDictionaryEntry( 700, mSock.language )); // You are no longer frozen.
		}
	}

	if( p.vulnerable && p.region.canCastAggressive )
	{
		var hitLoc = CalculateHitLoc();
		var damage = ApplyDamageBonuses( element, attacker, p, 25, hitLoc, amount );
		damage = ApplyDefenseModifiers( element, attacker, p, 25, hitLoc, damage, true );

		if( damage <= 0 )
		{
			damage = 1;
		}

		// Double spell-damage against non-human NPCs
		if( p.npc && !p.isHuman )
		{
			damage *= 2;
		}

		DoTempEffect( 0, attacker, p, 28, damage, 0, 0 );
	}
}

function DispatchSpell( spellNum, mSpell, sourceChar, ourTarg, caster, targX, targY, targZ )
{
	var mMagery = caster.skills.magery;
	if( spellNum == 3 )	// Feeblemind
	{
		// Target Resist Check
		var spellResisted = TriggerEvent( 6000, "CheckResist", caster, ourTarg, mSpell.circle );

		//caster.TextMessage( "Casting feeblemind" );
		DoTempEffect( 0, sourceChar, ourTarg, 4, Math.round( mMagery / 100 ), 0, 0 );
	}
	else if( spellNum == 4 )	// Heal
	{
		if( caster.npc )
		{
			ourTarg = caster;
		}

		var baseHealing = Math.round( RandomNumber( mSpell.baseDmg / 2, mSpell.baseDmg ));

		var bonus = ( mMagery / 500 ) + ( mMagery / 100 );
		if( bonus != 0 )
		{
			var rAdd = baseHealing + bonus;
			ourTarg.health += rAdd;
		}
		else
		{
			ourTarg.health += baseHealing;
		}

		if( ourTarg.murderer )
		{
			caster.criminal = true;
		}
	}
	else if( spellNum == 5 )	// Magic arrow
	{
		var baseDamage = mSpell.baseDmg;

		// Take target's magic resistance into account
		var spellResisted = TriggerEvent( 6000, "CheckResist", caster, ourTarg, mSpell.circle );

		// Calculate final damage based on caster's eval int vs target's resistance, and whether spell was resisted
		baseDamage = TriggerEvent( 6001, "CalcFinalSpellDamage", caster, ourTarg, baseDamage, spellResisted )

		MagicDamage( ourTarg, baseDamage, caster, caster.socket, 5 );
	}
	else if( spellNum == 6 )	// Night Sight
	{
		DoTempEffect( 0, sourceChar, ourTarg, 2, 0, 0, 0 );
		if( ourTarg.murderer )
		{
			caster.criminal = true;
		}
	}
	else if( spellNum == 7 )	// Reactive Armor
	{
		DoTempEffect( 0, sourceChar, ourTarg, 15, Math.floor( mMagery / 100 ), 0, 0 );
	}
	else if( spellNum == 8 )	// Weaken
	{
		DoTempEffect( 0, sourceChar, ourTarg, 5, Math.floor( mMagery / 100 ), 0, 0 );
	}
	else if( spellNum == 9 )	// Agility
	{
		DoTempEffect( 0, sourceChar, ourTarg, 6, Math.floor( mMagery / 100 ), 0, 0 );
		FlagBeneficialCrime( caster, ourTarg );
	}
	else if( spellNum == 10 )	// Cunning
	{
		DoTempEffect( 0, sourceChar, ourTarg, 7, Math.floor( mMagery / 100 ), 0, 0 );
		FlagBeneficialCrime( caster, ourTarg );
	}
	else if( spellNum == 11 )	// Cure
	{
		ourTarg.SetPoisoned( 0, 0, caster );
		FlagBeneficialCrime( caster, ourTarg );
	}
	else if( spellNum == 12 )	// Harm
	{
		ApplyDelayedSpellDamage( caster, sourceChar, ourTarg, mSpell, 29 );
	}
	else if( spellNum == 13 || spellNum == 14 || spellNum == 19 || spellNum == 21 || spellNum == 23
		|| spellNum == 32 || spellNum == 34 || spellNum == 45 || spellNum == 52 )
	{
		DispatchItemSpell( spellNum, mSpell, caster, ourTarg );
	}
	else if( spellNum == 15 )	// Protection
	{
		DoTempEffect( 0, sourceChar, ourTarg, 21, Math.floor( mMagery / 10 ), 0, 0 );
		FlagBeneficialCrime( caster, ourTarg );
	}
	else if( spellNum == 16 )	// Strength
	{
		DoTempEffect( 0, sourceChar, ourTarg, 8, Math.floor( mMagery / 100 ), 0, 0 );
		FlagBeneficialCrime( caster, ourTarg );
	}
	else if( spellNum == 17 )	// Bless
	{
		var blessAmount = Math.floor( mMagery / 100 );
		DoTempEffect( 0, sourceChar, ourTarg, 11, blessAmount, blessAmount, blessAmount );
		FlagBeneficialCrime( caster, ourTarg );
	}
	else if( spellNum == 18 )	// Fireball
	{
		ApplyDelayedSpellDamage( caster, sourceChar, ourTarg, mSpell, 30 );
	}
	else if( spellNum == 20 )	// Poison
	{
		var poisonSkill = Math.floor(( caster.skills.magery + caster.skills.poisoning ) / 2 );
		var poisonLevel = 1;
		if( caster.InRange( ourTarg, 2 ))
		{
			if( poisonSkill >= 1000 )
				poisonLevel = RandomNumber( 1, 100 ) <= 5 ? 4 : 3;
			else if( poisonSkill > 701 )
				poisonLevel = 3;
			else if( poisonSkill > 301 )
				poisonLevel = 2;
		}
		if( TriggerEvent( 6000, "CheckResist", caster, ourTarg, 3 ) && poisonLevel > 1 )
			--poisonLevel;
		ourTarg.SetPoisoned( poisonLevel, GetPoisonDuration( poisonLevel ) * 1000, caster );
		if( WillResultInCriminal( caster, ourTarg ) && caster.commandlevel < GetCommandLevelVal( "CNS" ))
			caster.criminal = true;
	}
	else if( spellNum == 22 || spellNum == 24 || spellNum == 28 || spellNum == 33 || spellNum == 39
		|| spellNum == 40 || spellNum == 47 || spellNum == 48 || spellNum == 50 || spellNum == 58 )
	{
		DispatchLocationSpell( spellNum, mSpell, caster, ourTarg, targX, targY, targZ );
	}
	else if( spellNum == 25 || spellNum == 26 || spellNum == 46 || spellNum == 49 || spellNum == 54 || spellNum == 55 )
	{
		DispatchAreaSpell( spellNum, mSpell, caster, targX, targY, targZ );
	}
	else if( spellNum == 27 )	// Curse
	{
		var curseAmount = Math.floor( mMagery / 100 );
		DoTempEffect( 0, caster, ourTarg, 12, curseAmount, curseAmount, curseAmount );
	}
	else if( spellNum == 29 )	// Greater Heal
	{
		ourTarg.Heal( Math.floor( mMagery / 30 ) + RandomNumber( 0, Math.floor( mSpell.baseDmg / 2 )), caster );
		FlagBeneficialCrime( caster, ourTarg );
	}
	else if( spellNum == 30 )	// Lightning
	{
		ApplyDelayedSpellDamage( caster, sourceChar, ourTarg, mSpell, 31 );
	}
	else if( spellNum == 31 )	// Mana Drain
	{
		if( !TriggerEvent( 6000, "CheckResist", caster, ourTarg, 4 ))
			ourTarg.mana = Math.max( 0, ourTarg.mana - Math.floor( mMagery / 35 ));
	}
	else if( spellNum == 35 || spellNum == 36 || spellNum == 56 || spellNum == 57
		|| spellNum == 60 || spellNum == 61 || spellNum == 62 || spellNum == 63 || spellNum == 64 )
	{
		DispatchNoTargetSpell( spellNum, mSpell, caster );
	}
	else if( spellNum == 37 )	// Mind Blast
	{
		var targetTotal = Math.max( 1, ourTarg.intelligence + ourTarg.strength + ourTarg.dexterity );
		var casterTotal = Math.max( 1, caster.intelligence + caster.strength + caster.dexterity );
		var mindTarget = (( ourTarg.intelligence * 100 ) / targetTotal > ( caster.intelligence * 100 ) / casterTotal ) ? sourceChar : ourTarg;
		var mindDamage = GetFinalSpellDamage( caster, mindTarget, mSpell );
		mindDamage = Math.min( mindDamage, Math.round( mindTarget.maxhp * 0.6 ), Math.floor( mSpell.baseDmg * 1.2 ));
		DoTempEffect( 0, sourceChar, mindTarget, 32, mindDamage, 0, 0 );
	}
	else if( spellNum == 38 )	// Paralyze
	{
		if( !TriggerEvent( 6000, "CheckResist", caster, ourTarg, 7 ))
			DoTempEffect( 0, caster, ourTarg, 1, 0, 0, 0 );
	}
	else if( spellNum == 41 )	// Dispel
	{
		DispelCharacter( caster, ourTarg );
	}
	else if( spellNum == 42 )	// Energy Bolt
	{
		ApplyDelayedSpellDamage( caster, sourceChar, ourTarg, mSpell, 33 );
	}
	else if( spellNum == 43 )	// Explosion
	{
		ApplyDelayedSpellDamage( caster, sourceChar, ourTarg, mSpell, 27 );
	}
	else if( spellNum == 44 )	// Invisibility
	{
		ourTarg.SetInvisible( 2, GetServerSetting( "InvisibilityTimer" ) * 1000 );
		if( !ourTarg.npc )
			ourTarg.InvalidateAttacker();
		FlagBeneficialCrime( caster, ourTarg );
	}
	else if( spellNum == 51 )	// Flamestrike
	{
		ApplyDelayedSpellDamage( caster, caster, ourTarg, mSpell, 35 );
	}
	else if( spellNum == 53 )	// Mana Vampire
	{
		if( !TriggerEvent( 6000, "CheckResist", caster, ourTarg, 7 ))
		{
			var stolenMana = Math.min( 40, ourTarg.mana );
			ourTarg.mana -= stolenMana;
			caster.mana += stolenMana;
		}
	}
	else if( spellNum == 59 )	// Resurrection
	{
		if( ourTarg.dead )
			ourTarg.Resurrect();
	}
}

function FlagBeneficialCrime( caster, target )
{
	if( ValidateObject( target ) && target.murderer )
		caster.criminal = true;
}

function GetFinalSpellDamage( caster, target, mSpell )
{
	var resisted = TriggerEvent( 6000, "CheckResist", caster, target, mSpell.circle );
	return TriggerEvent( 6001, "CalcFinalSpellDamage", caster, target, mSpell.baseDmg, resisted );
}

function ApplyDelayedSpellDamage( caster, sourceChar, target, mSpell, effectId )
{
	DoTempEffect( 0, sourceChar, target, effectId, GetFinalSpellDamage( caster, target, mSpell ), 0, 0 );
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

function DispatchItemSpell( spellNum, mSpell, caster, target )
{
	var sock = caster.socket;
	if( !ValidateObject( target ) || !target.isItem )
		return;

	if( spellNum == 13 ) // Magic Trap
	{
		if( target.isContType && target.id != 0x0e75 )
		{
			target.SetMoreVar( "morez", 1, 1 );
			target.SetMoreVar( "morez", 2, Math.floor( caster.skills.magery / 200 ));
			target.SetMoreVar( "morez", 3, Math.floor( caster.skills.magery / 100 ));
			caster.SoundEffect( mSpell.soundEffect, true );
			target.StaticEffect( 0x376a, 0, 0x20 );
		}
		else if( sock )
			sock.SysMessage( GetDictionaryEntry( 663, sock.language ));
	}
	else if( spellNum == 14 ) // Magic Untrap
	{
		if( target.isContType && target.GetMoreVar( "morez", 1 ) == 1 )
		{
			if( RandomNumber( 1, 100 ) <= 50 + Math.floor( caster.skills.magery / 10 ) - target.GetMoreVar( "morez", 3 ))
			{
				target.SetMoreVar( "morez", 1, 0 );
				caster.SoundEffect( mSpell.soundEffect, true );
				target.StaticEffect( 0x373a, 0, 0x0f );
				if( sock ) sock.SysMessage( GetDictionaryEntry( 664, sock.language ));
			}
			else if( sock ) sock.SysMessage( GetDictionaryEntry( 665, sock.language ));
		}
		else if( sock ) sock.SysMessage( GetDictionaryEntry( target.isContType ? 667 : 668, sock.language ));
	}
	else if( spellNum == 19 ) // Magic Lock
	{
		if(( target.type == 1 || target.type == 12 || target.type == 63 ) && target.id != 0x0e75 && !ValidateObject( target.multi ))
		{
			target.type = target.type == 1 ? 8 : ( target.type == 12 ? 13 : 64 );
			target.SetMoreVar( "morey", 2, 1 );
			target.SetMoreVar( "morey", 3, Math.floor( caster.skills.magery / 20 ));
			target.SetMoreVar( "morey", 4, Math.floor( caster.skills.magery / 10 ));
			DoTempEffect( 1, caster, target, 50, Math.floor( caster.skills.magery / 100 ) + Math.floor( caster.skills.magery / 25 ), 0, 0 );
			caster.SoundEffect( mSpell.soundEffect, true );
			target.StaticEffect( 0x373a, 0, 0x0f );
			target.Refresh();
		}
		else if( sock ) sock.SysMessage( GetDictionaryEntry( 669, sock.language ));
	}
	else if( spellNum == 21 ) // Telekinesis
	{
		if( target.isContType && target.GetMoreVar( "morez", 1 ) == 1 )
		{
			TriggerMagicTrap( caster, target );
		}
		else if( sock ) sock.SysMessage( GetDictionaryEntry( target.isContType ? 667 : 668, sock.language ));
	}
	else if( spellNum == 23 ) // Unlock
	{
		if( target.divinelock )
		{
			if( sock ) sock.SysMessage( GetDictionaryEntry( 673, sock.language ));
			return;
		}

		var unlockType = target.type == 8 ? 1 : ( target.type == 13 ? 12 : ( target.type == 64 ? 63 : -1 ));
		if( unlockType != -1 )
		{
			if( target.morey > 0 && target.GetMoreVar( "morey", 2 ) == 0 )
			{
				if( sock ) sock.SysMessage( GetDictionaryEntry( 9102, sock.language ));
				return;
			}
			var minSkill = target.GetMoreVar( "morey", 3 ) * 10;
			var maxSkill = target.GetMoreVar( "morey", 4 ) * 10;
			if( caster.CheckSkill( 25, minSkill, maxSkill > 0 ? maxSkill : caster.skillCaps.magery ))
			{
				target.type = unlockType;
				target.Refresh();
				caster.SoundEffect( mSpell.soundEffect, true );
				target.StaticEffect( 0x376a, 0, 0x20 );
				if( sock ) sock.SysMessage( GetDictionaryEntry( unlockType == 1 ? 674 : 675, sock.language ));
			}
			else if( sock ) sock.SysMessage( GetDictionaryEntry( 6092, sock.language ));
		}
		else if( sock && target.type == 12 ) sock.SysMessage( GetDictionaryEntry( 937, sock.language ));
		else if( sock && target.isContType ) sock.SysMessage( GetDictionaryEntry( 676, sock.language ));
		else if( sock ) sock.SysMessage( GetDictionaryEntry( 678, sock.language ));
	}
	else if( spellNum == 32 )
	{
		RecallFromItem( caster, target );
	}
	else if( spellNum == 34 )
	{
		if( target.decayable && target.isDispellable )
		{
			caster.SoundEffect( 0x0201, true );
			target.Delete();
		}
	}
	else if( spellNum == 45 )
	{
		MarkRune( caster, target );
	}
	else if( spellNum == 52 )
	{
		GateFromItem( caster, target );
	}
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
			return { x: keyedBoat.x + 1, y: keyedBoat.y, z: keyedBoat.z + 3,
				world: keyedBoat.worldnumber, instance: keyedBoat.instanceID };
		return null;
	}

	var multiSerial = target.GetTag( "multiSerial" );
	if( multiSerial )
	{
		var markedBoat = CalcMultiFromSer( parseInt( multiSerial, 10 ));
		if( ValidateObject( markedBoat ) && markedBoat.IsBoat() )
			return { x: markedBoat.x + 1, y: markedBoat.y, z: markedBoat.z + 3,
				world: markedBoat.worldnumber, instance: markedBoat.instanceID };
		return null;
	}

	if( target.morex == 0 && target.morey == 0 )
		return null;
	return { x: target.morex, y: target.morey, z: target.morez,
		world: target.more, instance: target.more0 };
}

function IsOverloadedForTravel( caster )
{
	return caster.weight / 100 > caster.weightMax && !GetServerSetting( "TravelSpellsWhileOverweight" )
		&& !caster.isGM && !caster.isCounselor;
}

function CanTravelToDestination( caster, destination, gateTravel )
{
	var sock = caster.socket;
	if( destination.world != caster.worldnumber && !GetServerSetting( "TravelSpellsBetweenWorlds" ))
	{
		if( sock ) sock.SysMessage( GetDictionaryEntry( 2061, sock.language ));
		return false;
	}
	if( destination.world == 0 && caster.worldnumber != 0 && GetServerSetting( "YoungPlayerSystem" )
		&& caster.account.isYoung )
	{
		if( sock ) sock.SysMessage( GetDictionaryEntry( 18733, sock.language ));
		return false;
	}
	if( TriggerEvent( 6002, "CheckTravelRestrictions", caster, gateTravel ? 52 : 32,
		destination.x, destination.y, destination.world, destination.instance ))
		return false;
	return true;
}

function RecallFromItem( caster, target )
{
	var sock = caster.socket;
	if( IsOverloadedForTravel( caster ))
	{
		if( sock )
		{
			sock.SysMessage( GetDictionaryEntry( 680, sock.language ));
			sock.SysMessage( GetDictionaryEntry( 681, sock.language ));
		}
		return;
	}
	var destination = ResolveTravelDestination( caster, target );
	if( destination == null )
	{
		if( sock ) sock.SysMessage( GetDictionaryEntry( target.GetTag( "multiSerial" ) ? 2062 : ( target.type == 7 ? 2065 : 679 ), sock.language ));
		return;
	}
	if( destination.instance != caster.instanceID && ( target.type == 7 || target.GetTag( "multiSerial" )))
	{
		if( sock ) sock.SysMessage( GetDictionaryEntry( 2063, sock.language ));
		return;
	}
	if( !CanTravelToDestination( caster, destination, false ))
		return;
	TriggerEvent( 6003, "TeleportHelper", caster, destination.x, destination.y, destination.z,
		destination.world, destination.instance, true );
	if( sock ) sock.SysMessage( GetDictionaryEntry( 682, sock.language ));
}

function GateFromItem( caster, target )
{
	var sock = caster.socket;
	if( IsOverloadedForTravel( caster ))
	{
		if( sock )
		{
			sock.SysMessage( GetDictionaryEntry( 680, sock.language ));
			sock.SysMessage( GetDictionaryEntry( 681, sock.language ));
		}
		return;
	}
	var destination = ResolveTravelDestination( caster, target );
	if( destination == null )
	{
		if( sock ) sock.SysMessage( GetDictionaryEntry( target.GetTag( "multiSerial" ) ? 2062 : 679, sock.language ));
		return;
	}
	if( destination.instance != caster.instanceID && ( target.type == 7 || target.GetTag( "multiSerial" )))
	{
		if( sock ) sock.SysMessage( GetDictionaryEntry( 2064, sock.language ));
		return;
	}
	if( !CanTravelToDestination( caster, destination, true ))
		return;
	caster.Gate( destination.x, destination.y, destination.z, destination.world, destination.instance );
}

function MarkRune( caster, target )
{
	var sock = caster.socket;
	var language = sock ? sock.language : 0;
	if( target.isLockedDown )
	{
		if( sock ) sock.SysMessage( GetDictionaryEntry( 774, sock.language ));
		return;
	}
	if( target.type == 49 )
	{
		if( sock ) sock.SysMessage( GetDictionaryEntry( 710, sock.language ));
		return;
	}

	var casterMulti = caster.multi;
	if( ValidateObject( casterMulti ))
	{
		if( !casterMulti.IsOnOwnerList( caster ))
		{
			if( sock ) sock.SysMessage( GetDictionaryEntry( 9034, sock.language ));
			return;
		}
		if( !GetServerSetting( "MarkRunesInMultis" ))
		{
			if( sock ) sock.SysMessage( GetDictionaryEntry( 9035, sock.language ));
			return;
		}
		target.SetTag( "multiSerial", String( casterMulti.serial ));
		target.name = GetDictionaryEntry( 684, language ).replace( /%s/gi, casterMulti.name );
	}
	else
	{
		target.morex = caster.x;
		target.morey = caster.y;
		target.morez = caster.z;
		target.more = caster.worldnumber;
		target.more0 = caster.instanceID;
		target.name = caster.region.name
			? GetDictionaryEntry( 684, language ).replace( /%s/gi, caster.region.name )
			: GetDictionaryEntry( 685, language );
		target.id = 0x1f14;
	}
	if( sock ) sock.SysMessage( GetDictionaryEntry( 686, sock.language ));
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
		if( TriggerEvent( 6000, "CheckResist", null, caster, 4 ))
			trapDamage = Math.floor( trapDamage / 2 );
		caster.Damage( Math.max( 1, trapDamage ), 5 );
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
		return false;

	var trapDamage = Math.max( 1, gMagicTrapItem.GetMoreVar( "morez", 2 ));
	if( TriggerEvent( 6000, "CheckResist", null, target, 4 ))
		trapDamage = Math.floor( trapDamage / 2 );
	target.Damage( Math.max( 1, trapDamage ), 5, gMagicTrapCaster, false );
	if( target.visible == 1 || target.visible == 2 )
	{
		target.visible = 0;
		target.Refresh();
	}
	return true;
}

function DispatchLocationSpell( spellNum, mSpell, caster, target, x, y, z )
{
	if( spellNum == 22 ) // Teleport
	{
		TeleportToLocation( caster, mSpell, x, y, z );
	}
	else if( spellNum == 24 )
	{
		CreateMagicField( caster, mSpell, 0x0080, x, y, z );
	}
	else if( spellNum == 28 )
	{
		CreateMagicField( caster, mSpell, 0x398c, x, y, z );
	}
	else if( spellNum == 33 )
	{
		SummonMagicCreature( caster, "bladespirit-summon", x, y, z, false, target );
	}
	else if( spellNum == 34 )
	{
		if( ValidateObject( target ) && target.isItem && target.decayable && target.isDispellable )
			target.Delete();
	}
	else if( spellNum == 39 )
	{
		CreateMagicField( caster, mSpell, 0x3915, x, y, z );
	}
	else if( spellNum == 40 )
	{
		if( caster.skills.magery > 380 )
		{
			var randomSummon = SpawnNPC( "10000", x, y, z, caster.worldnumber, caster.instanceID, true );
			FinishSummon( caster, randomSummon, true, true, Spells[40], null );
		}
	}
	else if( spellNum == 47 )
	{
		CreateMagicField( caster, mSpell, 0x3967, x, y, z );
	}
	else if( spellNum == 48 )
	{
		gAreaSpellNum = 48;
		gAreaCaster = caster;
		gAreaCenterX = x;
		gAreaCenterY = y;
		gAreaCenterZ = z;
		gAreaRange = Math.max( 5, Math.floor(((( caster.skills.magery - 261 ) * 15 ) / 739 ) + 5 ));
		AreaCharacterFunction( "RevealAreaTarget", caster, Math.max( 20, gAreaRange ), caster.socket );
	}
	else if( spellNum == 50 )
	{
		CreateMagicField( caster, mSpell, 0x3946, x, y, z );
	}
	else if( spellNum == 58 && caster.skills.magery > 800 )
	{
		SummonMagicCreature( caster, "energyvortex-summon", x, y, z, false, target );
	}
}

function TeleportToLocation( caster, mSpell, x, y, z )
{
	var sock = caster.socket;
	var destinationMulti = FindMulti( x, y, z, caster.worldnumber, caster.instanceID );
	if( ValidateObject( destinationMulti ) && destinationMulti.owner != caster && !caster.npc )
	{
		if( sock ) sock.SysMessage( GetDictionaryEntry( 670, sock.language ));
		return;
	}
	if( sock )
	{
		var tileId = sock.GetWord( 17 );
		if( CheckTileFlag( tileId, 7 )) // TF_WET
		{
			sock.SysMessage( GetDictionaryEntry( 671, sock.language ));
			return;
		}
		if( CheckTileFlag( tileId, 28 )) // TF_ROOF
		{
			sock.SysMessage( GetDictionaryEntry( 672, sock.language ));
			return;
		}
	}
	if( caster.weight / 100 > caster.weightMax )
	{
		if( caster.mana < 20 )
		{
			if( sock ) sock.SysMessage( GetDictionaryEntry( 1386, sock.language ));
			return;
		}
		caster.mana -= 20;
	}
	caster.StaticEffect( 0x372a, 0x09, 0x06 );
	TriggerEvent( 6003, "TeleportHelper", caster, x, y, z, caster.worldnumber, caster.instanceID, false );
	caster.SpellStaticEffect( mSpell );
}

function CreateMagicField( caster, mSpell, baseId, x, y, z )
{
	var dir = caster.DirectionTo( x, y );
	var fieldDir = 0;
	if( dir == 2 || dir == 6 )
		fieldDir = 1;
	else if( dir == 1 || dir == 3 || dir == 5 || dir == 7 )
		fieldDir = ( caster.direction == 0 || caster.direction == 4 ) ? 0 : 1;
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
		fieldItem.morex = mSpell.name == "Poison Field"
			? Math.floor(( caster.skills.magery + caster.skills.poisoning ) / 2 ) : caster.skills.magery;
		fieldItem.morey = caster.serial;
		fieldItem.movable = 2;
		fieldItem.shouldSave = false;
		fieldItem.dir = 29;
		fieldItem.StaticEffect( 0x376a, 0, mSpell.id == 47 ? 0x10 : 0x20 );
	}
}

function DispatchNoTargetSpell( spellNum, mSpell, caster )
{
	var sock = caster.socket;
	if( spellNum == 35 ) // Incognito
	{
		if( caster.isIncognito || caster.isPolymorphed || caster.isDisguised || caster.id == 0x00b8 || caster.id == 0x00b7 )
		{
			if( sock ) sock.SysMessage( GetDictionaryEntry( caster.isIncognito ? 1636
				: ( caster.isPolymorphed ? 1674 : ( caster.isDisguised ? 9232 : 1672 )), sock.language ));
			return;
		}
		caster.orgID = caster.id;
		caster.origName = caster.name;
		var gender = RandomNumber( 0, 3 );
		caster.id = [0x0190, 0x0191, 0x025d, 0x025e][gender];
		caster.SetRandomName( String( gender + 1 ));
		var hairColour = RandomNumber( 0x044e, 0x047d );
		var hair = caster.FindItemLayer( 0x0b );
		if( ValidateObject( hair ))
		{
			caster.hairColour = hair.colour;
			caster.hairStyle = hair.id;
			var hairStyle = RandomNumber( 0, 9 );
			hair.id = hairStyle <= 2 ? 0x203b + hairStyle : 0x2044 + hairStyle - 3;
			hair.colour = hairColour;
		}
		var beard = caster.FindItemLayer( 0x10 );
		if( ValidateObject( beard ))
		{
			caster.beardColour = beard.colour;
			caster.beardStyle = beard.id;
			if( gender == 0 || gender == 2 )
			{
				var beardStyle = RandomNumber( 0, 6 );
				beard.id = beardStyle <= 3 ? 0x203e + beardStyle : 0x204b + beardStyle - 4;
				beard.colour = hairColour;
			}
			else
			{
				beard.visible = 3;
			}
		}
		caster.isIncognito = true;
		caster.Refresh();
		DoTempEffect( 0, caster, caster, 19, 0, 0, 0 );
	}
	else if( spellNum == 36 )
	{
		caster.magicReflect = true;
	}
	else if( spellNum == 56 )
	{
		if( caster.isPolymorphed || caster.isIncognito || caster.isDisguised || caster.id == 0x00b8 || caster.id == 0x00b7 )
		{
			if( sock ) sock.SysMessage( GetDictionaryEntry( caster.isPolymorphed ? 1637
				: ( caster.isIncognito ? 1673 : ( caster.isDisguised ? 9233 : 1671 )), sock.language ));
			return;
		}
		if( sock ) sock.SendAddMenu( 8192 );
	}
	else if( spellNum == 57 )
	{
		DispatchAreaSpell( 57, mSpell, caster, caster.x, caster.y, caster.z );
	}
	else if( caster.skills.magery > 800 )
	{
		var summonSections = {
			60: "airele-summon",
			61: "daemon-summon",
			62: "earthele-summon",
			63: "firele-summon",
			64: "waterele-summon"
		};
		SummonMagicCreature( caster, summonSections[spellNum], caster.x + 1, caster.y + 1, caster.z, true, null );
	}
}

function SummonMagicCreature( caster, section, x, y, z, owned, attackTarget )
{
	if( !section )
		return;
	if( DoesDynamicBlock( x, y, z, caster.worldnumber, caster.instanceID, false, false, false, false )
		|| DoesStaticBlock( x, y, z, caster.worldnumber, false ) || DoesMapBlock( x, y, z, caster.worldnumber, false, false, false, false ))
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
		if( caster.socket ) caster.socket.SysMessage( GetDictionaryEntry( 694, caster.socket.language ));
		return;
	}
	var maxControlSlots = GetServerSetting( "MaxControlSlots" );
	var maxFollowers = GetServerSetting( "MaxFollowers" );
	if(( maxControlSlots > 0 && caster.controlSlotsUsed + summoned.controlSlots > maxControlSlots )
		|| ( maxControlSlots == 0 && maxFollowers > 0 && caster.GetFollowerList().length >= maxFollowers ))
	{
		summoned.Delete();
		if( caster.socket )
			caster.socket.SysMessage( GetDictionaryEntry( maxControlSlots > 0 ? 2390 : 2346, caster.socket.language ));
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
		summoned.InitiateCombat( attackTarget );
	if( followOwner && caster.socket )
		caster.socket.SysMessage( GetDictionaryEntry( 695, caster.socket.language ));
}

var gAreaSpellNum = 0;
var gAreaCaster = null;
var gAreaSpell = null;
var gAreaCenterX = 0;
var gAreaCenterY = 0;
var gAreaCenterZ = 0;
var gAreaRange = 1;
var gAreaTargetCount = 1;

function DispatchAreaSpell( spellNum, mSpell, caster, x, y, z )
{
	gAreaSpellNum = spellNum;
	gAreaCaster = caster;
	gAreaSpell = mSpell;
	gAreaCenterX = x;
	gAreaCenterY = y;
	gAreaCenterZ = z;
	gAreaRange = Math.max( Math.floor( caster.skills.magery / 130 ), 1 );
	gAreaTargetCount = AreaCharacterFunction( "CountAreaSpellTarget", caster, 18, caster.socket );
	if( gAreaTargetCount < 1 )
		gAreaTargetCount = 1;
	AreaCharacterFunction( "ApplyAreaSpellTarget", caster, 18, caster.socket );
}

function IsInsideAreaSpell( target )
{
	return ValidateObject( target ) && target.instanceID == gAreaCaster.instanceID
		&& ( target.npc || target.online )
		&& Math.abs( target.x - gAreaCenterX ) <= gAreaRange
		&& Math.abs( target.y - gAreaCenterY ) <= gAreaRange
		&& target.z >= gAreaCenterZ && target.z <= gAreaCenterZ + 3
		&& ( target == gAreaCaster || gAreaCaster.isGM || gAreaCaster.CanSee( target ));
}

function CountAreaSpellTarget( source, target )
{
	return IsInsideAreaSpell( target );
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
		DoTempEffect( 0, gAreaCaster, target, 21, Math.floor( gAreaCaster.skills.magery / 10 ), 0, 0 );
	}
	else if( gAreaSpellNum == 46 )
	{
		if( !CanAffectAreaTarget( target )) return false;
		if( target.npc ) gAreaCaster.InitiateCombat( target );
		var curseAmount = TriggerEvent( 6000, "CheckResist", gAreaCaster, target, 6 )
			? Math.floor( gAreaCaster.skills.magery / 200 ) : Math.floor( gAreaCaster.skills.magery / 75 );
		target.StaticEffect( 0x374a, 0, 15 );
		target.SoundEffect( 0x01fc, true );
		DoTempEffect( 0, gAreaCaster, target, 12, curseAmount, curseAmount, curseAmount );
	}
	else if( gAreaSpellNum == 49 || gAreaSpellNum == 55 )
	{
		if( !CanAffectAreaTarget( target )) return false;
		if( target.npc ) target.InitiateCombat( gAreaCaster );
		var damage = GetFinalSpellDamage( gAreaCaster, target, gAreaSpell );
		if( gAreaTargetCount > 1 ) damage = Math.floor(( damage * 2 ) / gAreaTargetCount );
		DoTempEffect( 0, gAreaCaster, target, gAreaSpellNum == 49 ? 34 : 36, damage, 0, 0 );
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
			gAreaCaster.criminal = true;
		var quakeDamage = GetFinalSpellDamage( gAreaCaster, target, gAreaSpell );
		quakeDamage += 7 - Math.min( Math.abs( target.x - gAreaCaster.x ), Math.abs( target.y - gAreaCaster.y ));
		target.Damage( Math.max( 1, quakeDamage ), 6, gAreaCaster, true );
		target.stamina = Math.max( 0, target.stamina - RandomNumber( 5, 14 ));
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
			targetResist = Math.max( targetResist, target.owner.skills.magicresistance + target.race.magicResistance * 10 );
		var chance = Math.max( 950, Math.ceil(( 500 - ( targetResist - caster.skills.magery )) / 1.5 ));
		if( chance > RandomNumber( 1, 1000 ))
		{
			target.StaticEffect( 0x372a, 0x09, 0x06 );
			target.Delete();
		}
		else if( caster.socket )
			caster.socket.SysMessage( GetDictionaryEntry( 2761, caster.socket.language ));
	}
	else
	{
		target.Kill();
	}
}

// Function to check if an equipped item allows casting
function isSpellCastingAllowed( item ) 
{
	return item != null && ( item.type == 9 || item.type == 119 ); // Assuming type 9 is spellbook, and type 119 is spell channeling item
}

// Function to handle items
function AutoUnequipAttempt( itemLHand, itemRHand, mChar )
{
	const autoUnequip = GetServerSetting( "AutoUnequippedCasting" );
	var lHandBlocks = false; // Default to false
	var rHandBlocks = false; // Default to false
	if( itemLHand != null && !isSpellCastingAllowed( itemLHand ))
	{
		if( autoUnequip && mChar.pack.totalItemCount < mChar.pack.maxItems )
		{
			itemLHand.container = mChar.pack;
		}
		else 
		{
			lHandBlocks = true; // Set to true if item is blocking
		}
	}

	if( itemRHand != null && !isSpellCastingAllowed( itemRHand ))
	{
		if( autoUnequip && mChar.pack.totalItemCount < mChar.pack.maxItems )
		{
			itemRHand.container = mChar.pack;
		}
		else
		{
			rHandBlocks = true; // Set to true if item is blocking
		}
	}
	return { lHandBlocks: lHandBlocks, rHandBlocks: rHandBlocks };
}
