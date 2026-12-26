/// <reference path="../../../definitions.d.ts" />
// @ts-check
// Throws orc lord at attackers who cast magic at him
// Dispells summoned creatures

const orcBrute_DispelSummonsDelay = 10;

/** @type { ( target: BaseObject, caster: Character, spellNum: number ) => number } */
function onSpellTarget( myTarget, pCaster, spellID )
{
	if( !ValidateObject( myTarget ) || !ValidateObject( pCaster ) || myTarget.dead || pCaster.dead )
		return false;

	var spell = Spells[spellID];
	if( spell && spell.aggressiveSpell )
	{
		// Check if an orc lord has been spawned already, and if it's still alive
		var orcLordsThrown = Number( myTarget.GetTempTag( "orcLordsThrown" )) || 0;
		var spawningOrcLord = myTarget.GetTempTag( "spawningOrcLord" );
		if( orcLordsThrown < 10 && !spawningOrcLord )
		{
			// Someone dares use magic against the orcish brute? Throw an Orc Lord!
			myTarget.SetTempTag( "spawningOrcLord", true );
			myTarget.SetTempTag( "orcLordTargSerial", ( pCaster.serial ).toString() );
			myTarget.StartTimer( 1000, 0, true );
		}
	}
	return false;
}

/** @type { ( tObject: BaseObject, timerId: number ) => void } */
function onTimer( timerObj, timerID )
{
	if( !ValidateObject( timerObj ))
		return;

	var targChar = CalcCharFromSer( parseInt( timerObj.GetTempTag( "orcLordTargSerial" )));
	var validTarget = !timerObj.dead && ValidateObject( targChar ) && !targChar.dead &&
		timerObj.worldnumber == targChar.worldnumber && timerObj.instanceID == targChar.instanceID &&
		timerObj.InRange( targChar, 10 ) && timerObj.CanSee( targChar );

	if( timerID == 0 && validTarget )
	{
		DoMovingEffect( timerObj.x, timerObj.y, timerObj.z + 5, targChar.x, targChar.y, targChar.z + 1, 0x25b0, 0x06, 0x00, true );
		timerObj.StartTimer( 500, 1, true );
		return;
	}
	else if( timerID == 1 && validTarget )
	{
		var nSpawned = SpawnNPC( "orclord", targChar.x, targChar.y, targChar.z, targChar.worldnumber, targChar.instanceID );
		if( ValidateObject( nSpawned ))
		{
			nSpawned.SetTempTag( "masterBruteSerial", ( timerObj.serial ).toString() );
			nSpawned.AddScriptTrigger( 3209 );
			var orcLordsThrown = Number( timerObj.GetTempTag( "orcLordsThrown" )) || 0;
			timerObj.SetTempTag( "orcLordsThrown", orcLordsThrown + 1 );
			nSpawned.InitiateCombat( targChar );
		}
	}

	// Clear the pending throw even if its target died, moved away, or the spawn failed.
	if( timerID == 0 || timerID == 1 )
	{
		timerObj.SetTempTag( "orcLordTargSerial", null );
		timerObj.SetTempTag( "spawningOrcLord", null );
	}
}

/** @type { ( pSliver: Character ) => boolean } */
function onAISliver( mNPC )
{
	if( !mNPC.atWar )
		return;

	var nextDispelTime = mNPC.GetTempTag( "nextDispel" );
	if( nextDispelTime < GetCurrentClock() || nextDispelTime > GetCurrentClock() + ( orcBrute_DispelSummonsDelay * 2000 ))
	{
		// Look for nearby summoned creatures
		AreaCharacterFunction( "LookForSummonedCreatures", mNPC, 5 );

		// Set a "timer" for when to next be allowed to use the dispel
		nextDispelTime = (( RandomNumber( orcBrute_DispelSummonsDelay, orcBrute_DispelSummonsDelay * 2 ) * 1000 ) + GetCurrentClock() );
		mNPC.SetTempTag( "nextDispel", nextDispelTime );
	}
}

function LookForSummonedCreatures( mNPC, targChar )
{
	if( !ValidateObject( targChar ) || mNPC == targChar || targChar.dead || !mNPC.CanSee( targChar ))
		return;

	if( targChar.npc && targChar.isDispellable )
	{
		DoStaticEffect( targChar.x, targChar.y, targChar.z, 0x372a, 0x9, 0x0a, false );
		targChar.SoundEffect( 0x0201, true );
		targChar.Delete();
	}
}
