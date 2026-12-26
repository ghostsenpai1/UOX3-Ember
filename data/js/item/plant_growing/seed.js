/// <reference path="../../definitions.d.ts" />
// @ts-check
function onUseChecked( pUser, iUsed )
{
	var socket = pUser.socket;
	if( !socket || !ValidateObject( iUsed ) || !iUsed.isItem ) return false;
	if( GetPackOwner( iUsed, 0 ) != pUser )
	{
		socket.SysMessage( GetDictionaryEntry( 1763, socket.language ));
		return false;
	}
	socket.tempObj = iUsed;
	pUser.CustomTarget( 0, GetDictionaryEntry( 19137, socket.language ));
	return false;
}

function onCallback0( socket, target )
{
	var seed = socket.tempObj;
	socket.tempObj = null;
	if( socket.GetByte( 11 ) == 255 ) return;
	TriggerEvent( 19100, "PlantSeed", socket.currentChar, seed, target );
}
