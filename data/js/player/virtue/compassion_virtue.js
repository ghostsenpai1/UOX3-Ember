/// <reference path="../../definitions.d.ts" />
// @ts-check
//
// Compassion Virtue ability for UOX3
//
// Player resurrect:
//   - Seeker   -> resurrected at 20% max HP
//   - Follower -> resurrected at 40% max HP
//   - Knight   -> resurrected at 80% max HP
//
// Pet resurrect (bonded):
//   - Up to 20% of pet max HP from Veterinary / Animal Lore
//       (we approximate using internal skill values)
//   - Plus Compassion bonus:
//       Seeker:   +5%
//       Follower: +10%
//       Knight:   +20%
//   - Final HP bonus capped at 200 HP
//
// Young players cannot GAIN Compassion, but they CAN still
// use the HP bonus if you want (OSI does not block usage, only gain).
//
// This script expects the virtue helper at scriptID 8020, providing:
//   Virtue_GetLevel( pChar, virtueIndex )
//   Virtue_Award( pChar, virtueIndex, amount )
//   Virtue_Atrophy( pChar, virtueIndex, amount )
//   VirtueName.Compassion == 2
//
// Events used from other scripts:
//   TriggerEvent( 8026, "Compassion_OnPlayerResurrect", healer, target );
//   TriggerEvent( 8026, "Compassion_OnPetResurrect", healer, pet );
//   TriggerEvent( 8026, "Compassion_AwardEscort", pChar, isPrisonerQuest, isNewHavenEscort );
//

const VirtueName = { Compassion: 2 };
const VirtueLevel = { None: 0, Seeker: 1, Follower: 2, Knight: 3 };

const Compassion_WeeklyLoss = 500;
const Compassion_WeekMs = 7 * 24 * 60 * 60 * 1000;

function Compassion_CheckAtrophy( pChar )
{
	if( !ValidateObject( pChar ) || pChar.npc || !TriggerEvent( 8020, "Virtue_Enabled", 2 )) return;
	const now = Date.now();
	const last = Number( pChar.GetTag( "CompassionAtrophy" )) || 0;
	if( !last || last > now )
	{
		pChar.SetTag( "CompassionAtrophy", now.toString() );
		return;
	}
	const weeks = Math.floor(( now - last ) / Compassion_WeekMs );
	if( weeks > 0 )
	{
		TriggerEvent( 8020, "Virtue_Atrophy", pChar, 2, Math.min( 21000, weeks * Compassion_WeeklyLoss ));
		pChar.SetTag( "CompassionAtrophy", ( last + weeks * Compassion_WeekMs ).toString() );
	}
}

/** @type { ( pChar: Character ) => boolean } */
function Compassion_IsYoung( pChar )
{
	const youngPlayerSystem = GetServerSetting( "YoungPlayerSystem" );

	if( !ValidateObject( pChar ))
		return false;

	// If the Young system is disabled, just return false
	if( !youngPlayerSystem )
		return false;

	if( pChar.account && pChar.account.isYoung )
		return true;

	return false;
}

/** @type { ( pChar: Character ) => number } */
function Compassion_GetLevel( pChar )
{
	if( !ValidateObject( pChar ))
		return VirtueLevel.None;

	Compassion_CheckAtrophy( pChar );
	return TriggerEvent( 8020, "Virtue_GetLevel", pChar, VirtueName.Compassion ) | 0;
}

/** @type { ( healer: Character, target: Character ) => void } */
function Compassion_OnPlayerResurrect( healer, target )
{
	TriggerEvent( 8032, "AwardHealing", healer, target, 50 );
	if( !TriggerEvent( 8020, "Virtue_Enabled", 2 ) || !ValidateObject( healer ) || !ValidateObject( target ) || healer.npc || healer.serial == target.serial )
		return;

	// Must be a player resurrecting another player (or self)
	if( target.npc )
		return;

	var level = Compassion_GetLevel( healer );
	if( level <= VirtueLevel.None )
		return;

	// Determine HP percent based on level
	var percent = 0;
	if( level >= VirtueLevel.Knight )
		percent = 80;
	else if( level >= VirtueLevel.Follower )
		percent = 40;
	else if( level >= VirtueLevel.Seeker )
		percent = 20;

	if( percent <= 0 )
		return;

	var maxHP = target.maxhp | 0;
	if( maxHP <= 0 )
		return;

	var newHP = Math.floor( maxHP * percent / 100 );
	if( newHP < 1 )
		newHP = 1;
	if( newHP > maxHP )
		newHP = maxHP;

	// Set HP after Resurrect() has set them to base value
	target.health = Math.max( target.health, newHP );

	// Consume Compassion points for the healer
	// Compassion is maintained through periodic atrophy, not per-resurrection charges.
}

