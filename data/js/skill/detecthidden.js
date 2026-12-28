/// <reference path="../definitions.d.ts" />
// @ts-check
function SkillRegistration()
{
	RegisterSkill( 14, true );	// Detecting Hidden
}

/** @type { ( skillUse: BaseObject, skillUsed: number, objType: 0 | 1 ) => boolean } */
function onSkill( pUser, skillUsed, objType )
{
	var pSock = pUser.socket;
	if( pSock )
	{
		pSock.CustomTarget( 0, GetDictionaryEntry( 860, pSock.language )); // Where do you wish to search for hidden characters?
	}

	return true;
}

/** @type { ( tSock: Socket, target: Character | Item | null ) => void } */
function onCallback0( pSock, ourObj )
{
	var pUser = pSock.currentChar;
	if( pUser && pUser.isChar )
	{
		if( EraStringToNum( GetServerSetting( "CoreShardEra" )) >= EraStringToNum( "aos" ))
		{
			DetectAosHidden( pSock, pUser, ourObj );
			return;
		}
		// This needs to eventually use MAX_VISRANGE and the Race Range
		var detectRange   = parseInt(((( 15 - 1 ) / 1000 ) * pUser.skills.detectinghidden ) + 1 );
		var detectCounter = AreaCharacterFunction( "DetectHiddenLoop", pUser, detectRange, pSock );
		if( detectCounter == 0 )
		{
			pSock.SysMessage( GetDictionaryEntry( 1437, pSock.language )); // You fail to find anyone.
		}
	}
}

function DetectHiddenLoop( srcChar, trgChar, pSock )
{
	if( srcChar && srcChar.isChar && trgChar && trgChar.isChar )
	{
		if( trgChar.visible == 0 || trgChar.visible == 3 )
			return false;

		var trgMulti = trgChar.multi;
		var srcMulti = srcChar.multi;

		if( ValidateObject( trgMulti ) && ( trgMulti.IsOnOwnerList( srcChar ) || trgMulti.IsOnFriendList( srcChar )))
		{
			// Guaranteed success when detecting stealthed players house you own/are friend of
			trgChar.visible = 0;
			trgChar.stealth = -1;
			var tSock = trgChar.socket;
			if( tSock )
			{
				tSock.SysMessage( GetDictionaryEntry( 1436, tSock.language ));
			}
			return true;
		}
		else
		{
			var distance       = srcChar.DistanceTo( trgChar );
			var checkSkill     = 0;
			var hidingSkill    = trgChar.skills.hiding;
			var chanceToDetect = parseInt(( distance * 25 ) + ( hidingSkill / 2 ));

			if( chanceToDetect >= hidingSkill )
			{
				checkSkill = hidingSkill;
			}
			else
			{
				checkSkill = RandomNumber( chanceToDetect, hidingSkill );
			}

			if( srcChar.CheckSkill( 14, checkSkill, srcChar.skillCaps.detectinghidden ))
			{
				trgChar.visible = 0;
				trgChar.stealth = -1;
				var tSock = trgChar.socket;
				if( tSock )
				{
					tSock.SysMessage( GetDictionaryEntry( 1436, tSock.language ));
				}
				return true;
			}
		}
	}
	return false;
}

function DetectAosHidden( pSock, pUser, target )
{
	var x = ValidateObject( target ) ? target.x : pSock.GetWord( 11 );
	var y = ValidateObject( target ) ? target.y : pSock.GetWord( 13 );
	var z = ValidateObject( target ) ? target.z : pSock.GetSByte( 16 );
	if( x == 65535 || y == 65535 || Math.max( Math.abs( x - pUser.x ), Math.abs( y - pUser.y )) > 12 ||
		!pUser.CanSee( x, y, z ))
		return;
	var radius = Math.max( 1, Math.floor( pUser.skills.detectinghidden / 100 ));
	pUser.SetTempTag( "AosDetectCenter", [x,y,z,radius].join( "," ));
	pUser.SetTempTag( "AosDetectChecked", false );
	var found = AreaCharacterFunction( "DetectAosHiddenTarget", pUser, 12 + radius, pSock );
	pUser.SetTempTag( "AosDetectCenter", null );
	var checked = pUser.GetTempTag( "AosDetectChecked" );
	pUser.SetTempTag( "AosDetectChecked", null );
	if( found == 0 )
	{
		if( !checked ) pUser.CheckSkill( 14, 0, pUser.skillCaps.detectinghidden );
		pSock.SysMessage( GetDictionaryEntry( 1437, pSock.language ));
	}
}

function DetectAosHiddenTarget( src, target )
{
	if( !ValidateObject( target ) || target == src || target.visible != 1 || target.dead ||
		target.worldnumber != src.worldnumber || target.instanceID != src.instanceID ||
		target.commandlevel > src.commandlevel )
		return false;
	var center = String( src.GetTempTag( "AosDetectCenter" )).split( "," ).map( Number );
	var distance = Math.max( Math.abs( center[0] - target.x ), Math.abs( center[1] - target.y ));
	if( distance > center[3] || Math.abs( center[2] - target.z ) > 15 || !src.CanSee( target.x, target.y, target.z ))
		return false;
	var house = target.multi;
	var houseAccess = ValidateObject( house ) && src.multi == house && ( house.IsOnOwnerList( src ) || house.IsOnFriendList( src ));
	var difficulty = Math.floor( target.skills.hiding + distance * 25 );
	if( !houseAccess )
	{
		src.SetTempTag( "AosDetectChecked", true );
		if( !src.CheckSkill( 14, Math.max( 0, difficulty - 250 ), difficulty + 250 )) return false;
	}
	target.visible = 0;
	target.stealth = -1;
	if( target.socket ) target.socket.SysMessage( GetDictionaryEntry( 1436, target.socket.language ));
	return true;
}
