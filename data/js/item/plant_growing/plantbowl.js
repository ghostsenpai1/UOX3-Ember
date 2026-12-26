/// <reference path="../../definitions.d.ts" />
// @ts-check
// Valid map target IDs for dirt
const validMapDirtIDs = [0x9 ,0x15 ,0x71 ,0x7C ,0x82 ,0xA7 ,0xDC ,0xE3 ,0xE8 ,0xEB
	,0x141 ,0x144 ,0x14C ,0x15C ,0x169 ,0x174 ,0x1DC ,0x1EF ,0x272 ,0x275
	,0x27E ,0x281 ,0x2D0 ,0x2D7 ,0x2E5 ,0x2FF ,0x303 ,0x31F ,0x32C ,0x32F
	,0x33D ,0x340 ,0x345 ,0x34C ,0x355 ,0x358 ,0x367 ,0x36E ,0x377 ,0x37A
	,0x38D ,0x390 ,0x395 ,0x39C ,0x3A5 ,0x3A8 ,0x3F6 ,0x405 ,0x547 ,0x54E
	,0x553 ,0x556 ,0x597 ,0x59E ,0x623 ,0x63A ,0x6F3 ,0x6FA ,0x777 ,0x791
	,0x79A ,0x7A9 ,0x7AE ,0x7B1 ,0x98C ,0x99F ,0x9AC ,0x9BF ,0x5B27 ,0x5B3E ,0x71F4
	,0x71FB ,0x72C9 ,0x72CA
];

/** @type { ( user: Character, iUsing: Item ) => boolean } */
function onUseChecked( pUser, iBowl )
{
	var socket = pUser.socket;
	if( socket && iBowl && iBowl.isItem )
	{
		var bowlOwner = GetPackOwner( iBowl, 0 );
		if( bowlOwner == null || bowlOwner != pUser )
		{
			socket.SysMessage( GetDictionaryEntry( 19132, socket.language )); //You must have the object in your backpack to use it.
		}
		else
		{
			pUser.socket.tempObj = iBowl;
			pUser.CustomTarget( 1, GetDictionaryEntry( 19133, socket.language ));//Choose a patch of dirt to scoop up.
			return false;
		}
	}
	return true;
}

/** @type { ( tSock: Socket, target: Character | Item | null ) => void } */
function onCallback1( socket, myTarget )
{
	if( !socket || socket.GetByte( 11 ) == 255 )
		return;

	var mChar = socket.currentChar;
	var iBowl = socket.tempObj;
	socket.tempObj = null;
	if( !ValidateObject( mChar ) || !ValidateObject( iBowl ) || !iBowl.isItem || iBowl.sectionID.toLowerCase() != "emptyplantbowl" || GetPackOwner( iBowl, 0 ) != mChar )
		return;

	var fertile = false;
	if( ValidateObject( myTarget ) && myTarget.isItem )
	{
		if( myTarget.id != 0x0f81 || GetPackOwner( myTarget, 0 ) != mChar )
		{
			socket.SysMessage( GetDictionaryEntry( 19136, socket.language ));
			return;
		}
		if( myTarget.amount < 40 )
		{
			socket.SysMessage( GetDictionaryEntry( 19134, socket.language ));
			return;
		}
		fertile = true;
	}
	else if( socket.GetByte( 1 ) && !socket.GetWord( 17 ))
	{
		var x = socket.GetWord( 11 );
		var y = socket.GetWord( 13 );
		if( Math.abs( x - mChar.x ) > 2 || Math.abs( y - mChar.y ) > 2 || validMapDirtIDs.indexOf( GetTileIDAtMapCoord( x, y, mChar.worldnumber )) == -1 )
		{
			socket.SysMessage( GetDictionaryEntry( 19136, socket.language ));
			return;
		}
	}
	else
	{
		socket.SysMessage( GetDictionaryEntry( 19136, socket.language ));
		return;
	}

	var bowl = CreateDFNItem( socket, mChar, "plantbowlOfdirt", 1, "ITEM", true );
	if( !ValidateObject( bowl ))
		return;
	bowl.SetTag( "PlantInfo", "0,0,0," + ( fertile ? 1 : 0 ));
	bowl.SetTag( "PlantStage", 14 );
	bowl.SetTag( "Potions", "0,0,0,0" );
	bowl.SetTag( "Infections", "0,0,0,0" );
	bowl.SetTag( "water", 0 );
	if( iBowl.amount > 1 )
		iBowl.amount--;
	else
		iBowl.Delete();
	if( fertile )
	{
		if( myTarget.amount == 40 )
			myTarget.Delete();
		else
			myTarget.amount -= 40;
	}
	socket.SysMessage( GetDictionaryEntry( 19135, socket.language ));
}