/** @type { ( healer: Character, pet: Character ) => void } */
function Compassion_OnPetResurrect( healer, pet )
{
	if( !TriggerEvent( 8020, "Virtue_Enabled", 2 ) || !ValidateObject( healer ) || !ValidateObject( pet ) || healer.npc )
		return;

	// Must be a pet, not a player
	if( !pet.npc )
		return;

	var level = Compassion_GetLevel( healer );
	if( level <= VirtueLevel.None ) return;

	// Base % from Veterinary + Animal Lore
	// Internal skills usually 0..1000 or 0..1200.
	var vetSkill  = healer.skills.veterinary | 0;
	var loreSkill = healer.skills.animallore | 0;

	// Clamp at 120.0 internally (1200)
	if( vetSkill > 1200 )  vetSkill = 1200;
	if( loreSkill > 1200 ) loreSkill = 1200;

	// 0..20% from combined Vet/Lore
	var basePercent = Math.floor((( vetSkill + loreSkill ) / 2400 ) * 20 );
	if( basePercent < 0 )
		basePercent = 0;
	if( basePercent > 20 )
		basePercent = 20;

	// Compassion bonus: Seeker 5, Follower 10, Knight 20
	var compBonus = 0;
	if( level >= VirtueLevel.Knight )
		compBonus = 20;
	else if( level >= VirtueLevel.Follower )
		compBonus = 10;
	else if( level >= VirtueLevel.Seeker )
		compBonus = 5;

	var totalPercent = basePercent + compBonus;

	if( totalPercent <= 0 )
		return;

	var maxHP = pet.maxhp | 0;
	if( maxHP <= 0 )
		return;

	// Calculate HP from percent, but cap at 200 HP total
	var hpFromPercent = Math.floor( maxHP * totalPercent / 100 );
	if( hpFromPercent < 1 )
		hpFromPercent = 1;
	if( hpFromPercent > 200 )
		hpFromPercent = 200;

	pet.health = Math.min( maxHP, Math.max( pet.health, hpFromPercent ));

	// No per-use virtue cost.
}

/** @type { ( pChar: Character ) => { canGain: boolean, reason: string } } */
function Compassion_CanGain( pChar )
{
	var result = { canGain: true, reason: "" };

	if( !ValidateObject( pChar ) || !TriggerEvent( 8020, "Virtue_Enabled", 2 ))
	{
		result.canGain = false;
		result.reason = "Invalid character.";
		return result;
	}

	var pSocket = pChar.socket;
	if( pSocket == null)
	{
		result.canGain = false;
		result.reason = "No socket.";
		return result;
	}

	Compassion_CheckAtrophy( pChar );

	// Young players cannot earn Compassion
	if( Compassion_IsYoung( pChar ))
	{
		result.canGain = false;
		result.reason = GetDictionaryEntry( 30138, pSocket.language ); // Young players cannot gain Compassion.
		return result;
	}

	var now = Date.now(); // ms
	if( now <= 0 )
	{
		result.canGain = false;
		result.reason = "Invalid server time.";
		return result;
	}

	// Parse tag
	var gainTag = pChar.GetTag( "compassion_gain" );
	var lastGainTime = 0;
	var dayStamp = 0;
	var gainsToday = 0;

	if( gainTag && typeof gainTag === "string" )
	{
		var parts = gainTag.split( "," );
		if( parts.length >= 3 )
		{
			lastGainTime = Number( parts[0] ) || 0;
			dayStamp     = Number( parts[1] ) || 0;
			gainsToday   = Number( parts[2] ) | 0;
		}
	}

	// Day stamp: convert ms to days
	var curDay = Math.floor( now / ( 24 * 60 * 60 * 1000 ));

	// If new day, reset counter
	if( curDay !== dayStamp )
	{
		gainsToday = 0;
		dayStamp = curDay;
	}

	// Max 5 gains per day
	if( gainsToday >= 5 )
	{
		result.canGain = false;
		result.reason = GetDictionaryEntry( 30139, pSocket.language );// You have already gained Compassion too many times today.
		return result;
	}

	// Require 5 minutes between gains
	var delayMs = 5 * 60 * 1000;
	if( lastGainTime && now < ( lastGainTime + delayMs ))
	{
		result.canGain = false;
		result.reason = GetDictionaryEntry( 30140, pSocket.language ); // You must wait a few minutes before gaining more Compassion.
		return result;
	}

	// All good
	result.canGain = true;
	result.reason = "";
	return result;
}

/** @type { ( pChar: Character, isPrisonerQuest: boolean, isNewHavenEscort: boolean ) => void } */
function Compassion_AwardEscort( pChar, isPrisonerQuest, isNewHavenEscort )
{
	if( !ValidateObject( pChar ))
		return;

	var pSocket = pChar.socket;
	if( pSocket == null )
		return;

	if( isNewHavenEscort )
		return; // no Compassion from New Haven escorts

	var can = Compassion_CanGain( pChar );
	if( !can.canGain )
	{
		return;
	}

	// Escort vs prisoner gain amounts
	var baseGain = 0;

	if( isPrisonerQuest )
	{
		// Prisoner quests give more
		baseGain = 1500;
	}
	else
	{
		// Town escort
		baseGain = 800;
	}

	// Actually award virtue
	var result = TriggerEvent( 8020, "Virtue_Award", pChar, VirtueName.Compassion, baseGain );

	if( result && result.success )
	{
		var msg = "";

		if( result.gainedPath )
			msg = GetDictionaryEntry( 30141, pSocket.language ); // You have gained a path in Compassion!
		else
			msg = GetDictionaryEntry( 30142, pSocket.language ); // You have gained in Compassion!

		pChar.SysMessage( msg );

		// Update gain tracking
		var now = Date.now();
		var gainTag = pChar.GetTag( "compassion_gain" );
		var lastGainTime = 0;
		var dayStamp = 0;
		var gainsToday = 0;

		if( gainTag && typeof gainTag === "string" )
		{
			var parts = gainTag.split( "," );
			if( parts.length >= 3 )
			{
				dayStamp   = Number( parts[1] ) || 0;
				gainsToday = Number( parts[2] ) | 0;
			}
		}

		// Recompute day stamp for now
		var curDay = Math.floor( now / ( 24 * 60 * 60 * 1000 ));
		if( curDay !== dayStamp )
		{
			dayStamp = curDay;
			gainsToday = 0;
		}

		gainsToday++;

		pChar.SetTag( "compassion_gain", now.toString() + "," + dayStamp.toString() + "," + gainsToday.toString() );
	}
}
