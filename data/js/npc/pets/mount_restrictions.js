/// <reference path="../../definitions.d.ts" />
// @ts-check
/** @type { ( currChar: Character, targChar: Character, nonMouseClickEvent: boolean ) => boolean } */
function onCharDoubleClick( pUser, targChar, nonMouseClickEvent )
{
	// Override restrictions for GMs and Admins
	if( pUser.isGM || pUser.isAdmin )
		return true;

	if( pUser.socket == null )
		return false;

	switch( targChar.id )
	{
		case 0x007a: // Unicorn
			if( TriggerEvent( 8039, "IsFemaleBody", pUser.id ) !== true ) // Only females can ride Unicorns
			{
				pUser.socket.SysMessage( GetDictionaryEntry( 2436, pUser.socket.language )); // The Unicorn refuses to allow you to ride it.
				return false;
			}
			break;
		case 0x0084: // Ki-rin
			if( TriggerEvent( 8039, "IsMaleBody", pUser.id ) !== true ) // Only males can ride Ki-rins
			{
				pUser.socket.SysMessage( GetDictionaryEntry( 2437, pUser.socket.language )); // The Ki-Rin refuses your attempts to mount it.
				return false;
			}
			break;
		case 0x0115: // Cu Sidhe
			if( TriggerEvent( 8039, "GetBodyType", pUser.id ) !== 1 ) // Only Elves can ride Cu Sidhes
			{
				pUser.socket.SysMessage( GetDictionaryEntry( 2435, pUser.socket.language )); // Only Elves may use this.
				return false;
			}
			break;
		default:
			break;
	}

	return true;
}
