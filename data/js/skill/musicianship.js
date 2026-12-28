/// <reference path="../definitions.d.ts" />
// @ts-check
/** @type { ( user: Character, iUsing: Item ) => boolean } */
function onUseChecked( pUser, iUsed )
{
	var aos = EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "aos" );
	if( aos && !AosInstrumentInPack( pUser, iUsed )) return false;
	var wellPlayed = aos ? AosCheckMusicianship( pUser ) : pUser.CheckSkill( 29, 0, pUser.skillCaps.musicianship );
	var soundID = -1;
	switch( iUsed.id )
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
			return false;
	}
	if( soundID != -1 )
	{
		pUser.SoundEffect( soundID, true );

		// Store last instrument used for use in other barding skills
		pUser.SetTempTag( "lastInstrument", iUsed.serial.toString() );
		if( aos ) UseAosInstrument( pUser, iUsed );
	}
	return false;
}


function AosInstrumentInPack( bard, instrument )
{
	return ValidateObject( bard ) && ValidateObject( instrument ) && ValidateObject( bard.pack ) &&
		[0x0E9C, 0x0E9D, 0x0E9E, 0x0EB1, 0x0EB2, 0x0EB3, 0x0EB4, 0x2805, 0x2807].indexOf( instrument.id ) != -1 &&
		FindRootContainer( instrument, 0 ) == bard.pack;
}

function UseAosInstrument( bard, instrument )
{
	if( !AosInstrumentInPack( bard, instrument )) return false;
	var remaining = Number( instrument.GetTag( "AosInstrumentUses" ));
	if( remaining <= 0 ) remaining = instrument.rank == 10 ? 500 : 400;
	--remaining;
	if( remaining <= 0 )
	{
		bard.SetTempTag( "lastInstrument", null );
		instrument.Delete();
		if( bard.socket ) bard.socket.SysMessage( "Your instrument has worn out." );
	}
	else instrument.SetTag( "AosInstrumentUses", remaining );
	return true;
}

// The base music check succeeds at GM even if the bard has a higher scroll cap.
function AosCheckMusicianship( bard )
{
	if( bard.skills.musicianship >= 1000 )
	{
		if( bard.baseskills.musicianship < bard.skillCaps.musicianship )
			bard.CheckSkill( 29, 0, bard.skillCaps.musicianship );
		return true;
	}
	return bard.CheckSkill( 29, 0, 1000 );
}

// Era-appropriate creature difficulty in tenths of a skill point.
function AosBardBaseDifficulty( target )
{
	var skills = target.skills;
	var era = EraStringToNum( GetServerSetting( "CoreShardEra" ));
	var names = [ "alchemy", "anatomy", "animallore", "itemid", "armslore", "parrying", "begging",
		"blacksmithing", "bowcraft", "peacemaking", "camping", "carpentry", "cartography", "cooking",
		"detectinghidden", "discordance", "evaluatingintel", "healing", "fishing", "forensics", "herding",
		"hiding", "provocation", "inscription", "lockpicking", "magery", "magicresistance", "tactics",
		"snooping", "musicianship", "poisoning", "archery", "spiritspeak", "stealing", "tailoring",
		"taming", "tasteid", "tinkering", "tracking", "veterinary", "swordsmanship", "macefighting",
		"fencing", "wrestling", "lumberjacking", "mining", "meditation", "stealth", "removetrap",
		"necromancy", "focus", "chivalry", "bushido", "ninjitsu", "spellweaving", "mysticism", "imbuing", "throwing" ];
	var discord = (( Number( target.GetTempTag( "AosDiscordUntil" )) - GetCurrentClock() ) | 0 ) > 0 ?
		Math.max( 0, Number( target.GetTempTag( "AosDiscordPenalty" )) || 0 ) : 0;
	var value = ( target.maxhp * 1.6 + target.maxstamina + target.maxmana ) * ( 100 - discord ) / 100;
	var count = era < EraStringToNum( "se" ) ? 52 : ( era < EraStringToNum( "ml" ) ? 54 : ( era < EraStringToNum( "sa" ) ? 55 : names.length ));
	for( var i = 0; i < count; ++i ) value += ( Number( skills[names[i]] ) || 0 ) / 10;

	if( ( target.aitype == 11 || target.spattack > 0 ) && target.baseskills.magery > 50 ) value += 100;
	if( target.scriptTriggers.indexOf( 3507 ) != -1 ) value += 100; // fire breath
	// Custom creature abilities can be declared using CUSTOMINTTAG in the NPC DFN.
	if( target.GetTag( "BardPoisonImmune" ) || target.Resist( 7 ) + target.race.poisonResistance > 20 ) value += 100;
	value += Math.max( 0, target.poisonStrength ) * 20;
	value += Math.max( 0, Number( target.GetTag( "BardDifficultyBonus" )) || 0 ) * 10;
	if( value > 700 ) value = 700 + ( value - 700 ) * 3 / 11;
	if( era >= EraStringToNum( "se" ))
		value = Math.min( 1600, value + ( target.GetTag( "Paragon" ) ? 400 : 0 ));
	if( discord ) value -= 50;
	return Math.max( 0, Math.round( value ));
}

function AosSlayerFamily( category )
{
	if( category == 1 ) return 1;
	if( category >= 2 && category <= 5 ) return 5;
	if( category >= 6 && category <= 10 ) return 10;
	if( category >= 11 && category <= 14 ) return 14;
	if( category >= 15 && category <= 18 ) return 18;
	if( category >= 19 && category <= 26 ) return 26;
	return category == 27 ? 27 : 0;
}

function AosBardTargetDifficulty( instrument, target )
{
	var difficulty = AosBardBaseDifficulty( target );
	var category = target.aosSlayerGroup;
	var family = AosSlayerFamily( category );
	var slayers = [instrument.aosSlayer, instrument.aosSlayer2];
	for( var i = 0; i < slayers.length; ++i )
	{
		var slayer = slayers[i];
		if( !slayer || !category || ( slayer == 27 && EraStringToNum( GetServerSetting( "CoreShardEra" )) < EraStringToNum( "ml" ))) continue;
		if( slayer == category || slayer == family ) return difficulty - 100;
		var f = AosSlayerFamily( slayer );
		if( ( f == 1 && family == 5 ) || ( f == 5 && family == 1 ) ||
			( f == 10 && family == 18 ) || ( f == 18 && family == 10 ) ||
			( f == 14 && ( family == 26 || family == 27 )) ||
			(( f == 26 || f == 27 ) && family == 14 )) difficulty += 100;
	}
	return difficulty;
}

function AosBardDifficulty( bard, instrument, target, secondTarget, offset )
{
	var difficulty = AosBardTargetDifficulty( instrument, target );
	if( ValidateObject( secondTarget )) difficulty = ( difficulty + AosBardTargetDifficulty( instrument, secondTarget )) / 2;
	var musicBonus = Math.max( 0, bard.skills.musicianship - 1000 ) / 2;
	return Math.round( difficulty - musicBonus - ( instrument.rank == 10 ? 50 : 0 ) + ( offset || 0 ));
}
