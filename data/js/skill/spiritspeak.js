/// <reference path="../definitions.d.ts" />
// @ts-check
function SkillRegistration()
{
	RegisterSkill( 32, true );	// Spirit Speak
}

/** @type { ( skillUse: BaseObject, skillUsed: number, objType: 0 | 1 ) => boolean } */
function onSkill( pUser, skillUsed, objType )
{
	var pSock = pUser.socket;
	if( pSock )
	{
		if( EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "aos" ))
			return BeginSpiritChannel( pUser, pSock );
		if( !pUser.CheckSkill( 32, 0, pUser.skillCaps.spiritspeak ))
		{
			pSock.SysMessage( GetDictionaryEntry( 1501, pSock.language )); // You fail your attempt at contacting the netherworld.
		}
		else
		{
			pUser.SoundEffect( 0x024A, true );
			pSock.SysMessage( GetDictionaryEntry( 1502, pSock.language )); // You establish a connection to the netherworld.
			pSock.SetTimer( Timer.SOCK_SPIRITSPEAK, ( 1000 * ( 30 + ( pUser.skills.spiritspeak / 10 ) + pUser.intelligence )));
		}
	}
	return true;
}


function BeginSpiritChannel( pUser, pSock )
{
	if( pUser.GetTempTag( "AosSpiritChannel" ))
		return true;
	pUser.SetTempTag( "AosSpiritChannel", [pUser.x, pUser.y, pUser.z, pUser.worldnumber, pUser.instanceID, pUser.health].join( "," ));
	pSock.SysMessage( "You begin channeling spiritual energy." );
	pUser.StartTimer( 1000, 1, true );
	return true;
}

function FindSpiritCorpse( pUser, corpse )
{
	if( !ValidateObject( corpse ) || !corpse.corpse || corpse.container != null ||
		corpse.GetTag( "AosSpiritChanneled" ) || Math.abs( corpse.z - pUser.z ) > 15 || !pUser.CanSee( corpse ))
		return false;
	var previous = CalcItemFromSer( Number( pUser.GetTempTag( "AosSpiritCorpse" )));
	var distance = Math.max( Math.abs( pUser.x - corpse.x ), Math.abs( pUser.y - corpse.y ));
	if( !ValidateObject( previous ) || distance < Math.max( Math.abs( pUser.x - previous.x ), Math.abs( pUser.y - previous.y )))
		pUser.SetTempTag( "AosSpiritCorpse", corpse.serial.toString() );
	return true;
}

function onTimer( pUser, timerID )
{
	if( timerID != 1 || !ValidateObject( pUser )) return;
	var state = pUser.GetTempTag( "AosSpiritChannel" );
	pUser.SetTempTag( "AosSpiritChannel", null );
	if( !state || !pUser.socket || pUser.dead || EraStringToNum( GetServerSetting( "CoreShardEra" )) < EraStringToNum( "aos" )) return;
	var pSock = pUser.socket;
	var start = state.split( "," ).map( Number );
	if( pUser.x != start[0] || pUser.y != start[1] || pUser.z != start[2] || pUser.worldnumber != start[3] ||
		pUser.instanceID != start[4] || pUser.health < start[5] || pUser.isCasting )
	{
		pSock.SysMessage( "Your concentration is broken." );
		return;
	}
	if( pUser.GetTempTag( "blockHeal" ))
	{
		pSock.SysMessage( "You cannot heal yourself right now." );
		return;
	}
	pUser.SetTempTag( "AosSpiritCorpse", null );
	AreaItemFunction( "FindSpiritCorpse", pUser, 3 );
	var corpse = CalcItemFromSer( Number( pUser.GetTempTag( "AosSpiritCorpse" )));
	pUser.SetTempTag( "AosSpiritCorpse", null );
	if( !ValidateObject( corpse ) && pUser.mana < 10 )
	{
		pSock.SysMessage( "You lack the mana to channel spiritual energy." );
		return;
	}
	pUser.CheckSkill( 32, 0, 1200 ); // Training and healing success are separate.
	if( RandomNumber( 1, 1000 ) > pUser.skills.spiritspeak )
	{
		pSock.SysMessage( GetDictionaryEntry( 1501, pSock.language ));
		return;
	}
	if( ValidateObject( corpse ))
		corpse.SetTag( "AosSpiritChanneled", true );
	else
		pUser.mana -= 10;
	var minimum = 1 + Math.floor( pUser.skills.spiritspeak / 40 );
	if( pUser.health < pUser.maxhp )
		pUser.Heal( Math.min( pUser.maxhp - pUser.health, RandomNumber( minimum, minimum + 4 )), pUser );
	pUser.SoundEffect( 0x024A, true );
	pUser.StaticEffect( 0x376A, 9, 32 );
	pSock.SysMessage( "You channel spiritual energy into yourself." );
}
