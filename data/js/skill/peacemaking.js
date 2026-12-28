/// <reference path="../definitions.d.ts" />
// @ts-check
function SkillRegistration()
{
	RegisterSkill( 9, true );	// Peacemaking
}

const useLoSCheckForPeacemaking = true;

/** @type { ( skillUse: BaseObject, skillUsed: number, objType: 0 | 1 ) => boolean } */
function onSkill( pUser, skillUsed, objType )
{
	var pSock = pUser.socket;
	if( pSock )
	{
		if( EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "aos" ))
		{
			pSock.CustomTarget( 0, "Select yourself for area peace, or a creature to calm." );
			return true;
		}
		var myInstrument = GetInstrument( pUser );
		if( ValidateObject( myInstrument ) )
		{
			if( pUser.CheckSkill( 29, 0, pUser.skillCaps.peacemaking ))
			{
				PlayInstrument( pSock, myInstrument, true );

				// TODO: At some point, base range of all bard abilities was 8, with increase of 1 tile per 15 points of skill in the ability
				AreaCharacterFunction( "PeaceMakeArea", pUser, 15 );
			}
			else
			{
				PlayInstrument( pSock, myInstrument, false );
				pSock.SysMessage( GetDictionaryEntry( 1441, pSock.language ) ); // You attempt to calm everyone, but fail.

				// Fetch skill-specific skill delay
				var skillDelay = Skills[9].skillDelay;
				pSock.SetTimer( Timer.SOCK_SKILLDELAY, skillDelay * 1000 ); // Full skill delay for failed used of skill
			}
		}
		else
		{
			pSock.SysMessage( GetDictionaryEntry( 1438, pSock.language ) ); // You do not have an instrument to play on!
		}
	}
	return true;
}

function GetInstrument( pUser )
{
	// Fetch last instrument player played (set in musicianship.js)
	var lastInstrument = CalcItemFromSer( parseInt( pUser.GetTempTag( "lastInstrument" )));
	if( ValidateObject( lastInstrument ))
	{
		if( ValidateObject( lastInstrument.container ))
		{
			// Instrument is in a container. This should only work if item is inside player pack somewhere
			var rootCont = FindRootContainer( lastInstrument, 0 );
			if( ValidateObject( rootCont ) && rootCont == pUser.pack )
			{
				// Found instrument in player's pack somewhere!
				return lastInstrument;
			}
		}
		else if( pUser.InRange( lastInstrument, 3 ))
		{
			// Player is within range of the instrument!
			return lastInstrument;
		}
	}

	return null;
}

function PlayInstrument( pSock, myInstrument, wellPlayed )
{
	var soundID;
	switch( myInstrument.id )
	{
		case 0x0E9C:	// Drum
			if( wellPlayed )
			{
				soundID = 0x0038;
			}
			else
			{
				soundID = 0x0039;
			}
			break;
		case 0x0E9D:	// Tambourine
		case 0x0E9E:
			if( wellPlayed )
			{
				soundID = 0x0052;
			}
			else
			{
				soundID = 0x0053;
			}
			break;
		case 0x0EB1:	// Standing Harp
			if( wellPlayed )
			{
				soundID = 0x0043;
			}
			else
			{
				soundID = 0x0044;
			}
			break;
		case 0x0EB2:	// Harp
			if( wellPlayed )
			{
				soundID = 0x0045;
			}
			else
			{
				soundID = 0x0046;
			}
			break;
		case 0x0EB3:	// Lute
		case 0x0EB4:
			if( wellPlayed )
			{
				soundID = 0x004C;
			}
			else
			{
				soundID = 0x004D;
			}
			break;
		case 0x2805:	//Bamboo Flute
		case 0x2807:
			if( wellPlayed )
			{
				soundID = 0x504;
			}
			else
			{
				soundID = 0x503;
			}
			break;
		default:
			return;
	}
	pSock.SoundEffect( soundID, true );
}

function PeaceMakeArea( pUser, targChar )
{
	if( pUser == targChar )
		return;

	if( useLoSCheckForPeacemaking && !pUser.CanSee( targChar ))
		return;

	var targSock = targChar.socket;

	// Fetch skill-specific skill delay
	var skillDelay = Skills[9].skillDelay;

	// TODO: At some point, musicianship skill started giving 1% success bonus per point of musicianship over 100.0
	// for attempts at Discordance, Targeted Peacemaking and Provocation

	if( pUser.CheckSkill( 9, targChar.skillToPeace, 1200 ))
	{
		if( targSock )
		{
			targSock.SysMessage( GetDictionaryEntry( 1440, targSock.language )); // You hear some lovely music, and forget about fighting.
		}
		targChar.setPeace = 60; // At some point this was set to 2-10 seconds only for creatures?

		// Half skill delay on successful use of peacemaking
		pUser.socket.SetTimer( Timer.SOCK_SKILLDELAY, ( skillDelay * 1000 ) / 2 );
		return true;
	}
}

