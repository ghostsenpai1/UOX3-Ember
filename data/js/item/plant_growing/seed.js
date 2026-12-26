/// <reference path="../../definitions.d.ts" />
// @ts-check
/** @type { ( user: Character, iUsing: Item ) => boolean } */
function onUseChecked( pUser, iUsed )
{
	var socket = pUser.socket;
	if( !socket || !ValidateObject( iUsed ) || !iUsed.isItem ) return false;
	// That must be in your pack for you to use it.
	if( GetPackOwner( iUsed, 0 ) != pUser )
	{
		socket.SysMessage( GetDictionaryEntry( 1763, socket.language )); // That item must be in your backpack before it can be used.
		return false;
	}
	// Remember the seed while the player chooses a prepared bowl.
	socket.tempObj = iUsed;
	pUser.CustomTarget( 0, GetDictionaryEntry( 19137, socket.language )); // Choose a bowl of dirt to plant this seed in.
	return false;
}

/** @type { ( tSock: Socket, target: Character | Item | null ) => void } */
function onCallback0( socket, target )
{
	// Retrieve the seed from the original targeting request and clear the temporary object.
	var seed = socket.tempObj;
	socket.tempObj = null;
	// A cancelled targeting request must not consume the seed or modify a plant.
	if( socket.GetByte( 11 ) == 255 ) return;
	// Planting is handled by plantsystem.js (script 19100), which checks the seed,
	// bowl ownership, prepared soil, moisture, growth stage and seed type.
	// The plant system also starts the 23-hour growth timer and consumes the seed.
	TriggerEvent( 19100, "PlantSeed", socket.currentChar, seed, target );
}