function PeaceRange( bard ) { return 8 + Math.floor( bard.skills.peacemaking / 150 ); }

function onCallback0( socket, target )
{
	if( EraStringToNum( GetServerSetting( "CoreShardEra" )) < EraStringToNum( "aos" )) return;
	var bard = socket.currentChar;
	if( !ValidateObject( bard ) || bard.dead || !ValidateObject( target ) || !target.isChar || target.dead ||
		!bard.InRange( target, PeaceRange( bard )) || !bard.CanSee( target )) return;
	var instrument = GetInstrument( bard );
	if( !TriggerEvent( 136, "AosInstrumentInPack", bard, instrument ))
	{
		socket.SysMessage( "You need a musical instrument in your backpack." );
		return;
	}
	var area = target == bard;
	if( !area && ( !target.canAttack || !target.npc || !target.vulnerable || target.aitype == 4 || target.aitype == 17 ||
		target.skillToPeace >= 2000 || target.GetTag( "peaceImmune" ) || ValidateObject( target.owner ) ||
		( target.region && target.region.isSafeZone ) || ( bard.region && bard.region.isSafeZone ))) return;
	var difficulty = area ? 0 : TriggerEvent( 136, "AosBardDifficulty", bard, instrument, target, null, -100 );
	var success = TriggerEvent( 136, "AosCheckMusicianship", bard ) &&
		( area ? bard.CheckSkill( 9, 0, bard.skillCaps.peacemaking ) : bard.CheckSkill( 9, difficulty - 250, difficulty + 250 ));
	PlayInstrument( socket, instrument, success );
	TriggerEvent( 136, "UseAosInstrument", bard, instrument );
	if( !success ) { socket.SysMessage( GetDictionaryEntry( 1441, socket.language )); return; }
	if( area )
	{
		AreaCharacterFunction( "AosAreaPeace", bard, PeaceRange( bard ));
		return;
	}
	// Use Ember's existing damage-triggered peace break machinery, not a second combat system.
	target.brkPeaceChance = Math.min( 95, Math.max( 5, Math.floor(( difficulty + 250 - bard.skills.peacemaking ) / 10 )));
	var duration = Math.max( 10, Math.min( 120, Math.floor(( bard.skills.peacemaking - difficulty + 250 ) / 5 )));
	target.setPeace = duration;
	target.SetTempTag( "AosPeaceUntil", ( GetCurrentClock() + duration * 1000 ) | 0 );
	target.SetTempTag( "AosPeaceBard", bard.serial.toString() );
	target.StartTimer( 1000, 9, true );
	socket.SysMessage( "Your music calms the creature." );
}

function AosAreaPeace( bard, target )
{
	if( !ValidateObject( target ) || target == bard || target.dead || !target.vulnerable ||
		target.GetTag( "peaceImmune" ) || ( target.npc && target.skillToPeace >= 2000 ) || !bard.CanSee( target ) ) return false;
	if( !target.npc && bard.skills.peacemaking < 1000 ) return false;
	if( !TriggerEvent( 2507, "FacetRuleBardProvoke", bard, target )) return false;
	target.target = null;
	target.attacker = null;
	target.atWar = false;
	if( target.npc ) target.setPeace = RandomNumber( 2, 10 );
	if( target.socket ) target.socket.SysMessage( GetDictionaryEntry( 1440, target.socket.language ));
	return true;
}

function onTimer( target, timerID )
{
	if( timerID != 9 || !ValidateObject( target )) return;
	if( target.canAttack || (( Number( target.GetTempTag( "AosPeaceUntil" )) - GetCurrentClock() ) | 0 ) <= 0 )
	{
		target.SetTempTag( "AosPeaceBard", null );
		target.SetTempTag( "AosPeaceUntil", null );
		return;
	}
	var bard = CalcCharFromSer( Number( target.GetTempTag( "AosPeaceBard" )));
	if( !ValidateObject( bard ) || bard.dead || !bard.socket || bard.visible != 0 || target.dead ||
		!bard.InRange( target, PeaceRange( bard )) || !bard.CanSee( target ) ||
		EraStringToNum( GetServerSetting( "CoreShardEra" )) < EraStringToNum( "aos" ))
	{
		target.setPeace = 0;
		target.SetTempTag( "AosPeaceBard", null );
		target.SetTempTag( "AosPeaceUntil", null );
		return;
	}
	if( target.atWar || ValidateObject( target.target )) { target.SetTempTag( "AosPeaceBard", null ); return; }
	// A timer lease ends naturally; do not refresh the native peace duration.
	if( target.GetTempTag( "AosPeaceBard" )) target.StartTimer( 1000, 9, true );
}
